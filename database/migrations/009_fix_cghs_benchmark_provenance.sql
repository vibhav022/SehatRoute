-- SehatRoute — Migration 009: Fix Previously Seeded Invalid CGHS Benchmark Observations
-- Transactional (wrapped by migrate.ts) and tracked in schema_migrations to run only once.
-- Preserves all genuine provider-submitted, manually verified, and patient records.

DO $$
DECLARE
  non_cghs_source_id UUID;
  reclassified_count INTEGER := 0;
BEGIN
  -- 1. Ensure the non-CGHS reference source exists
  SELECT id INTO non_cghs_source_id
  FROM price_sources
  WHERE source_label = 'Reference Estimate (Non-CGHS Coded)'
  LIMIT 1;

  IF non_cghs_source_id IS NULL THEN
    INSERT INTO price_sources (
      source_type,
      source_label,
      reference_url,
      effective_date,
      checked_date,
      applicability_note,
      notes
    )
    VALUES (
      'historical_research',
      'Reference Estimate (Non-CGHS Coded)',
      NULL,
      '2025-10-13',
      '2025-10-13',
      'Illustrative reference estimate only — no confirmed CGHS code on file; NOT an official CGHS benchmark.',
      'Illustrative reference estimate only — no confirmed CGHS code on file; NOT an official CGHS benchmark.'
    )
    RETURNING id INTO non_cghs_source_id;
  END IF;

  -- 2. Reclassify ONLY benchmark rows (facility_id IS NULL) traced to the old seed logic
  --    where the service has no confirmed cghs_code (cghs_code IS NULL).
  WITH updated_rows AS (
    UPDATE price_observations po
    SET
      price_source_id = non_cghs_source_id,
      cghs_eligible_assumed = FALSE,
      evidence_level = 'medium',
      applicability_scope = 'Reference Estimate (Non-CGHS Coded) / Tier X',
      notes = 'Reclassified from cghs_benchmark by 009_fix_cghs_benchmark_provenance (cghs_code is NULL).',
      updated_at = NOW()
    FROM services s, price_sources ps
    WHERE po.service_id = s.id
      AND po.price_source_id = ps.id
      AND po.facility_id IS NULL
      AND s.cghs_code IS NULL
      AND ps.source_type = 'cghs_benchmark'
      AND COALESCE(po.notes, '') LIKE 'Official CGHS Oct 2025 base rate%'
    RETURNING po.id
  )
  SELECT COUNT(*) INTO reclassified_count FROM updated_rows;

  -- 3. Record an audit trail entry for the migration correction
  INSERT INTO audit_logs (
    actor_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    metadata_json
  )
  VALUES (
    NULL,
    'system_migration',
    'migration.cghs_provenance_corrected',
    'price_observation',
    NULL,
    jsonb_build_object(
      'migration', '009_fix_cghs_benchmark_provenance.sql',
      'reclassified_count', reclassified_count,
      'target_source_type', 'historical_research'
    )
  );
END $$;

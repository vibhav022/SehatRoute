import { pool } from '../config/db';

export type AiConsentPurpose =
  | 'ai_processing'
  | 'document_ocr'
  | 'document_analysis'
  | 'bill_xray';

export function getRequiredAiPurposeForDocType(docType: string): AiConsentPurpose {
  if (docType === 'prescription' || docType === 'lab_report') {
    return 'document_analysis';
  }
  return 'document_ocr';
}

export async function checkUserAiConsent(
  userId: string,
  purpose: AiConsentPurpose
): Promise<{
  granted: boolean;
  purpose: AiConsentPurpose;
  reason?: string;
}> {
  try {
    const res = await pool.query(
      `SELECT granted FROM consent_records
       WHERE user_id = $1 AND (purpose = $2 OR consent_type = $2)
       ORDER BY updated_at DESC NULLS LAST, granted_at DESC
       LIMIT 1`,
      [userId, purpose]
    );
    if (!res.rowCount || res.rows[0].granted !== true) {
      return {
        granted: false,
        purpose,
        reason: `Explicit opt-in consent for "${purpose}" is required before external AI processing. Enable it in Privacy & Consent or use manual entry.`,
      };
    }
    return { granted: true, purpose };
  } catch {
    return {
      granted: false,
      purpose,
      reason: `Unable to verify "${purpose}" consent while database is unavailable.`,
    };
  }
}

export async function checkUserAiProcessingConsent(userId: string): Promise<{
  granted: boolean;
  reason?: string;
}> {
  return checkUserAiConsent(userId, 'ai_processing');
}

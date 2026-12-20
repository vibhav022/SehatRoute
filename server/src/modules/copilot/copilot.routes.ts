import { Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { validateBody } from '../../middleware/validate';
import { checkUserAiProcessingConsent } from '../../services/aiConsent';
import { logAuditEvent } from '../../services/audit';
import { scrubPii } from '../../services/piiScrubber';
import { generateSessionToken, hashSessionToken } from '../../utils/password';
import {
  ConfirmSessionSchema,
  CreateSessionSchema,
  SaveLocationSchema,
  SendMessageSchema,
} from './copilot.schema';
import {
  matchServicesInDb,
  runFallbackExtraction,
  runGeminiExtraction,
} from './copilot.service';
import { checkEmergencyRedFlags } from './emergencyRules';

export const copilotRouter = Router();

const GUEST_COOKIE_NAME = 'sr_guest';

const messageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many copilot messages. Please wait a minute and try again.' },
});

function getOrCreateGuestToken(req: Request, res: Response): string {
  const existing = req.cookies?.[GUEST_COOKIE_NAME] as string | undefined;
  if (existing && existing.length >= 16) {
    return hashSessionToken(existing);
  }
  const raw = generateSessionToken();
  res.cookie(GUEST_COOKIE_NAME, raw, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return hashSessionToken(raw);
}

function getRequestGuestTokenHash(req: Request): string | null {
  const raw = req.cookies?.[GUEST_COOKIE_NAME] as string | undefined;
  if (!raw || raw.length < 16) return null;
  return hashSessionToken(raw);
}

async function loadOwnedSession(sessionId: string, req: Request) {
  const result = await pool.query('SELECT * FROM copilot_sessions WHERE id = $1 LIMIT 1', [
    sessionId,
  ]);
  if (!result.rowCount) {
    return { status: 404 as const, session: null };
  }
  const session = result.rows[0];
  const guestHash = getRequestGuestTokenHash(req);
  const ownedByUser = req.user?.id && session.user_id === req.user.id;
  const ownedByGuest = guestHash && session.guest_token && session.guest_token === guestHash;

  if (!ownedByUser && !ownedByGuest) {
    return { status: 403 as const, session: null };
  }
  return { status: 200 as const, session };
}

// POST /api/copilot/sessions
copilotRouter.post(
  '/sessions',
  validateBody(CreateSessionSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof CreateSessionSchema>;
    const guestHash = req.user ? null : getOrCreateGuestToken(req, res);

    const inserted = await pool.query(
      `INSERT INTO copilot_sessions
        (user_id, guest_token, language, location_json, extracted_json, status)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, 'active')
       RETURNING id, language, location_json, extracted_json, confirmed_json, emergency_flagged, ai_mode, status, created_at`,
      [
        req.user?.id ?? null,
        guestHash,
        body.language,
        body.location ? JSON.stringify(body.location) : null,
        JSON.stringify({ messages: [] }),
      ]
    );

    res.status(201).json({ session: inserted.rows[0] });
  }
);

// GET /api/copilot/sessions/:id
copilotRouter.get('/sessions/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { status, session } = await loadOwnedSession(id, req);
  if (status === 404) {
    res.status(404).json({ error: 'Copilot session not found' });
    return;
  }
  if (status === 403 || !session) {
    res.status(403).json({ error: 'Forbidden: you do not own this copilot session' });
    return;
  }

  res.json({
    session: {
      id: session.id,
      language: session.language,
      intent: session.intent,
      condition_type: session.condition_type,
      extracted_json: session.extracted_json,
      confirmed_json: session.confirmed_json,
      location_json: session.location_json,
      emergency_flagged: session.emergency_flagged,
      ai_mode: session.ai_mode,
      status: session.status,
      created_at: session.created_at,
    },
  });
});

// POST /api/copilot/messages
copilotRouter.post(
  '/messages',
  messageRateLimiter,
  validateBody(SendMessageSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof SendMessageSchema>;
    const { status, session } = await loadOwnedSession(body.sessionId, req);
    if (status === 404) {
      res.status(404).json({ error: 'Copilot session not found' });
      return;
    }
    if (status === 403 || !session) {
      res.status(403).json({ error: 'Forbidden: session access denied' });
      return;
    }

    const existingExtracted = (session.extracted_json ?? {}) as {
      messages?: Array<Record<string, unknown>>;
    };
    const priorMessages = Array.isArray(existingExtracted.messages)
      ? existingExtracted.messages
      : [];

    // Step 1: Deterministic Emergency Red-Flag check (<2ms, zero LLM call)
    const emergency = checkEmergencyRedFlags(body.message);
    if (emergency.isEmergency) {
      const updatedMessages = [
        ...priorMessages,
        {
          role: 'user',
          inputMethod: body.inputMethod,
          text: '[EMERGENCY_RED_FLAG_TRIGGERED]',
          createdAt: new Date().toISOString(),
        },
        {
          role: 'assistant',
          aiMode: 'emergency_rule',
          text: body.language === 'hi' ? emergency.messageHi : emergency.messageEn,
          createdAt: new Date().toISOString(),
        },
      ];

      await pool.query(
        `UPDATE copilot_sessions SET
           language = $1,
           intent = 'emergency_redirect',
           emergency_flagged = TRUE,
           ai_mode = 'emergency_rule',
           status = 'escalated',
           extracted_json = $2::jsonb,
           updated_at = NOW()
         WHERE id = $3`,
        [body.language, JSON.stringify({ messages: updatedMessages, emergency }), body.sessionId]
      );

      res.json({
        sessionId: body.sessionId,
        emergencyFlagged: true,
        emergency,
        aiMode: 'emergency_rule',
        redactionNotice: null,
        extraction: null,
        matchedServices: [],
        dbAvailable: true,
        nonDiagnosticNotice:
          'Medical emergency detected. Call 112 immediately — do not wait for this app.',
      });
      return;
    }

    // Step 2: Scrub PII before any AI call or persistence
    const scrub = scrubPii(body.message);

    // Step 3: Enforce ai_processing consent before calling external Gemini
    let aiAllowed = false;
    if (req.user) {
      const consent = await checkUserAiProcessingConsent(req.user.id);
      aiAllowed = consent.granted;
    } else {
      aiAllowed = body.aiConsentGranted === true;
    }

    const { extraction, aiMode, fallbackReason } = aiAllowed
      ? await runGeminiExtraction(scrub.scrubbedText, body.language)
      : {
          extraction: runFallbackExtraction(scrub.scrubbedText, body.language),
          aiMode: 'fallback' as const,
          fallbackReason: 'External AI processing consent not granted; used local deterministic rules.',
        };

    // Step 4: Match against real PostgreSQL services table
    const { services: matchedServices, dbAvailable } = await matchServicesInDb(
      extraction.searchKeywords,
      extraction.suggestedSpecialties
    );

    const updatedMessages = [
      ...priorMessages,
      {
        role: 'user',
        inputMethod: body.inputMethod,
        text: scrub.scrubbedText,
        redactedCount: scrub.redactedCount,
        redactionTypes: scrub.redactionTypes,
        createdAt: new Date().toISOString(),
      },
      {
        role: 'assistant',
        aiMode,
        text: extraction.guidanceReply,
        createdAt: new Date().toISOString(),
      },
    ];

    const updatedExtracted = {
      messages: updatedMessages,
      latestExtraction: extraction,
      matchedServices,
    };

    await pool.query(
      `UPDATE copilot_sessions SET
         language = $1,
         intent = $2,
         condition_type = $3,
         redacted_prompt_summary = $4,
         extracted_json = $5::jsonb,
         location_json = COALESCE($6::jsonb, location_json),
         ai_mode = $7,
         updated_at = NOW()
       WHERE id = $8`,
      [
        body.language,
        extraction.intent,
        extraction.conditionType,
        scrub.scrubbedText.slice(0, 300),
        JSON.stringify(updatedExtracted),
        body.location ? JSON.stringify(body.location) : null,
        aiMode,
        body.sessionId,
      ]
    );

    res.json({
      sessionId: body.sessionId,
      emergencyFlagged: false,
      aiMode,
      fallbackReason: fallbackReason ?? null,
      redactionNotice:
        scrub.redactedCount > 0
          ? {
              redactedCount: scrub.redactedCount,
              redactionTypes: scrub.redactionTypes,
            }
          : null,
      extraction,
      matchedServices,
      dbAvailable,
      nonDiagnosticNotice: extraction.safetyReminder,
    });
  }
);

// POST /api/copilot/location
copilotRouter.post(
  '/location',
  validateBody(SaveLocationSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof SaveLocationSchema>;
    const { status, session } = await loadOwnedSession(body.sessionId, req);
    if (status === 404 || !session) {
      res.status(status).json({ error: 'Copilot session not found or forbidden' });
      return;
    }

    await pool.query(
      `UPDATE copilot_sessions SET location_json = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(body.location), body.sessionId]
    );

    if (req.user) {
      await pool.query(
        `INSERT INTO consent_records (user_id, consent_type, policy_version, granted, purpose_summary)
         VALUES ($1, 'location', '2026-v1', $2, 'Nearby healthcare facility discovery')`,
        [req.user.id, body.location.mode !== 'skipped']
      );
    }

    res.json({ ok: true, location: body.location });
  }
);

// POST /api/copilot/confirm
copilotRouter.post(
  '/confirm',
  validateBody(ConfirmSessionSchema),
  async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof ConfirmSessionSchema>;
    const { status, session } = await loadOwnedSession(body.sessionId, req);
    if (status === 404 || !session) {
      res.status(status).json({ error: 'Copilot session not found or forbidden' });
      return;
    }

    const confirmedPayload = {
      conditionType: body.conditionType,
      reportedConditionOrSymptom: body.reportedConditionOrSymptom,
      suggestedSpecialties: body.suggestedSpecialties,
      matchedServiceIds: body.matchedServiceIds,
      location: body.location,
      preferences: body.preferences,
      confirmedAt: new Date().toISOString(),
    };

    await pool.query(
      `UPDATE copilot_sessions SET
         condition_type = $1,
         confirmed_json = $2::jsonb,
         location_json = $3::jsonb,
         status = 'confirmed',
         updated_at = NOW()
       WHERE id = $4`,
      [
        body.conditionType,
        JSON.stringify(confirmedPayload),
        JSON.stringify(body.location),
        body.sessionId,
      ]
    );

    if (req.user) {
      await logAuditEvent({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'copilot.session_confirmed',
        resourceType: 'copilot_session',
        resourceId: body.sessionId,
        metadata: {
          conditionType: body.conditionType,
          specialtiesCount: body.suggestedSpecialties.length,
          matchedServicesCount: body.matchedServiceIds.length,
        },
        ipAddress: req.ip,
      });
    }

    res.json({
      confirmedSessionId: body.sessionId,
      nextRoute: `/app/discover?session=${body.sessionId}`,
    });
  }
);

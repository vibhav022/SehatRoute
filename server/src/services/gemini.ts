
import { ZodSchema } from 'zod';
import { env } from '../config/env';

export interface GeminiStructuredParams<T> {
  systemInstruction: string;
  userPrompt: string;
  responseJsonSchema: Record<string, unknown>;
  zodSchema: ZodSchema<T>;
  timeoutMs?: number;
}

export interface GeminiMultimodalParams<T> {
  inlineData: { data: string; mimeType: string };
  systemInstruction?: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: ZodSchema<T>;
  timeoutMs?: number;
}

export type GeminiErrorCode =
  | 'missing_api_key'
  | 'invalid_api_key'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'timeout'
  | 'malformed_json'
  | 'schema_validation_failed'
  | 'empty_response'
  | 'safety_refusal'
  | 'provider_error';

export type GeminiStructuredResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; errorCode: GeminiErrorCode; reason: string; fallbackNeeded: true };

function classifyGeminiError(err: unknown, timeoutMs: number): {
  errorCode: GeminiErrorCode;
  reason: string;
} {
  if (err instanceof Error && err.name === 'AbortError') {
    return {
      errorCode: 'timeout',
      reason: `AI provider request timed out after ${timeoutMs}ms.`,
    };
  }

  const raw = err instanceof Error ? err.message : '';
  const lower = raw.toLowerCase();

  if (lower.includes('api key') || lower.includes('api_key_invalid') || lower.includes('401') || lower.includes('403')) {
    return {
      errorCode: 'invalid_api_key',
      reason: 'AI provider authentication failed (check provider configuration).',
    };
  }
  if (lower.includes('quota') || lower.includes('resource_exhausted')) {
    return {
      errorCode: 'quota_exceeded',
      reason: 'AI provider quota exhausted — please enter details manually or try again later.',
    };
  }
  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many requests')) {
    return {
      errorCode: 'rate_limited',
      reason: 'AI provider rate limit reached — please enter details manually or retry shortly.',
    };
  }
  if (lower.includes('safety') || lower.includes('blocked')) {
    return {
      errorCode: 'safety_refusal',
      reason: 'AI provider declined to process the content due to safety filters.',
    };
  }

  return {
    errorCode: 'provider_error',
    reason: 'AI provider is temporarily unavailable.',
  };
}

async function executeStructuredCall<T>(
  contents: unknown,
  systemInstruction: string | undefined,
  responseJsonSchema: Record<string, unknown>,
  zodSchema: ZodSchema<T>,
  timeoutMs: number
): Promise<GeminiStructuredResult<T>> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      errorCode: 'missing_api_key',
      reason: 'AI provider is not configured on this server.',
      fallbackNeeded: true,
    };
  }

  const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), timeoutMs);

try {
  // Dynamically import GoogleGenAI to fix the CommonJS/ESM error
  const { GoogleGenAI } = await import('@google/genai');

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL || 'gemini-3.5-flash',
    contents: contents as never,
    config: {
      ...(systemInstruction ? { systemInstruction } : {}),
      responseMimeType: 'application/json',
      responseJsonSchema,
      abortSignal: controller.signal,
    },
    
  });

  

    const finishReason = (response as unknown as { candidates?: Array<{ finishReason?: string }> })
      ?.candidates?.[0]?.finishReason;
    if (finishReason && finishReason.toUpperCase().includes('SAFETY')) {
      return {
        ok: false,
        errorCode: 'safety_refusal',
        reason: 'AI provider declined to process the document due to safety filters.',
        fallbackNeeded: true,
      };
    }

    const rawText = response.text?.trim();
    if (!rawText) {
      return {
        ok: false,
        errorCode: 'empty_response',
        reason: 'AI provider returned an empty response (document may be unreadable).',
        fallbackNeeded: true,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return {
        ok: false,
        errorCode: 'malformed_json',
        reason: 'AI provider returned malformed JSON.',
        fallbackNeeded: true,
      };
    }

    const validated = zodSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        errorCode: 'schema_validation_failed',
        reason: 'AI response failed strict schema validation.',
        fallbackNeeded: true,
      };
    }

    return {
      ok: true,
      data: validated.data,
      model: env.GEMINI_MODEL || 'gemini-3.5-flash',
    };
  } catch (err) {
    const classified = classifyGeminiError(err, timeoutMs);
    return {
      ok: false,
      ...classified,
      fallbackNeeded: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reusable server-only Gemini structured JSON wrapper using @google/genai.
 */
export async function generateStructuredJson<T>(
  params: GeminiStructuredParams<T>
): Promise<GeminiStructuredResult<T>> {
  return executeStructuredCall(
    params.userPrompt,
    params.systemInstruction,
    params.responseJsonSchema,
    params.zodSchema,
    params.timeoutMs ?? 12000
  );
}

/**
 * Reusable server-only Gemini multimodal (image/PDF inlineData + prompt) structured JSON wrapper.
 */
export async function generateStructuredMultimodal<T>(
  params: GeminiMultimodalParams<T>
): Promise<GeminiStructuredResult<T>> {
  const contents = [
    {
      inlineData: {
        data: params.inlineData.data,
        mimeType: params.inlineData.mimeType,
      },
    },
    { text: params.prompt },
  ];
  return executeStructuredCall(
    contents,
    params.systemInstruction,
    params.jsonSchema,
    params.zodSchema,
    params.timeoutMs ?? 20000
  );
}

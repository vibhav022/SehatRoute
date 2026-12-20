import { GoogleGenAI } from '@google/genai';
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

export type GeminiStructuredResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; reason: string; fallbackNeeded: true };

async function executeStructuredCall<T>(
  contents: unknown,
  systemInstruction: string | undefined,
  responseJsonSchema: Record<string, unknown>,
  zodSchema: ZodSchema<T>,
  timeoutMs: number
): Promise<GeminiStructuredResult<T>> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: 'GEMINI_API_KEY not configured', fallbackNeeded: true };
  }

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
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

    const rawText = response.text?.trim();
    if (!rawText) {
      return { ok: false, reason: 'Empty response from Gemini', fallbackNeeded: true };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return { ok: false, reason: 'Invalid JSON returned by Gemini', fallbackNeeded: true };
    }

    const validated = zodSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        reason: `Schema validation failed: ${validated.error.issues[0]?.message ?? 'invalid'}`,
        fallbackNeeded: true,
      };
    }

    return {
      ok: true,
      data: validated.data,
      model: env.GEMINI_MODEL || 'gemini-3.5-flash',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini error';
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      reason: isAbort ? `Gemini request timed out after ${timeoutMs}ms` : message,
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
    params.prompt,
  ];
  return executeStructuredCall(
    contents,
    params.systemInstruction,
    params.jsonSchema,
    params.zodSchema,
    params.timeoutMs ?? 20000
  );
}

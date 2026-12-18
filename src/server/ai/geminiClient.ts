import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 45_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 45_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Live API (BidiGenerateContent) requires v1beta
export const liveAi = audioAi;

export function assertGeminiConfigured(): void {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Set it in the server environment and restart the server.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const msg = err?.message || 'AI service request failed';
  if (err?.statusCode === 503 || msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: msg };
  }
  if (err?.status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 502,
      message: 'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (err?.status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  if (err?.status === 504 || /timed?\s*out|timeout|abort(ed)?/i.test(msg)) {
    return { status: 504, message: 'Gemini request timed out. Please retry.' };
  }
  return { status: 500, message: msg };
}

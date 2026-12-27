import genAI from '../config/gemini';
import { GenerateContentResult, ModelParams, Part } from '@google/generative-ai';

// Active, fast Flash models only (removed retired 1.x / 2.x models)
export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
] as const;

export const MAX_PROMPT_CHARS = 12000;

export const cleanAndTruncateText = (text: string, maxChars: number = MAX_PROMPT_CHARS): string => {
  const normalized = (text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (normalized.length <= maxChars) return normalized;
  return normalized.slice(0, maxChars);
};

export interface GenerateWithFallbackOptions {
  /** Additional model params (systemInstruction, generationConfig, etc.) */
  modelParams?: Omit<ModelParams, 'model'>;
  /** Ordered list of models to try */
  models?: readonly string[];
  /** Number of retries per model on 503/429 errors (default: 1 for fast failover) */
  maxRetries?: number;
  /** Initial backoff delay in ms (default: 500ms) */
  initialDelayMs?: number;
  /** Per-request timeout in ms (default: 15000ms) */
  timeoutMs?: number;
  /** Default maxOutputTokens when not explicitly set in modelParams.generationConfig */
  maxOutputTokens?: number;
}

export interface GenerateWithFallbackResult {
  result: GenerateContentResult;
  modelUsed: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const withTimeout = <T>(promise: Promise<T>, ms: number, modelName: string): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err: any = new Error(`Gemini request timed out after ${ms}ms (${modelName})`);
      err.status = 503;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

const getStatusCode = (error: any): number | undefined => {
  if (typeof error?.status === 'number') return error.status;
  if (typeof error?.statusCode === 'number') return error.statusCode;
  if (typeof error?.response?.status === 'number') return error.response.status;
  const msg = String(error?.message || '');
  const match = msg.match(/\b(404|429|503)\b/);
  return match ? Number(match[1]) : undefined;
};

const isRetryableError = (error: any): boolean => {
  const status = getStatusCode(error);
  if (status === 503 || status === 429) return true;
  const msg = String(error?.message || '').toLowerCase();
  return (
    msg.includes('service unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('too many requests') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('timed out')
  );
};

const isModelNotFoundError = (error: any): boolean => {
  const status = getStatusCode(error);
  if (status === 404) return true;
  const msg = String(error?.message || '').toLowerCase();
  return msg.includes('not found') || msg.includes('not supported');
};

/**
 * Calls Gemini `generateContent` with tight timeout, fast retry (500ms) on 503/429,
 * speed-optimized generation defaults, and automatic fallback across active Flash models.
 */
export const generateContentWithFallback = async (
  prompt: string | Array<string | Part>,
  options: GenerateWithFallbackOptions = {}
): Promise<GenerateWithFallbackResult> => {
  const {
    modelParams = {},
    models = DEFAULT_GEMINI_MODELS,
    maxRetries = 3,
    initialDelayMs = 1000,
    timeoutMs = 15000,
    maxOutputTokens = 1024,
  } = options;

  const mergedGenerationConfig = {
    temperature: 0.3,
    maxOutputTokens,
    ...(modelParams.generationConfig || {}),
  };

  let lastError: unknown;

  for (let m = 0; m < models.length; m++) {
    const modelName = models[m];
    const model = genAI.getGenerativeModel({
      ...modelParams,
      generationConfig: mergedGenerationConfig,
      model: modelName,
    });

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await withTimeout(model.generateContent(prompt), timeoutMs, modelName);
        if (m > 0 || attempt > 0) {
          console.log(
            `Gemini succeeded with model "${modelName}" (attempt ${attempt + 1}/${maxRetries + 1})`
          );
        }
        return { result, modelUsed: modelName };
      } catch (error) {
        lastError = error;
        const retryable = isRetryableError(error);
        const notFound = isModelNotFoundError(error);

        if (notFound) {
          console.warn(`Gemini model "${modelName}" unavailable (404), trying next fallback model...`);
          break;
        }

        if (retryable && attempt < maxRetries) {
          const delayMs = initialDelayMs * Math.pow(2, attempt);
          console.warn(
            `Gemini "${modelName}" transient error (attempt ${attempt + 1}/${maxRetries + 1}). Retrying in ${delayMs}ms...`
          );
          await sleep(delayMs);
          continue;
        }

        if (retryable) {
          if (m < models.length - 1) {
            console.warn(
              `Gemini "${modelName}" exhausted retries. Falling back to "${models[m + 1]}"...`
            );
          }
          break;
        }

        throw error;
      }
    }
  }

  if (isRetryableError(lastError)) {
    const busyErr: any = new Error(
      'AI is busy right now — please wait a few seconds and try again.'
    );
    busyErr.status = 503;
    throw busyErr;
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All Gemini models failed to respond.');
};

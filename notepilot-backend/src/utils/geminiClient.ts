import genAI from '../config/gemini';
import { GenerateContentResult, ModelParams, Part } from '@google/generative-ai';

export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
] as const;

export interface GenerateWithFallbackOptions {
  /** Additional model params (systemInstruction, generationConfig, etc.) */
  modelParams?: Omit<ModelParams, 'model'>;
  /** Ordered list of models to try */
  models?: readonly string[];
  /** Number of retries per model on 503/429 errors */
  maxRetries?: number;
  /** Initial backoff delay in ms (doubles each retry: 1000ms, 2000ms, ...) */
  initialDelayMs?: number;
}

export interface GenerateWithFallbackResult {
  result: GenerateContentResult;
  modelUsed: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    msg.includes('rate limit')
  );
};

const isModelNotFoundError = (error: any): boolean => {
  const status = getStatusCode(error);
  if (status === 404) return true;
  const msg = String(error?.message || '').toLowerCase();
  return msg.includes('not found') || msg.includes('not supported');
};

/**
 * Calls Gemini `generateContent` with exponential-backoff retries on 503/429
 * and automatic fallback across `DEFAULT_GEMINI_MODELS`.
 */
export const generateContentWithFallback = async (
  prompt: string | Array<string | Part>,
  options: GenerateWithFallbackOptions = {}
): Promise<GenerateWithFallbackResult> => {
  const {
    modelParams = {},
    models = DEFAULT_GEMINI_MODELS,
    maxRetries = 2,
    initialDelayMs = 1000,
  } = options;

  let lastError: unknown;

  for (let m = 0; m < models.length; m++) {
    const modelName = models[m];
    const model = genAI.getGenerativeModel({
      ...modelParams,
      model: modelName,
    });

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await model.generateContent(prompt);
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
          break; // Immediately move to next model
        }

        if (retryable && attempt < maxRetries) {
          const delayMs = initialDelayMs * Math.pow(2, attempt);
          console.warn(
            `Gemini "${modelName}" returned transient error (attempt ${attempt + 1}/${maxRetries + 1}). Retrying in ${delayMs}ms...`
          );
          await sleep(delayMs);
          continue;
        }

        if (retryable && m < models.length - 1) {
          console.warn(
            `Gemini "${modelName}" exhausted retries. Falling back to "${models[m + 1]}"...`
          );
          break; // Move to next fallback model
        }

        throw error;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All Gemini models failed to respond.');
};

import { generateContentWithFallback } from './geminiClient';
import { GenerationConfig, Part } from '@google/generative-ai';

// Interface for summary generation options
export interface SummaryOptions {
  length: 'short' | 'medium' | 'long';
  style: 'bullet-points' | 'paragraph' | 'outline';
  focusAreas?: string[];
}

// Interface for the returned summary object
export interface SummaryResult {
  summary: string;
  keyPoints: string[];
  wordCount: number;
}

/**
 * Summarizes a given piece of text using the Gemini API.
 * @param text The source text to summarize.
 * @param options Configuration options for the summary.
 * @returns A promise that resolves to a SummaryResult object.
 */
export const summarizeText = async (
  text: string,
  options: SummaryOptions = { length: 'medium', style: 'paragraph' }
): Promise<SummaryResult> => {
  const cleanedText = typeof text === 'string' ? text.trim() : '';
  if (!cleanedText) {
    throw new Error('Cannot summarize empty text. Please provide some notes or document content.');
  }

  try {
    const lengthInstructions = {
      short: 'in 2-3 concise sentences',
      medium: 'in one or two detailed paragraphs',
      long: 'in three to four comprehensive paragraphs'
    };

    const styleInstructions = {
      'bullet-points': 'Format the summary as a list of clear bullet points',
      'paragraph': 'Write the summary in a coherent paragraph format',
      'outline': 'Create a structured outline of the text for the summary'
    };

    const focusInstruction = options.focusAreas?.length 
      ? `Pay special attention to the following topics: ${options.focusAreas.join(', ')}.` 
      : '';

    // 1. Define the system instruction.
    const systemInstruction: Part = {
      text: "You are an expert at creating clear, concise, and accurate summaries that capture the essential information of a text. Your response must be in JSON format.",
    };

    // 2. Create the user prompt.
    const prompt = `
      Summarize the following text ${lengthInstructions[options.length]}.
      ${styleInstructions[options.style]}.
      ${focusInstruction}

      Also, extract between 5 and 7 of the most important key points from the text as a separate list.

      Text to summarize:
      ---
      ${cleanedText}
      ---
    `;

    // 3. Configure the model for JSON output.
    const generationConfig: GenerationConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT" as any,
        properties: {
          summary: { type: "STRING" as any },
          keyPoints: { type: "ARRAY" as any, items: { type: "STRING" as any } },
        },
        required: ["summary", "keyPoints"],
      },
    };

    // 4. Call the API with retry and model fallback.
    const { result } = await generateContentWithFallback(prompt, {
      modelParams: {
        systemInstruction,
        generationConfig,
      },
    });
    const responseText = result.response.text();

    if (!responseText) {
      throw new Error('No response from Gemini API');
    }
    
    // 5. Parse the response (strip optional markdown fences) and construct the final object.
    const rawJson = responseText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const aiResult = JSON.parse(rawJson);

    return {
      summary: aiResult.summary,
      keyPoints: Array.isArray(aiResult.keyPoints) ? aiResult.keyPoints : [],
      wordCount: cleanedText.split(/\s+/).length, // Calculate word count from original text
    };

  } catch (err: any) {
    console.error('Gemini summarize error:', err?.status, err?.message, err);
    throw new Error(`Failed to summarize text: ${err?.message || 'Unknown error'}`);
  }
};


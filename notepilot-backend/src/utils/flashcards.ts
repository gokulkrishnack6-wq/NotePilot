import { generateContentWithFallback, cleanAndTruncateText } from './geminiClient';
import { GenerationConfig, Part } from '@google/generative-ai';

// The Flashcard interface remains the same
export interface Flashcard {
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
}

/**
 * Generates flashcards from a given piece of content using the Gemini API.
 * @param content The source text to create flashcards from.
 * @param numberOfCards The number of flashcards to generate.
 * @returns A promise that resolves to an array of Flashcard objects.
 */
export const generateFlashcards = async (
  content: string,
  numberOfCards: number = 10,
  instructions?: string
): Promise<Flashcard[]> => {
  try {
    // 1. Define the system instruction to set the AI's role.
    const systemInstruction: Part = {
      text: 'Flashcard expert. Respond ONLY with valid JSON. Be concise and direct — no filler text.',
    };

    const cleanedInstructions =
      instructions && instructions.trim() && instructions.trim().toLowerCase() !== 'yes'
        ? instructions.trim()
        : 'Cover the most important terms, definitions, and concepts.';

    // 2. Create a specific prompt separating PDF source content from optional instructions.
    const prompt = `
Create exactly ${numberOfCards} flashcards based ONLY on the Source PDF content below.
Each flashcard should have a clear question/term on the front and a concise answer/definition on the back.
Include a mix of difficulty levels ('easy', 'medium', 'hard') and at least two relevant tags for each card.

User instructions: ${cleanedInstructions}

Source PDF content:
---
${cleanAndTruncateText(content, 12000)}
---
`.trim();

    // 3. Configure the model to use JSON output with a specific schema.
    const generationConfig: GenerationConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY" as any, // Using type assertion to bypass type definition issues
        items: {
          type: "OBJECT" as any,
          properties: {
            front: { type: "STRING" as any },
            back: { type: "STRING" as any },
            difficulty: { type: "STRING" as any, enum: ["easy", "medium", "hard"] },
            tags: { type: "ARRAY" as any, items: { type: "STRING" as any } },
          },
          required: ["front", "back", "difficulty", "tags"],
        },
      },
    };
    
    // 4. Call the API with retry and model fallback.
    const { result } = await generateContentWithFallback(prompt, {
      maxOutputTokens: 1500,
      modelParams: {
        systemInstruction,
        generationConfig,
      },
    });
    const responseText = result.response.text();

    if (!responseText) {
      throw new Error('No response from Gemini API');
    }

    // 5. Parse the validated JSON string.
    return JSON.parse(responseText);

  } catch (error) {
    console.error('Error generating flashcards with Gemini:', error);
    // Re-throw a more specific error for the caller to handle.
    throw new Error('Failed to generate flashcards. Please check the content and try again.');
  }
};
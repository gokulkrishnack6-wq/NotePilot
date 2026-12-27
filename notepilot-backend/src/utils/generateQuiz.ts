import { generateContentWithFallback, cleanAndTruncateText } from './geminiClient';
import { GenerationConfig, Part } from '@google/generative-ai';

// Interface for a single quiz question
export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  answer?: string;
  explanation: string;
  sourcePage?: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

// Interface for quiz generation options
export interface QuizOptions {
  numberOfQuestions: number;
  difficulty: 'easy' | 'medium' | 'hard';
  questionType: 'multiple-choice' | 'true-false' | 'short-answer' | 'mixed';
  topic?: string;
  instructions?: string;
}

/**
 * Generates a quiz from a given piece of content using the Gemini API.
 * @param content The source text to create the quiz from.
 * @param options Configuration options for the quiz.
 * @returns A promise that resolves to an array of QuizQuestion objects.
 */
export const generateQuiz = async (
  content: string,
  options: QuizOptions
): Promise<QuizQuestion[]> => {
  try {
    // 1. Define the system instruction to set the AI's role.
    const systemInstruction: Part = {
      text: 'Quiz generator. Respond ONLY with valid JSON. Be concise and test understanding — no filler text.',
    };

    const cleanedInstructions =
      options.instructions && options.instructions.trim() && options.instructions.trim().toLowerCase() !== 'yes'
        ? options.instructions.trim()
        : 'Generate a balanced set of questions covering the key concepts.';

    // 2. Create a specific prompt separating PDF source content from optional user instructions.
    const prompt = `
Create a ${options.difficulty} quiz with exactly ${options.numberOfQuestions} ${options.questionType} questions based ONLY on the provided Source PDF content below.
${options.topic ? `The quiz should focus on the topic: ${options.topic}.` : ''}

User instructions: ${cleanedInstructions}
(If the user asks for a specific page like "--- Page 1 ---", difficulty, or question count, prioritize those instructions while staying strictly grounded in the Source PDF content.)

Source PDF content:
---
${cleanAndTruncateText(content, 12000)}
---

Requirements:
- For multiple-choice questions, provide exactly 4 options. For true/false, provide two options: "True" and "False".
- For every question, include a clear and concise explanation for why the correct answer is right.
- Whenever the source contains page markers like "--- Page X ---", set "sourcePage" to that page (e.g., "Page 2") and include "[Page X]" in the "explanation".
- Generate questions ONLY from the Source PDF content above. Never use the short user instruction itself as the quiz topic unless it references the source material.
`.trim();

    // 3. Configure the model to use JSON output with a specific schema.
    const generationConfig: GenerationConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY" as any, // Using type assertion to bypass type definition issues
        items: {
          type: "OBJECT" as any,
          properties: {
            question: { type: "STRING" as any },
            options: { type: "ARRAY" as any, items: { type: "STRING" as any } },
            correctAnswer: { type: "STRING" as any },
            explanation: { type: "STRING" as any },
            sourcePage: { type: "STRING" as any },
            difficulty: { type: "STRING" as any, enum: ["easy", "medium", "hard"] },
          },
          required: ["question", "options", "correctAnswer", "explanation", "difficulty"],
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

    // 5. Safely parse JSON (strip optional markdown fences) and normalize fields.
    const cleaned = responseText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        parsed = JSON.parse(arrayMatch[0]);
      } else {
        const objMatch = cleaned.match(/\{[\s\S]*\}/);
        parsed = objMatch ? JSON.parse(objMatch[0]) : [];
      }
    }

    const rawList: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
      ? parsed.questions
      : Array.isArray(parsed?.quiz)
      ? parsed.quiz
      : Array.isArray(parsed?.items)
      ? parsed.items
      : [];

    return rawList
      .filter((q) => q && typeof q === 'object')
      .map((q) => {
        const answerText = String(q.correctAnswer ?? q.answer ?? '');
        const options = Array.isArray(q.options)
          ? q.options.map((o: any) => String(o ?? '')).filter(Boolean)
          : q.options && typeof q.options === 'object'
          ? Object.values(q.options).map((o: any) => String(o ?? '')).filter(Boolean)
          : [];
        return {
          question: String(q.question ?? q.prompt ?? 'Question'),
          options,
          correctAnswer: answerText,
          answer: answerText,
          explanation: String(q.explanation ?? ''),
          ...(q.sourcePage ? { sourcePage: String(q.sourcePage).trim() } : {}),
          difficulty: (['easy', 'medium', 'hard'].includes(q.difficulty)
            ? q.difficulty
            : options.length > 0
            ? 'medium'
            : 'easy') as 'easy' | 'medium' | 'hard',
        };
      });

  } catch (error: any) {
    console.error('Error generating quiz with Gemini:', error?.status, error?.message, error);
    throw new Error(`Failed to generate quiz: ${error?.message || 'Unknown error'}`);
  }
};


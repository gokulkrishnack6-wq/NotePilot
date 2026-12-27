import { generateContentWithFallback, cleanAndTruncateText } from './geminiClient';
import { GenerationConfig, Part } from '@google/generative-ai';

// Interface for a single quiz question
export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

// Interface for quiz generation options
export interface QuizOptions {
  numberOfQuestions: number;
  difficulty: 'easy' | 'medium' | 'hard';
  questionType: 'multiple-choice' | 'true-false' | 'short-answer' | 'mixed';
  topic?: string;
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

    // 2. Create a specific prompt for the user's request.
    const prompt = `
      Create a ${options.difficulty} quiz with exactly ${options.numberOfQuestions} ${options.questionType} questions based on the following content.
      ${options.topic ? `The quiz should focus on the topic: ${options.topic}.` : ''}

      Content:
      ---
      ${cleanAndTruncateText(content, 12000)}
      ---

      Requirements:
      - For multiple-choice questions, provide exactly 4 options. For true/false, provide two options: "True" and "False".
      - For every question, include a clear and concise explanation for why the correct answer is right.
      - Ensure the questions test understanding and critical thinking, not just simple memorization.
    `;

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

    // 5. Parse the validated JSON string.
    return JSON.parse(responseText);

  } catch (error) {
    console.error('Error generating quiz with Gemini:', error);
    throw new Error('Failed to generate quiz. Please check the content and try again.');
  }
};


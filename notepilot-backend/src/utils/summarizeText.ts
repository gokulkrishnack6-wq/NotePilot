import { generateContentWithFallback, cleanAndTruncateText } from './geminiClient';
import { GenerationConfig, Part } from '@google/generative-ai';

export interface SummaryOptions {
  length: 'short' | 'medium' | 'long';
  style: 'bullet-points' | 'paragraph' | 'outline';
  focusAreas?: string[];
  instructions?: string;
}

export interface SummaryTerm {
  term: string;
  definition: string;
}

export interface SummaryResult {
  summary: string;
  keyPoints: string[];
  importantTerms: SummaryTerm[];
  wordCount: number;
}

const stripMarkdownFences = (raw: string): string => {
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
};

const extractKeyPointsFromText = (raw: string): string[] => {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^([-*•]|\d+\.)\s+/.test(l))
    .map((l) => l.replace(/^([-*•]|\d+\.)\s+/, '').trim())
    .filter(Boolean);
  return lines.slice(0, 8);
};

const normalizeTerms = (terms: any): SummaryTerm[] => {
  if (!Array.isArray(terms)) return [];
  return terms
    .map((item) => {
      if (typeof item === 'string') {
        const [term, ...rest] = item.split(':');
        return rest.length > 0
          ? { term: term.trim(), definition: rest.join(':').trim() }
          : { term: item.trim(), definition: '' };
      }
      if (item && typeof item === 'object') {
        return {
          term: String(item.term || item.name || '').trim(),
          definition: String(item.definition || item.meaning || item.description || '').trim(),
        };
      }
      return null;
    })
    .filter((t): t is SummaryTerm => Boolean(t && t.term));
};

const parseSummaryResponse = (responseText: string): {
  summary: string;
  keyPoints: string[];
  importantTerms: SummaryTerm[];
} => {
  const cleaned = stripMarkdownFences(responseText);

  // Attempt 1: direct JSON parse
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object') {
      return {
        summary: String(parsed.summary || parsed.overview || '').trim() || cleaned,
        keyPoints: Array.isArray(parsed.keyPoints)
          ? parsed.keyPoints.map((p: any) => (typeof p === 'string' ? p.trim() : JSON.stringify(p))).filter(Boolean)
          : extractKeyPointsFromText(String(parsed.summary || '')),
        importantTerms: normalizeTerms(parsed.importantTerms),
      };
    }
  } catch {
    // Attempt 2: extract first JSON object block if wrapped in prose
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed === 'object') {
          return {
            summary: String(parsed.summary || parsed.overview || '').trim() || cleaned,
            keyPoints: Array.isArray(parsed.keyPoints)
              ? parsed.keyPoints.map((p: any) => (typeof p === 'string' ? p.trim() : JSON.stringify(p))).filter(Boolean)
              : extractKeyPointsFromText(String(parsed.summary || '')),
            importantTerms: normalizeTerms(parsed.importantTerms),
          };
        }
      } catch {
        // Fall through to graceful markdown wrapping
      }
    }
  }

  // Attempt 3: graceful fallback wrapping raw text so the user still gets a clean summary
  return {
    summary: cleaned,
    keyPoints: extractKeyPointsFromText(cleaned),
    importantTerms: [],
  };
};

/**
 * Summarizes a given piece of text using the Gemini API with retry/fallback.
 */
export const summarizeText = async (
  text: string,
  options: SummaryOptions = { length: 'medium', style: 'paragraph' }
): Promise<SummaryResult> => {
  const cleanedText = typeof text === 'string' ? cleanAndTruncateText(text, 12000) : '';
  if (!cleanedText) {
    throw new Error('Cannot summarize empty text. Please provide some notes or document content.');
  }

  if (cleanedText.includes('Text could not be automatically extracted in the browser')) {
    throw new Error(
      'This PDF does not have extracted text yet. Please re-upload the PDF or paste text excerpts directly into the notes pane.'
    );
  }

  try {
    const lengthInstructions = {
      short: 'a concise 2–3 sentence overview',
      medium: 'a clear 2–4 sentence overview followed by thorough key concepts',
      long: 'a detailed 3–5 sentence overview covering all major sections thoroughly',
    };

    const styleInstructions = {
      'bullet-points': 'Emphasize crisp, scannable bullet points.',
      paragraph: 'Write the overview in clear, coherent prose paragraphs.',
      outline: 'Structure the overview cleanly like a study outline.',
    };

    const focusInstruction = options.focusAreas?.length
      ? `Pay special attention to: ${options.focusAreas.join(', ')}.`
      : '';

    const systemInstruction: Part = {
      text: 'Academic tutor. Respond ONLY with valid JSON. Be concise, accurate, and direct — zero filler intro/outro text.',
    };

    const cleanedInstructions =
      options.instructions && options.instructions.trim() && options.instructions.trim().toLowerCase() !== 'yes'
        ? `User instructions: ${options.instructions.trim()}`
        : '';

    const prompt = `
Summarize the following Source PDF content with ${lengthInstructions[options.length]}.
${styleInstructions[options.style]}
${focusInstruction}
${cleanedInstructions}

Return a JSON object with:
- "summary": A concise, student-friendly Overview (2–4 sentences, plain text or clean markdown).
- "keyPoints": An array of 5–8 concise key points/concepts directly from the text. Whenever the source contains page markers like "--- Page X ---", append the exact page citation as "[Page X]" at the end of each key point where that fact appears.
- "importantTerms": An array of objects {"term": "...", "definition": "..."} for key terms found in the text (empty array if none).

Source PDF content:
---
${cleanedText}
---
`.trim();

    const generationConfig: GenerationConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT' as any,
        properties: {
          summary: { type: 'STRING' as any },
          keyPoints: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
          importantTerms: {
            type: 'ARRAY' as any,
            items: {
              type: 'OBJECT' as any,
              properties: {
                term: { type: 'STRING' as any },
                definition: { type: 'STRING' as any },
              },
              required: ['term', 'definition'],
            },
          },
        },
        required: ['summary', 'keyPoints'],
      },
    };

    const { result } = await generateContentWithFallback(prompt, {
      maxOutputTokens: 1024,
      modelParams: {
        systemInstruction,
        generationConfig,
      },
    });

    const responseText = result.response.text();
    if (!responseText) {
      throw new Error('No response from Gemini API');
    }

    const parsed = parseSummaryResponse(responseText);

    return {
      summary: parsed.summary,
      keyPoints: parsed.keyPoints,
      importantTerms: parsed.importantTerms,
      wordCount: cleanedText.split(/\s+/).filter(Boolean).length,
    };
  } catch (err: any) {
    console.error('Gemini summarize error:', err?.status, err?.message, err);
    throw new Error(`Failed to summarize text: ${err?.message || 'Unknown error'}`);
  }
};

/**
 * Summarizes a raw PDF buffer directly using Gemini's native PDF vision (inlineData).
 * Ideal fallback for scanned or image-only PDFs where text extraction returns empty/short output.
 */
export const summarizePdfBuffer = async (
  pdfBuffer: Buffer,
  options: SummaryOptions = { length: 'medium', style: 'paragraph' }
): Promise<SummaryResult> => {
  if (!pdfBuffer || pdfBuffer.length === 0) {
    throw new Error('Cannot summarize an empty PDF file.');
  }

  try {
    const lengthInstructions = {
      short: 'a concise 2–3 sentence overview',
      medium: 'a clear 2–4 sentence overview followed by thorough key concepts',
      long: 'a detailed 3–5 sentence overview covering all major sections thoroughly',
    };

    const styleInstructions = {
      'bullet-points': 'Emphasize crisp, scannable bullet points.',
      paragraph: 'Write the overview in clear, coherent prose paragraphs.',
      outline: 'Structure the overview cleanly like a study outline.',
    };

    const systemInstruction: Part = {
      text: [
        'You are an expert academic tutor reading an uploaded PDF document directly (including scanned pages, diagrams, and text).',
        'Always respond with valid JSON matching the requested schema.',
        'Include: (1) a concise Overview (2–4 sentences), (2) 5–8 Key Points/Concepts, and (3) Important Terms & Definitions when present.',
        'Never invent facts that are not supported by the PDF.',
      ].join(' '),
    };

    const prompt = `
Read the attached PDF carefully and summarize it with ${lengthInstructions[options.length]}.
${styleInstructions[options.style]}

Return a JSON object with:
- "summary": A concise, student-friendly Overview (2–4 sentences, plain text or clean markdown).
- "keyPoints": An array of 5–8 concise key points/concepts directly from the PDF.
- "importantTerms": An array of objects {"term": "...", "definition": "..."} for key terms found in the PDF (empty array if none).
`.trim();

    const generationConfig: GenerationConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT' as any,
        properties: {
          summary: { type: 'STRING' as any },
          keyPoints: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
          importantTerms: {
            type: 'ARRAY' as any,
            items: {
              type: 'OBJECT' as any,
              properties: {
                term: { type: 'STRING' as any },
                definition: { type: 'STRING' as any },
              },
              required: ['term', 'definition'],
            },
          },
        },
        required: ['summary', 'keyPoints'],
      },
    };

    const pdfPart: Part = {
      inlineData: {
        data: pdfBuffer.toString('base64'),
        mimeType: 'application/pdf',
      },
    };

    const { result } = await generateContentWithFallback([pdfPart, prompt], {
      modelParams: {
        systemInstruction,
        generationConfig,
      },
    });

    const responseText = result.response.text();
    if (!responseText) {
      throw new Error('No response from Gemini API for PDF vision request');
    }

    const parsed = parseSummaryResponse(responseText);
    const approxWords = [
      parsed.summary,
      ...parsed.keyPoints,
      ...parsed.importantTerms.map((t) => `${t.term} ${t.definition}`),
    ]
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length;

    return {
      summary: parsed.summary,
      keyPoints: parsed.keyPoints,
      importantTerms: parsed.importantTerms,
      wordCount: approxWords,
    };
  } catch (err: any) {
    console.error('Gemini PDF vision summarize error:', err?.status, err?.message, err);
    throw new Error(`Failed to summarize PDF with Gemini vision: ${err?.message || 'Unknown error'}`);
  }
};

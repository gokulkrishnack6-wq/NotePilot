import { Router, Response } from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import { AuthRequest, authenticateToken } from '../middlewares/authMiddleware';
import { simpleRateLimiter } from '../middlewares/rateLimiter';
import { generateContentWithFallback, cleanAndTruncateText } from '../utils/geminiClient';
import { supabase } from '../config/db';
import { DEFAULT_USER_SUBSCRIPTION } from '../models/User';

import { generateQuiz } from '../utils/generateQuiz';
import { summarizeText, summarizePdfBuffer } from '../utils/summarizeText';
import { generateImage } from '../utils/generateImage';
import { generateFlashcards } from '../utils/flashcards';

import { aiValidation } from '../utils/validation';

const router = Router();
const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// Apply authentication and rate limiting to all routes in this file
router.use(authenticateToken);
router.use(simpleRateLimiter);

/**
 * @route   POST /api/ai/extract-pdf
 * @desc    Extract selectable text from an uploaded PDF server-side
 * @access  Private
 */
router.post('/extract-pdf', pdfUpload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'No PDF file uploaded.' });
    }

    const parsed = await pdfParse(req.file.buffer);
    const extracted = (parsed.text || '').trim();

    // Fast path for normal text-based PDFs
    if (extracted.length >= 50) {
      return res.json({
        success: true,
        data: {
          text: extracted,
          pageCount: parsed.numpages || 1,
          wordCount: extracted.split(/\s+/).filter(Boolean).length,
          extractedVia: 'pdf-parse',
        },
      });
    }

    // Fallback: scanned / image-only PDF → send raw PDF bytes directly to Gemini vision
    console.log(
      `PDF text extraction yielded only ${extracted.length} chars; falling back to Gemini PDF vision...`
    );
    const visionResult = await summarizePdfBuffer(req.file.buffer, {
      length: 'long',
      style: 'outline',
    });

    const formattedNotes = [
      visionResult.summary,
      visionResult.keyPoints.length > 0
        ? `\nKey Points:\n${visionResult.keyPoints.map((p) => `- ${p}`).join('\n')}`
        : '',
      visionResult.importantTerms.length > 0
        ? `\nImportant Terms:\n${visionResult.importantTerms
            .map((t) => (t.definition ? `- ${t.term}: ${t.definition}` : `- ${t.term}`))
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return res.json({
      success: true,
      data: {
        text: formattedNotes,
        pageCount: parsed.numpages || 1,
        wordCount: formattedNotes.split(/\s+/).filter(Boolean).length,
        extractedVia: 'gemini-vision',
      },
    });
  } catch (error: any) {
    console.error('Server PDF extract error:', error?.status, error?.message, error);
    return res.status(500).json({
      error: `Failed to extract text from PDF: ${error?.message || 'Unknown error'}`,
    });
  }
});

/**
 * @route   POST /api/ai/summary-pdf
 * @desc    Summarize a raw PDF file directly using Gemini PDF vision (inlineData)
 * @access  Private
 */
router.post('/summary-pdf', pdfUpload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'No PDF file uploaded.' });
    }

    const type = (req.body?.type as string) || 'paragraph';
    const style: 'paragraph' | 'bullet-points' | 'outline' =
      type === 'keypoints' || type === 'bullets' ? 'bullet-points' : 'paragraph';

    const result = await summarizePdfBuffer(req.file.buffer, {
      length: 'medium',
      style,
    });

    const userId = req.user!.id;
    let savedChatId: string | undefined;

    // Fire-and-forget Supabase insert so the HTTP response returns immediately
    void Promise.resolve(
      supabase.from('chats').insert({
        user_id: userId,
        type: 'summary',
        input: { text: req.file.originalname, type },
        output: { text: result.summary },
        metadata: { model: 'gemini-3.8-flash', mode: 'pdf-vision' },
        tags: [],
        is_bookmarked: false,
      })
    )
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error('Supabase chats insert error (summary-pdf):', chatErr.code, chatErr.message);
        }
      })
      .catch((dbErr: any) => {
        console.error('Unexpected Supabase error saving summary-pdf chat:', dbErr?.message);
      });

    return res.json({
      success: true,
      data: {
        summary: result.summary,
        keyPoints: result.keyPoints,
        importantTerms: result.importantTerms,
        originalWordCount: result.wordCount,
      },
    });
  } catch (error: any) {
    console.error('Error creating PDF vision summary:', error?.status, error?.message, error);
    return res.status(500).json({
      error: error?.message || 'Failed to summarize PDF with Gemini vision',
    });
  }
});

/**
 * @route   POST /api/ai/ask
 * @desc    Ask a general question to the Gemini model
 * @access  Private
 */
router.post('/ask', async (req: AuthRequest, res: Response) => {
  try {
    const { question } = req.body;

    if (!question || typeof question !== 'string') {
      return res.status(400).json({ error: "The 'question' field is required and must be a string." });
    }

    const trimmedQuestion = cleanAndTruncateText(question, 12000);
    const { result } = await generateContentWithFallback(trimmedQuestion, {
      maxOutputTokens: 1024,
      modelParams: {
        systemInstruction: {
          text: 'Helpful AI study tutor. Be clear, concise, and direct in Markdown — no filler intro or outro.',
        },
      },
    });

    res.json({ success: true, data: result.response.text() });
  } catch (error) {
    console.error('Error in /ask route:', error);
    res.status(500).json({ error: 'AI request failed' });
  }
});

/**
 * @route   POST /api/ai/summary
 * @desc    Generate a summary from text
 * @access  Private
 */
router.post('/summary', async (req: AuthRequest, res: Response) => {
  try {
    const { text, type = 'paragraph', instructions } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: "The 'text' field is required and must be a non-empty string." });
    }

    if (text.includes('Text could not be automatically extracted in the browser')) {
      return res.status(400).json({
        error:
          'This PDF does not have extracted text yet. Please re-upload the PDF or paste text excerpts directly into the notes pane.',
      });
    }

    let style: 'paragraph' | 'bullet-points' | 'outline' = 'paragraph';
    if (type === 'keypoints' || type === 'bullets') style = 'bullet-points';
    if (type === 'paragraph') style = 'paragraph';

    const length: 'short' | 'medium' | 'long' = 'medium';
    const result = await summarizeText(text, { length, style, instructions });

    const userId = req.user!.id;
    let savedChatId: string | undefined;

    // Fire-and-forget Supabase insert so the summary returns to the user immediately
    void Promise.resolve(
      supabase.from('chats').insert({
        user_id: userId,
        type: 'summary',
        input: { text: cleanAndTruncateText(text, 12000), type },
        output: { text: result.summary },
        metadata: { model: 'gemini-3.8-flash' },
        tags: [],
        is_bookmarked: false,
      })
    )
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error('Supabase chats insert error (summary):', chatErr.code, chatErr.message);
        }
      })
      .catch((dbErr: any) => {
        console.error('Unexpected Supabase error saving summary chat:', dbErr?.message);
      });

    res.json({
      success: true,
      data: {
        summary: result.summary,
        keyPoints: result.keyPoints,
        importantTerms: result.importantTerms,
        originalWordCount: result.wordCount,
      },
    });
  } catch (error: any) {
    console.error('Error creating summary:', error?.status, error?.message, error);
    res.status(500).json({ error: error?.message || 'Failed to create summary' });
  }
});

/**
 * @route   POST /api/ai/quiz
 * @desc    Generate a quiz from content
 * @access  Private
 */
router.post('/quiz', async (req: AuthRequest, res: Response) => {
  try {
    const {
      content,
      numberOfQuestions = 5,
      difficulty = 'medium',
      questionType = 'multiple-choice',
      instructions,
    } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        error: 'No source PDF content found. Please upload a PDF or paste study notes first.',
      });
    }

    const userId = req.user!.id;
    const questions = await generateQuiz(content, {
      numberOfQuestions,
      difficulty,
      questionType,
      instructions,
    });

    void Promise.resolve(
      supabase.from('chats').insert({
        user_id: userId,
        type: 'quiz',
        input: { text: cleanAndTruncateText(content, 12000), numberOfQuestions, difficulty, questionType },
        output: { quiz: { questions } },
        metadata: { model: 'gemini-3.8-flash' },
        tags: [],
        is_bookmarked: false,
      })
    )
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error('Supabase chats insert error (quiz):', chatErr.code, chatErr.message);
        }
      })
      .catch((dbErr: any) => {
        console.error('Unexpected Supabase error saving quiz chat:', dbErr?.message);
      });

    res.json({
      success: true,
      data: {
        quiz: questions,
        questions,
        totalQuestions: questions.length,
      },
    });
  } catch (error: any) {
    console.error('Error creating quiz:', error?.status, error?.message, error);
    res.status(500).json({ error: error?.message || 'Failed to create quiz' });
  }
});

/**
 * @route   POST /api/ai/flashcards
 * @desc    Generate flashcards from content
 * @access  Private
 */
router.post('/flashcards', async (req: AuthRequest, res: Response) => {
  try {
    const { content, type = 'basic', instructions } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({
        error: 'No source PDF content found. Please upload a PDF or paste study notes first.',
      });
    }

    const userId = req.user!.id;
    const flashcards = await generateFlashcards(content, typeof type === 'number' ? type : 10, instructions);

    void Promise.resolve(
      supabase.from('chats').insert({
        user_id: userId,
        type: 'flashcard',
        input: { text: cleanAndTruncateText(content, 12000), type },
        output: { flashcards },
        metadata: { model: 'gemini-3.8-flash' },
        tags: [],
        is_bookmarked: false,
      })
    )
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error('Supabase chats insert error (flashcards):', chatErr.code, chatErr.message);
        }
      })
      .catch((dbErr: any) => {
        console.error('Unexpected Supabase error saving flashcards chat:', dbErr?.message);
      });

    res.json({
      success: true,
      data: {
        flashcards,
        totalCards: flashcards.length,
      },
    });
  } catch (error) {
    console.error('Error creating flashcards:', error);
    res.status(500).json({ error: 'Failed to create flashcards' });
  }
});

/**
 * @route   POST /api/ai/image
 * @desc    Generate an image from a prompt
 * @access  Private
 */
router.post('/image', async (req: AuthRequest, res: Response) => {
  try {
    const { error: validationError, value } = aiValidation.generateImage.validate(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError.details[0].message });
    }

    const { prompt, style } = value;
    const userId = req.user!.id;

    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .select('subscription')
      .eq('id', userId)
      .single();

    if (userErr || !userRow) {
      throw userErr || new Error('User not found');
    }

    const subscription = userRow.subscription || DEFAULT_USER_SUBSCRIPTION;
    const imagesGenerated = subscription.usage?.imagesGenerated ?? 0;

    if (subscription.plan === 'free' && imagesGenerated >= 10) {
      return res.status(429).json({
        error: 'Daily image generation limit reached for free plan.',
        upgrade: true
      });
    }

    const result = await generateImage(prompt, { style });

    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    const { data: chat, error: chatErr } = await supabase
      .from('chats')
      .insert({
        user_id: userId,
        type: 'image',
        input: { imagePrompt: prompt },
        output: { imageUrl: result.imageUrl },
        metadata: { model: 'gemini-3.8-flash' },
        tags: [],
        is_bookmarked: false
      })
      .select('id')
      .single();

    if (chatErr || !chat) {
      throw chatErr || new Error('Failed to save image chat');
    }

    const updatedSubscription = {
      ...subscription,
      usage: {
        ...DEFAULT_USER_SUBSCRIPTION.usage,
        ...subscription.usage,
        imagesGenerated: imagesGenerated + 1
      }
    };

    const { error: updateErr } = await supabase
      .from('users')
      .update({
        subscription: updatedSubscription,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (updateErr) {
      throw updateErr;
    }

    res.json({
      success: true,
      data: {
        imageUrl: result.imageUrl,
        chatId: chat.id
      }
    });
  } catch (error) {
    console.error('Error generating image:', error);
    res.status(500).json({ error: 'Failed to generate image' });
  }
});

export default router;

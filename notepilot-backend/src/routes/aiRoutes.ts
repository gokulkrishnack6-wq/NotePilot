import { Router, Response } from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import { AuthRequest, authenticateToken } from '../middlewares/authMiddleware';
import { aiRateLimiter } from '../middlewares/rateLimiter';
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

const persistDocumentChatPair = (params: {
  documentId?: string;
  userId: string;
  userMessage: string;
  assistantType: 'text' | 'summary' | 'quiz' | 'flashcards' | 'image';
  assistantContent: any;
}) => {
  if (!params.documentId) return;
  const now = new Date();
  const assistantTime = new Date(now.getTime() + 10);

  void Promise.resolve(
    supabase.from('document_chats').insert([
      {
        document_id: params.documentId,
        user_id: params.userId,
        role: 'user',
        type: 'text',
        content: params.userMessage,
        created_at: now.toISOString(),
      },
      {
        document_id: params.documentId,
        user_id: params.userId,
        role: 'assistant',
        type: params.assistantType,
        content: params.assistantContent,
        created_at: assistantTime.toISOString(),
      },
    ])
  )
    .then(({ error }) => {
      if (error) {
        console.error('Supabase document_chats insert error:', error.code, error.message);
      }
    })
    .catch((err: any) => {
      console.error('Unexpected error inserting document_chats:', err?.message);
    });
};

// Apply authentication and rate limiting to all routes in this file
router.use(authenticateToken);
router.use(aiRateLimiter);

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
 * Shared handler for /api/ai/ask and /api/ai/chat
 * Keeps PDF context silently in the system instruction so user messages stay clean.
 */
const handleAiChat = async (req: AuthRequest, res: Response) => {
  try {
    const rawQuestion = req.body?.question ?? req.body?.message;
    const rawContext = req.body?.context ?? req.body?.content ?? '';
    const docTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';

    if (!rawQuestion || typeof rawQuestion !== 'string' || !rawQuestion.trim()) {
      return res.status(400).json({ error: "A non-empty 'message' or 'question' field is required." });
    }

    const userMessage = cleanAndTruncateText(rawQuestion, 4000);
    const pdfContext =
      typeof rawContext === 'string' &&
      !rawContext.includes('Text could not be automatically extracted in the browser')
        ? cleanAndTruncateText(rawContext, 12000)
        : '';

    const systemInstructionText = pdfContext
      ? [
          'You are NotePilot, a helpful AI study tutor.',
          `Answer the student's question accurately, clearly, and concisely in Markdown based strictly on the provided source document${docTitle ? ` ("${docTitle}")` : ''}.`,
          'When the source document includes page markers like "--- Page 1 ---", cite the exact source page(s) inline as [Page X] after facts you reference (e.g., "Photosynthesis converts light energy into chemical energy [Page 3].").',
          'If a question is not covered in the document, state that clearly instead of guessing.',
          'Do not repeat or dump the entire source document. No filler intro or outro.',
          '\n--- SOURCE DOCUMENT CONTEXT ---\n' + pdfContext + '\n--- END SOURCE DOCUMENT CONTEXT ---',
        ].join(' ')
      : 'You are NotePilot, a helpful AI study tutor. Be clear, concise, and direct in Markdown — no filler intro or outro.';

    const { result } = await generateContentWithFallback(userMessage, {
      maxOutputTokens: 1024,
      modelParams: {
        systemInstruction: { text: systemInstructionText },
      },
    });

    const answerText = result.response.text();
    const userId = req.user!.id;
    const documentId = typeof req.body?.documentId === 'string' ? req.body.documentId : undefined;

    persistDocumentChatPair({
      documentId,
      userId,
      userMessage,
      assistantType: 'text',
      assistantContent: answerText,
    });

    // Save ONLY the short user message (never the huge PDF context)
    void Promise.resolve(
      supabase.from('chats').insert({
        user_id: userId,
        type: 'question',
        input: { text: userMessage },
        output: { text: answerText },
        metadata: { model: 'gemini-3.8-flash' },
        tags: [],
        is_bookmarked: false,
      })
    )
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error('Supabase chats insert error (chat):', chatErr.code, chatErr.message);
        }
      })
      .catch((dbErr: any) => {
        console.error('Unexpected Supabase error saving chat:', dbErr?.message);
      });

    res.json({ success: true, data: answerText });
  } catch (error: any) {
    console.error('Error in /ask|/chat route:', error?.status, error?.message, error);
    const status = error?.status === 503 || String(error?.message || '').includes('AI is busy') ? 503 : 500;
    res.status(status).json({ error: error?.message || 'AI request failed' });
  }
};

/**
 * @route   POST /api/ai/ask
 * @desc    Ask a question with optional silent PDF context
 * @access  Private
 */
router.post('/ask', handleAiChat);

/**
 * @route   POST /api/ai/chat
 * @desc    Chat with optional silent PDF context
 * @access  Private
 */
router.post('/chat', handleAiChat);

/**
 * @route   POST /api/ai/summary
 * @desc    Generate a summary from text
 * @access  Private
 */
router.post('/summary', async (req: AuthRequest, res: Response) => {
  try {
    const { text, type = 'paragraph', instructions, documentId } = req.body;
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

    const summaryPayload = {
      summary: result.summary,
      keyPoints: result.keyPoints,
      importantTerms: result.importantTerms,
      originalWordCount: result.wordCount,
    };

    persistDocumentChatPair({
      documentId: typeof documentId === 'string' ? documentId : undefined,
      userId,
      userMessage:
        instructions && String(instructions).trim()
          ? String(instructions).trim()
          : 'Generate summary from document',
      assistantType: 'summary',
      assistantContent: summaryPayload,
    });

    res.json({
      success: true,
      data: summaryPayload,
    });
  } catch (error: any) {
    console.error('Error creating summary:', error?.status, error?.message, error);
    const status = error?.status === 503 || String(error?.message || '').includes('AI is busy') ? 503 : 500;
    res.status(status).json({ error: error?.message || 'Failed to create summary' });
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
      documentId,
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

    const quizPayload = {
      quiz: questions,
      questions,
      totalQuestions: questions.length,
    };

    persistDocumentChatPair({
      documentId: typeof documentId === 'string' ? documentId : undefined,
      userId,
      userMessage:
        instructions && String(instructions).trim()
          ? String(instructions).trim()
          : 'Generate quiz from document',
      assistantType: 'quiz',
      assistantContent: quizPayload,
    });

    res.json({
      success: true,
      data: quizPayload,
    });
  } catch (error: any) {
    console.error('Error creating quiz:', error?.status, error?.message, error);
    const status = error?.status === 503 || String(error?.message || '').includes('AI is busy') ? 503 : 500;
    res.status(status).json({ error: error?.message || 'Failed to create quiz' });
  }
});

/**
 * @route   POST /api/ai/flashcards
 * @desc    Generate flashcards from content
 * @access  Private
 */
router.post('/flashcards', async (req: AuthRequest, res: Response) => {
  try {
    const { content, type = 'basic', instructions, documentId } = req.body;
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

    const flashcardsPayload = {
      flashcards,
      totalCards: flashcards.length,
    };

    persistDocumentChatPair({
      documentId: typeof documentId === 'string' ? documentId : undefined,
      userId,
      userMessage:
        instructions && String(instructions).trim()
          ? String(instructions).trim()
          : 'Generate flashcards from document',
      assistantType: 'flashcards',
      assistantContent: flashcardsPayload,
    });

    res.json({
      success: true,
      data: flashcardsPayload,
    });
  } catch (error: any) {
    console.error('Error creating flashcards:', error?.status, error?.message, error);
    const status = error?.status === 503 || String(error?.message || '').includes('AI is busy') ? 503 : 500;
    res.status(status).json({ error: error?.message || 'Failed to create flashcards' });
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

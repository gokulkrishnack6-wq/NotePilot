import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { supabase } from '../config/db';
import {
  DEFAULT_SESSION_PROGRESS,
  DEFAULT_SESSION_SETTINGS,
  mapStudySessionRow
} from '../models/StudySession';
import { mapChatRow } from '../models/Chat';
import { mapDocumentRow } from '../models/Document';
import { studyValidation } from '../utils/validation';

export const createStudySession = async (req: AuthRequest, res: Response) => {
  try {
    const { error, value } = studyValidation.createSession.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { title, subject, description, difficulty, studyMode } = value;
    const userId = req.user!.id;

    const { data, error: insertError } = await supabase
      .from('study_sessions')
      .insert({
        user_id: userId,
        title: title.trim(),
        subject: subject.trim(),
        description,
        documents: [],
        chats: [],
        progress: DEFAULT_SESSION_PROGRESS,
        settings: {
          ...DEFAULT_SESSION_SETTINGS,
          ...(difficulty && { difficulty }),
          ...(studyMode && { studyMode })
        },
        is_active: true
      })
      .select('*')
      .single();

    if (insertError || !data) {
      throw insertError || new Error('Failed to create study session');
    }

    res.status(201).json({
      success: true,
      data: mapStudySessionRow(data)
    });
  } catch (error) {
    console.error('Error creating study session:', error);
    res.status(500).json({ error: 'Failed to create study session' });
  }
};

export const getStudySessions = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { page = 1, limit = 10, subject, isActive } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;

    let query = supabase
      .from('study_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId);

    if (subject) {
      query = query.ilike('subject', `%${String(subject)}%`);
    }
    if (isActive !== undefined) {
      query = query.eq('is_active', isActive === 'true');
    }

    const { data, count, error } = await query
      .order('updated_at', { ascending: false })
      .range(from, to);

    if (error) {
      throw error;
    }

    const sessions = (data || []).map(mapStudySessionRow);
    const total = count ?? 0;

    res.json({
      success: true,
      data: {
        sessions,
        pagination: {
          current: pageNum,
          pages: Math.ceil(total / limitNum),
          total
        }
      }
    });
  } catch (error) {
    console.error('Error fetching study sessions:', error);
    res.status(500).json({ error: 'Failed to fetch study sessions' });
  }
};

export const getStudySessionById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const { data, error } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return res.status(404).json({ error: 'Study session not found' });
    }

    const session = mapStudySessionRow(data);

    // Populate related documents and chats when IDs exist
    let populatedDocuments: any[] = session.documents;
    if (session.documents.length > 0) {
      const { data: docs } = await supabase
        .from('documents')
        .select('id, original_name, upload_date, size, processing_status')
        .in('id', session.documents)
        .eq('user_id', userId);
      if (docs) {
        populatedDocuments = docs.map(d => ({
          id: d.id,
          _id: d.id,
          originalName: d.original_name,
          uploadDate: d.upload_date,
          size: d.size,
          processingStatus: d.processing_status
        }));
      }
    }

    let populatedChats: any[] = session.chats;
    if (session.chats.length > 0) {
      const { data: chats } = await supabase
        .from('chats')
        .select('id, type, created_at, is_bookmarked')
        .in('id', session.chats)
        .eq('user_id', userId);
      if (chats) {
        populatedChats = chats.map(c => ({
          id: c.id,
          _id: c.id,
          type: c.type,
          createdAt: c.created_at,
          isBookmarked: c.is_bookmarked
        }));
      }
    }

    res.json({
      success: true,
      data: {
        ...session,
        documents: populatedDocuments,
        chats: populatedChats
      }
    });
  } catch (error) {
    console.error('Error fetching study session:', error);
    res.status(500).json({ error: 'Failed to fetch study session' });
  }
};

export const updateStudySession = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const updates = req.body;

    const payload: Record<string, any> = {
      updated_at: new Date().toISOString()
    };
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.subject !== undefined) payload.subject = updates.subject;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.documents !== undefined) payload.documents = updates.documents;
    if (updates.chats !== undefined) payload.chats = updates.chats;
    if (updates.progress !== undefined) payload.progress = updates.progress;
    if (updates.settings !== undefined) payload.settings = updates.settings;
    if (updates.isActive !== undefined) payload.is_active = updates.isActive;

    const { data, error } = await supabase
      .from('study_sessions')
      .update(payload)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return res.status(404).json({ error: 'Study session not found' });
    }

    res.json({
      success: true,
      data: mapStudySessionRow(data)
    });
  } catch (error) {
    console.error('Error updating study session:', error);
    res.status(500).json({ error: 'Failed to update study session' });
  }
};

export const addDocumentToSession = async (req: AuthRequest, res: Response) => {
  try {
    const { sessionId, documentId } = req.params;
    const userId = req.user!.id;

    const { data: sessionRow, error: sessionErr } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .maybeSingle();

    if (sessionErr) throw sessionErr;
    if (!sessionRow) {
      return res.status(404).json({ error: 'Study session not found' });
    }

    const { data: docRow, error: docErr } = await supabase
      .from('documents')
      .select('id')
      .eq('id', documentId)
      .eq('user_id', userId)
      .maybeSingle();

    if (docErr) throw docErr;
    if (!docRow) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const currentDocs: string[] = Array.isArray(sessionRow.documents) ? sessionRow.documents : [];
    const updatedDocs = currentDocs.includes(docRow.id)
      ? currentDocs
      : [...currentDocs, docRow.id];

    if (updatedDocs.length !== currentDocs.length) {
      const { error: updateErr } = await supabase
        .from('study_sessions')
        .update({
          documents: updatedDocs,
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (updateErr) throw updateErr;
    }

    res.json({
      success: true,
      data: {
        sessionId: sessionRow.id,
        documentsCount: updatedDocs.length
      }
    });
  } catch (error) {
    console.error('Error adding document to session:', error);
    res.status(500).json({ error: 'Failed to add document to session' });
  }
};

export const updateStudyProgress = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { completedTopics, currentTopic, timeSpent, studyGoals } = req.body;
    const userId = req.user!.id;

    const { data: existing, error: lookupErr } = await supabase
      .from('study_sessions')
      .select('progress')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (lookupErr) throw lookupErr;
    if (!existing) {
      return res.status(404).json({ error: 'Study session not found' });
    }

    const currentProgress = existing.progress || DEFAULT_SESSION_PROGRESS;
    const updatedProgress = {
      ...currentProgress,
      ...(completedTopics && { completedTopics }),
      ...(currentTopic && { currentTopic }),
      ...(studyGoals && { studyGoals }),
      timeSpent: (currentProgress.timeSpent ?? 0) + (typeof timeSpent === 'number' ? timeSpent : 0)
    };

    const { data, error: updateErr } = await supabase
      .from('study_sessions')
      .update({
        progress: updatedProgress,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('progress')
      .single();

    if (updateErr || !data) throw updateErr || new Error('Failed to update progress');

    res.json({
      success: true,
      data: {
        progress: data.progress
      }
    });
  } catch (error) {
    console.error('Error updating study progress:', error);
    res.status(500).json({ error: 'Failed to update study progress' });
  }
};

export const getStudyAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { period = '7d' } = req.query;

    let dateFilter: Date;
    switch (period) {
      case '1d':
        dateFilter = new Date(Date.now() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        dateFilter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    }

    const sinceIso = dateFilter.toISOString();

    const [{ data: sessionRows }, { data: chatRows }, { data: docRows }] = await Promise.all([
      supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', sinceIso),
      supabase
        .from('chats')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', sinceIso),
      supabase
        .from('documents')
        .select('*')
        .eq('user_id', userId)
        .gte('upload_date', sinceIso)
    ]);

    const sessions = (sessionRows || []).map(mapStudySessionRow);
    const chats = (chatRows || []).map(mapChatRow);
    const documents = (docRows || []).map(mapDocumentRow);

    const totalSessions = sessions.length;
    const activeSessions = sessions.filter(s => s.isActive).length;
    const totalStudyTime = sessions.reduce((sum, s) => sum + (s.progress?.timeSpent ?? 0), 0);

    const chatsByType = chats.reduce((acc, chat) => {
      acc[chat.type] = (acc[chat.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    res.json({
      success: true,
      data: {
        period,
        studyStats: {
          totalSessions,
          activeSessions,
          totalStudyTime, // in minutes
          averageSessionTime: totalSessions > 0 ? Math.round(totalStudyTime / totalSessions) : 0
        },
        activityStats: {
          totalChats: chats.length,
          chatsByType,
          documentsUploaded: documents.length
        },
        subjects: sessions.reduce((acc, session) => {
          acc[session.subject] = (acc[session.subject] || 0) + 1;
          return acc;
        }, {} as Record<string, number>)
      }
    });
  } catch (error) {
    console.error('Error getting study analytics:', error);
    res.status(500).json({ error: 'Failed to get study analytics' });
  }
};

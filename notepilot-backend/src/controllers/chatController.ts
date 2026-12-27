import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { supabase } from '../config/db';
import { mapChatRow } from '../models/Chat';

export const getChatHistory = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const {
      page = 1,
      limit = 20,
      type,
      sessionId,
      search,
      startDate,
      endDate
    } = req.query;

    const pageNum = Number(page);
    const limitNum = Number(limit);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;

    let query = supabase
      .from('chats')
      .select('*', { count: 'exact' })
      .eq('user_id', userId);

    if (type) query = query.eq('type', String(type));
    if (sessionId) query = query.eq('session_id', String(sessionId));
    if (startDate) query = query.gte('created_at', new Date(String(startDate)).toISOString());
    if (endDate) query = query.lte('created_at', new Date(String(endDate)).toISOString());

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      throw error;
    }

    let chats = (data || []).map(mapChatRow);

    if (search) {
      const term = String(search).toLowerCase();
      chats = chats.filter(chat =>
        chat.input?.text?.toLowerCase().includes(term) ||
        chat.output?.text?.toLowerCase().includes(term) ||
        chat.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }

    const total = search ? chats.length : (count ?? 0);

    res.json({
      success: true,
      data: {
        chats,
        pagination: {
          current: pageNum,
          pages: Math.ceil(total / limitNum),
          total
        }
      }
    });
  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
};

export const bookmarkChat = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const { data: chat, error: lookupErr } = await supabase
      .from('chats')
      .select('id, is_bookmarked')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (lookupErr) throw lookupErr;
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const nextBookmarked = !chat.is_bookmarked;

    const { error: updateErr } = await supabase
      .from('chats')
      .update({
        is_bookmarked: nextBookmarked,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('user_id', userId);

    if (updateErr) throw updateErr;

    res.json({
      success: true,
      data: {
        chatId: chat.id,
        isBookmarked: nextBookmarked
      }
    });
  } catch (error) {
    console.error('Error bookmarking chat:', error);
    res.status(500).json({ error: 'Failed to bookmark chat' });
  }
};

export const addTagsToChat = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { tags } = req.body;
    const userId = req.user!.id;

    if (!Array.isArray(tags)) {
      return res.status(400).json({ error: 'Tags must be an array' });
    }

    const { data: chat, error: lookupErr } = await supabase
      .from('chats')
      .select('id, tags')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (lookupErr) throw lookupErr;
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const existingTags: string[] = Array.isArray(chat.tags) ? chat.tags : [];
    const newTags = tags.filter((tag: string) => !existingTags.includes(tag));
    const mergedTags = [...existingTags, ...newTags];

    const { error: updateErr } = await supabase
      .from('chats')
      .update({
        tags: mergedTags,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('user_id', userId);

    if (updateErr) throw updateErr;

    res.json({
      success: true,
      data: {
        chatId: chat.id,
        tags: mergedTags
      }
    });
  } catch (error) {
    console.error('Error adding tags:', error);
    res.status(500).json({ error: 'Failed to add tags' });
  }
};

export const deleteChat = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const { data: chat, error: lookupErr } = await supabase
      .from('chats')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (lookupErr) throw lookupErr;
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const { error: deleteErr } = await supabase
      .from('chats')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (deleteErr) throw deleteErr;

    res.json({
      success: true,
      message: 'Chat deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting chat:', error);
    res.status(500).json({ error: 'Failed to delete chat' });
  }
};

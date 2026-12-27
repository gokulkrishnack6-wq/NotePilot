import { Router, Response } from 'express';
import { AuthRequest, authenticateToken } from '../middlewares/authMiddleware';
import { supabase } from '../config/db';

const router = Router();
router.use(authenticateToken);

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const toClientDocument = (row: any) => {
  const sizeBytes = Number(row.size ?? 0);
  const meta = row.metadata && typeof row.metadata === 'object' ? row.metadata : {};
  const fileType: 'pdf' | 'txt' | 'note' =
    meta.fileType === 'pdf' || meta.fileType === 'txt' || meta.fileType === 'note'
      ? meta.fileType
      : String(row.mime_type || '').includes('pdf')
      ? 'pdf'
      : 'note';

  return {
    id: row.id,
    _id: row.id,
    title: meta.title || row.filename || row.original_name || 'Untitled Document',
    fileName: row.original_name || row.filename || 'document.txt',
    fileType,
    fileSize: formatFileSize(sizeBytes),
    sizeBytes,
    pageCount: Number(meta.pageCount ?? 1),
    content: row.extracted_text || '',
    updatedAt: row.updated_at || row.upload_date || row.created_at || new Date().toISOString(),
    tag: Array.isArray(row.tags) && row.tags.length > 0 ? row.tags[0] : fileType.toUpperCase(),
  };
};

/**
 * @route   GET /api/documents
 * @desc    Fetch all documents belonging to the authenticated user (synced across devices)
 * @access  Private
 */
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { data, error } = await supabase
      .from('documents')
      .select('id, filename, original_name, mime_type, size, extracted_text, tags, upload_date, metadata, created_at, updated_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase GET /api/documents error:', error.code, error.message);
      return res.status(500).json({ error: error.message || 'Failed to load documents' });
    }

    const documents = (data || []).map(toClientDocument);
    const totalStorageBytes = documents.reduce((sum, d) => sum + (d.sizeBytes || 0), 0);

    return res.json({
      success: true,
      data: {
        documents,
        totalStorageBytes,
      },
    });
  } catch (err: any) {
    console.error('Error in GET /api/documents:', err?.message, err);
    return res.status(500).json({ error: err?.message || 'Failed to load documents' });
  }
});

/**
 * @route   POST /api/documents
 * @desc    Save a new uploaded PDF or pasted note to Supabase
 * @access  Private
 */
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const {
      title,
      fileName,
      fileType = 'note',
      sizeBytes,
      pageCount = 1,
      content = '',
      tag,
    } = req.body || {};

    const cleanTitle = String(title || fileName || 'Untitled Document').trim();
    const cleanFileName = String(fileName || `${cleanTitle}.txt`).trim();
    const cleanContent = typeof content === 'string' ? content : '';
    const computedBytes =
      typeof sizeBytes === 'number' && !Number.isNaN(sizeBytes)
        ? sizeBytes
        : Buffer.byteLength(cleanContent, 'utf8');
    const nowIso = new Date().toISOString();

    const { data, error } = await supabase
      .from('documents')
      .insert({
        user_id: userId,
        filename: cleanTitle,
        original_name: cleanFileName,
        mime_type: fileType === 'pdf' ? 'application/pdf' : 'text/plain',
        size: computedBytes,
        path: 'supabase',
        extracted_text: cleanContent,
        tags: tag ? [String(tag)] : [String(fileType).toUpperCase()],
        upload_date: nowIso,
        processing_status: 'completed',
        metadata: {
          title: cleanTitle,
          fileType,
          pageCount: Number(pageCount) || 1,
        },
        updated_at: nowIso,
      })
      .select('id, filename, original_name, mime_type, size, extracted_text, tags, upload_date, metadata, created_at, updated_at')
      .single();

    if (error || !data) {
      console.error('Supabase POST /api/documents error:', error?.code, error?.message);
      return res.status(500).json({ error: error?.message || 'Failed to save document' });
    }

    return res.status(201).json({
      success: true,
      data: {
        document: toClientDocument(data),
      },
    });
  } catch (err: any) {
    console.error('Error in POST /api/documents:', err?.message, err);
    return res.status(500).json({ error: err?.message || 'Failed to save document' });
  }
});

/**
 * @route   PUT /api/documents/:id
 * @desc    Update a document's extracted text / notes
 * @access  Private
 */
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;
    const { content, title } = req.body || {};

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof content === 'string') {
      updatePayload.extracted_text = content;
    }
    if (typeof title === 'string' && title.trim()) {
      updatePayload.filename = title.trim();
    }

    const { data, error } = await supabase
      .from('documents')
      .update(updatePayload)
      .eq('id', id)
      .eq('user_id', userId)
      .select('id, filename, original_name, mime_type, size, extracted_text, tags, upload_date, metadata, created_at, updated_at')
      .maybeSingle();

    if (error) {
      console.error('Supabase PUT /api/documents error:', error.code, error.message);
      return res.status(500).json({ error: error.message || 'Failed to update document' });
    }
    if (!data) {
      return res.status(404).json({ error: 'Document not found' });
    }

    return res.json({
      success: true,
      data: {
        document: toClientDocument(data),
      },
    });
  } catch (err: any) {
    console.error('Error in PUT /api/documents:', err?.message, err);
    return res.status(500).json({ error: err?.message || 'Failed to update document' });
  }
});

/**
 * @route   GET /api/documents/:id/chats
 * @desc    Fetch saved chat/study history for a document across devices
 * @access  Private
 */
router.get('/:id/chats', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const { data, error } = await supabase
      .from('document_chats')
      .select('id, document_id, role, type, content, created_at')
      .eq('document_id', id)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Supabase GET /api/documents/:id/chats error:', error.code, error.message);
      return res.status(500).json({ error: error.message || 'Failed to load document chats' });
    }

    const messages = (data || []).map((row: any) => ({
      id: row.id,
      role: row.role,
      type: row.type || 'text',
      content: row.content,
      createdAt: row.created_at,
    }));

    return res.json({
      success: true,
      data: { messages },
    });
  } catch (err: any) {
    console.error('Error in GET /api/documents/:id/chats:', err?.message, err);
    return res.status(500).json({ error: err?.message || 'Failed to load document chats' });
  }
});

/**
 * @route   DELETE /api/documents/:id
 * @desc    Delete a document from Supabase (syncs removal across devices)
 * @access  Private
 */
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const { data, error } = await supabase
      .from('documents')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Supabase DELETE /api/documents error:', error.code, error.message);
      return res.status(500).json({ error: error.message || 'Failed to delete document' });
    }
    if (!data) {
      return res.status(404).json({ error: 'Document not found' });
    }

    return res.json({
      success: true,
      message: 'Document deleted',
    });
  } catch (err: any) {
    console.error('Error in DELETE /api/documents:', err?.message, err);
    return res.status(500).json({ error: err?.message || 'Failed to delete document' });
  }
});

export default router;

export interface IDocument {
  id: string;
  _id: string;
  userId: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  extractedText?: string;
  summary?: string;
  keyPoints?: string[];
  tags: string[];
  uploadDate: string;
  lastProcessed?: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  metadata: {
    pageCount?: number;
    language?: string;
    confidence?: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export const mapDocumentRow = (row: any): IDocument => ({
  id: row.id,
  _id: row.id,
  userId: row.user_id,
  filename: row.filename,
  originalName: row.original_name,
  mimeType: row.mime_type,
  size: row.size,
  path: row.path,
  extractedText: row.extracted_text ?? undefined,
  summary: row.summary ?? undefined,
  keyPoints: row.key_points ?? [],
  tags: row.tags ?? [],
  uploadDate: row.upload_date ?? row.created_at,
  lastProcessed: row.last_processed ?? undefined,
  processingStatus: row.processing_status ?? 'pending',
  metadata: row.metadata ?? {},
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

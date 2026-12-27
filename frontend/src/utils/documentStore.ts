export interface StudyDocument {
  id: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'note';
  fileSize: string;
  sizeBytes?: number;
  pageCount: number;
  content: string;
  updatedAt: string;
  tag?: string;
}

const LEGACY_STORAGE_KEY = 'notepilot_documents_v1';

const getStorageKey = (userId?: string): string | null => {
  if (!userId) return null;
  return `notepilot_documents_${userId}`;
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatRelativeTime = (iso: string): string => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just uploaded';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
};

export const getWordCount = (text: string): number => {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
};

export const getTotalStorageBytes = (docs: StudyDocument[]): number => {
  return docs.reduce((sum, doc) => {
    if (typeof doc.sizeBytes === 'number' && !Number.isNaN(doc.sizeBytes)) {
      return sum + doc.sizeBytes;
    }
    return sum + new Blob([doc.content || '']).size;
  }, 0);
};

export const loadDocuments = (userId?: string): StudyDocument[] => {
  try {
    if (localStorage.getItem(LEGACY_STORAGE_KEY) !== null) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }

    const key = getStorageKey(userId);
    if (!key) return [];

    const raw = localStorage.getItem(key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (doc: StudyDocument) => doc && typeof doc.id === 'string' && !doc.id.startsWith('sample-')
    );
  } catch {
    return [];
  }
};

export const saveDocuments = (docs: StudyDocument[], userId?: string): void => {
  try {
    const key = getStorageKey(userId);
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(docs));
  } catch (err) {
    console.warn('Could not persist documents to localStorage:', err);
  }
};

export const addDocument = (doc: StudyDocument, userId?: string): StudyDocument[] => {
  const existing = loadDocuments(userId);
  const next = [doc, ...existing];
  saveDocuments(next, userId);
  window.dispatchEvent(new Event('notepilot:docs-updated'));
  return next;
};

export const deleteDocumentById = (id: string, userId?: string): StudyDocument[] => {
  const existing = loadDocuments(userId);
  const next = existing.filter((d) => d.id !== id);
  saveDocuments(next, userId);
  window.dispatchEvent(new Event('notepilot:docs-updated'));
  return next;
};

export const getDocumentById = (id: string, userId?: string): StudyDocument | undefined => {
  return loadDocuments(userId).find((d) => d.id === id);
};

export const extractTextFromFile = async (file: File): Promise<{ text: string; pageCount: number }> => {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    return { text, pageCount: Math.max(1, Math.ceil(text.length / 2200)) };
  }

  // 1) Try client-side PDF extraction with Vite-bundled worker
  try {
    const pdfjsLib = await import('pdfjs-dist');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    const maxPages = Math.min(pdf.numPages, 40);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      fullText += `\n--- Page ${i} ---\n${pageText}\n`;
    }
    const plainBrowserText = fullText.replace(/---\s*Page\s*\d+\s*---/g, '').trim();
    if (
      plainBrowserText.length >= 50 &&
      !plainBrowserText.includes('Text could not be automatically extracted')
    ) {
      return { text: fullText.trim(), pageCount: pdf.numPages };
    }
  } catch (err) {
    console.warn('Browser PDF extraction failed, falling back to server extractor:', err);
  }

  // 2) Fallback: server-side extraction (pdf-parse + Gemini PDF vision inlineData for scanned PDFs)
  try {
    const { extractPdfText } = await import('../api');
    const { data } = await extractPdfText(file);
    if (data?.data?.text && data.data.text.trim().length > 0) {
      return { text: data.data.text.trim(), pageCount: data.data.pageCount || 1 };
    }
  } catch (serverErr: any) {
    const msg = serverErr?.response?.data?.error;
    if (msg) {
      throw new Error(msg);
    }
    console.warn('Server PDF extraction failed:', serverErr);
  }

  throw new Error(
    'Could not read text from this PDF. Please paste study notes directly in the workspace.'
  );
};

export interface StudyDocument {
  id: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'note';
  fileSize: string;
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
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
};

export const loadDocuments = (userId?: string): StudyDocument[] => {
  try {
    // Remove legacy global demo key if it exists from earlier versions
    if (localStorage.getItem(LEGACY_STORAGE_KEY) !== null) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }

    const key = getStorageKey(userId);
    if (!key) return [];

    const raw = localStorage.getItem(key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Filter out any legacy sample documents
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
  return next;
};

export const deleteDocumentById = (id: string, userId?: string): StudyDocument[] => {
  const existing = loadDocuments(userId);
  const next = existing.filter((d) => d.id !== id);
  saveDocuments(next, userId);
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

  // Try client-side PDF extraction using pdfjs-dist; fall back cleanly if worker is unavailable
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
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
    if (fullText.trim().length > 0) {
      return { text: fullText.trim(), pageCount: pdf.numPages };
    }
  } catch (err) {
    console.warn('PDF text extraction fallback used:', err);
  }

  return {
    text: `Uploaded document: ${file.name}\n\n(Text could not be automatically extracted in the browser. You can paste specific excerpts into the Study Workspace or ask NotePilot AI questions directly.)`,
    pageCount: 1,
  };
};

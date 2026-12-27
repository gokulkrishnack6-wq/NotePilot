import React, { useContext, useMemo, useRef, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../../../context/AuthContext';
import {
  addDocument,
  deleteDocumentById,
  extractTextFromFile,
  formatFileSize,
  formatRelativeTime,
  loadDocuments,
  type StudyDocument,
} from '../../../utils/documentStore';

const DashboardPage: React.FC = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userId = auth?.user?.id;
  const [documents, setDocuments] = useState<StudyDocument[]>(() => loadDocuments(userId));
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const firstName = auth?.user?.profile?.firstName || auth?.user?.username || 'Student';

  useEffect(() => {
    setDocuments(loadDocuments(userId));
  }, [userId]);

  useEffect(() => {
    if (searchParams.get('upload') === '1' && fileInputRef.current) {
      fileInputRef.current.focus();
    }
  }, [searchParams]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        (doc.tag && doc.tag.toLowerCase().includes(q))
    );
  }, [documents, searchQuery]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const lower = file.name.toLowerCase();

    if (!lower.endsWith('.pdf') && !lower.endsWith('.txt') && !lower.endsWith('.md')) {
      toast.error('Please upload a PDF, TXT, or Markdown (.md) file.');
      return;
    }

    setIsUploading(true);
    try {
      const { text, pageCount } = await extractTextFromFile(file);
      const baseTitle = file.name.replace(/\.(pdf|txt|md)$/i, '').replace(/[-_]+/g, ' ');
      const newDoc: StudyDocument = {
        id: `doc-${Date.now()}`,
        title: baseTitle.charAt(0).toUpperCase() + baseTitle.slice(1),
        fileName: file.name,
        fileType: lower.endsWith('.pdf') ? 'pdf' : 'txt',
        fileSize: formatFileSize(file.size),
        pageCount,
        content: text,
        updatedAt: new Date().toISOString(),
        tag: lower.endsWith('.pdf') ? 'PDF' : 'Notes',
      };
      const updated = addDocument(newDoc, userId);
      setDocuments(updated);
      toast.success(`"${newDoc.title}" added to your library!`);
    } catch (err) {
      console.error(err);
      toast.error('Could not process that file. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDelete = (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    const updated = deleteDocumentById(id, userId);
    setDocuments(updated);
    toast.success(`Deleted "${title}"`);
  };

  const openWorkspace = (docId: string, tab: 'summary' | 'flashcards' | 'quiz' | 'ask' = 'summary') => {
    navigate(`/workspace/${docId}?tab=${tab}`);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] dark:bg-[#0F1117]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8] mb-1">
              Study Library
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Welcome back, {firstName}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
              Upload a PDF or open any note to generate summaries, flashcards, and quizzes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {isUploading ? 'Processing...' : 'Upload PDF'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md"
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />
        </div>

        {/* Drag-and-drop Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`group rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-[#4F46E5] bg-[#EEF2FF]/70 dark:bg-[#312E81]/30'
              : 'border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] hover:border-[#4F46E5]/60 dark:hover:border-[#818CF8]/60 hover:bg-[#F8FAFC] dark:hover:bg-[#1B1E2B]'
          }`}
        >
          <div className="w-11 h-11 mx-auto mb-3 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/70 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center group-hover:scale-105 transition-transform">
            {isUploading ? (
              <span className="w-5 h-5 border-2 border-[#4F46E5]/30 border-t-[#4F46E5] rounded-full animate-spin" />
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
            )}
          </div>
          <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
            {isUploading ? 'Extracting text from document...' : 'Drop your PDF or notes here, or click to browse'}
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
            Supports PDF, TXT, and Markdown files • Opens directly in the AI Study Workspace
          </p>
        </div>

        {/* Search + View Toggle Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <svg
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents by title, file name, or subject..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] text-sm text-[#0F172A] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5]"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              {filteredDocs.length} {filteredDocs.length === 1 ? 'document' : 'documents'}
            </span>
            <div className="inline-flex p-1 rounded-lg border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#C7D2FE]'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#C7D2FE]'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Documents Grid / List */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] p-12 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                {searchQuery ? 'No matching documents' : 'No documents yet'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-md mx-auto">
                {searchQuery
                  ? 'Try a different search term or clear your filter.'
                  : 'No documents yet. Upload your first PDF to generate summaries, flashcards, and quizzes.'}
              </p>
            </div>
            {!searchQuery && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-60"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                </svg>
                Upload your first PDF
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => openWorkspace(doc.id, 'summary')}
                className="group flex flex-col justify-between p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] hover:border-[#4F46E5]/60 dark:hover:border-[#818CF8]/60 hover:shadow-sm transition-all cursor-pointer np-fade-in"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/70 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {doc.tag && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F1F5F9] dark:bg-[#222536] text-[#475569] dark:text-[#CBD5E1]">
                          {doc.tag}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, doc.id, doc.title)}
                        aria-label={`Delete ${doc.title}`}
                        title="Delete document"
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#7F1D1D]/30 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-[#0F172A] dark:text-white group-hover:text-[#4F46E5] dark:group-hover:text-[#818CF8] transition-colors line-clamp-2">
                    {doc.title}
                  </h3>
                  <p className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8] mt-1 truncate">
                    {doc.fileName}
                  </p>
                  <div className="flex items-center gap-3 mt-3 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    <span>{doc.pageCount} pages</span>
                    <span>•</span>
                    <span>{doc.fileSize}</span>
                    <span>•</span>
                    <span>{formatRelativeTime(doc.updatedAt)}</span>
                  </div>
                </div>

                {/* Quick Action Pills */}
                <div className="flex flex-wrap gap-1.5 mt-5 pt-4 border-t border-[#F1F5F9] dark:border-[#222536]">
                  {(
                    [
                      { key: 'summary', label: 'Summary' },
                      { key: 'flashcards', label: 'Flashcards' },
                      { key: 'quiz', label: 'Quiz' },
                      { key: 'ask', label: 'Chat' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openWorkspace(doc.id, pill.key);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F8FAFC] dark:bg-[#1B1E2B] border border-[#E5E7EB] dark:border-[#2E3347] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#EEF2FF] dark:hover:bg-[#312E81] hover:border-[#C7D2FE] dark:hover:border-[#4F46E5] hover:text-[#4F46E5] dark:hover:text-[#E0E7FF] transition-colors"
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] divide-y divide-[#E5E7EB] dark:divide-[#2E3347] overflow-hidden">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => openWorkspace(doc.id, 'summary')}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#1B1E2B] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81]/70 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                      {doc.fileName} • {doc.pageCount} pages • {doc.fileSize} • {formatRelativeTime(doc.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center flex-wrap gap-1.5 flex-shrink-0">
                  {(
                    [
                      { key: 'summary', label: 'Summary' },
                      { key: 'flashcards', label: 'Flashcards' },
                      { key: 'quiz', label: 'Quiz' },
                      { key: 'ask', label: 'Chat' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openWorkspace(doc.id, pill.key);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#FAFAFA] dark:bg-[#0F1117] border border-[#E5E7EB] dark:border-[#2E3347] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#EEF2FF] dark:hover:bg-[#312E81] hover:text-[#4F46E5] dark:hover:text-[#E0E7FF] transition-colors"
                    >
                      {pill.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, doc.id, doc.title)}
                    aria-label={`Delete ${doc.title}`}
                    title="Delete document"
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#7F1D1D]/30 transition-colors ml-1"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Standalone AI Tools Row */}
        <section className="pt-4 border-t border-[#E5E7EB] dark:border-[#2E3347]">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white mb-3">
            Quick AI Tools
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { id: 'ask', label: 'Ask AI', sub: 'Free-form Q&A' },
              { id: 'summary', label: 'Summary', sub: 'Condense notes' },
              { id: 'flashcards', label: 'Flashcards', sub: 'Active recall' },
              { id: 'quiz', label: 'Quiz Generator', sub: 'Test yourself' },
              { id: 'image', label: 'Image Gen', sub: 'Visual diagrams' },
            ].map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => navigate(`/feature/${tool.id}`)}
                className="text-left p-3.5 rounded-xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] hover:border-[#4F46E5]/60 dark:hover:border-[#818CF8]/60 transition-colors"
              >
                <div className="text-sm font-semibold text-[#0F172A] dark:text-white">{tool.label}</div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">{tool.sub}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;

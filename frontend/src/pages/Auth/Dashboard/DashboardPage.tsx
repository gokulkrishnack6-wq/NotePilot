import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../../../context/AuthContext';
import {
  extractTextFromFile,
  formatRelativeTime,
  type StudyDocument,
} from '../../../utils/documentStore';
import { createDocument, deleteDocumentApi, fetchDocuments } from '../../../api';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const DashboardPage: React.FC = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userId = auth?.user?.id;

  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadFromCloud = async () => {
      if (!userId) {
        if (active) {
          setDocuments([]);
          setIsLoadingDocs(false);
        }
        return;
      }
      setIsLoadingDocs(true);
      try {
        const { data } = await fetchDocuments();
        if (active && Array.isArray(data?.data?.documents)) {
          setDocuments(data.data.documents);
        }
      } catch (err: any) {
        console.error('Failed to load cloud documents:', err);
        toast.error(err?.response?.data?.error || 'Failed to load your documents.');
      } finally {
        if (active) setIsLoadingDocs(false);
      }
    };
    loadFromCloud();
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchQuery(q);
    if (searchParams.get('upload') === '1') {
      setTimeout(() => fileInputRef.current?.click(), 120);
    }
  }, [searchParams]);

  useEffect(() => {
    const onGlobalSearch = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setSearchQuery(detail || '');
    };
    const onOpenUpload = () => fileInputRef.current?.click();
    window.addEventListener('notepilot:search', onGlobalSearch);
    window.addEventListener('notepilot:open-upload', onOpenUpload);
    return () => {
      window.removeEventListener('notepilot:search', onGlobalSearch);
      window.removeEventListener('notepilot:open-upload', onOpenUpload);
    };
  }, []);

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

    if (file.size > 50 * 1024 * 1024) {
      toast.error('File exceeds the 50 MB limit.');
      return;
    }

    setIsUploading(true);
    try {
      const { text, pageCount } = await extractTextFromFile(file);
      const baseTitle = file.name.replace(/\.(pdf|txt|md)$/i, '').replace(/[-_]+/g, ' ');
      const title = baseTitle.charAt(0).toUpperCase() + baseTitle.slice(1);
      const { data } = await createDocument({
        title,
        fileName: file.name,
        fileType: lower.endsWith('.pdf') ? 'pdf' : 'txt',
        sizeBytes: file.size,
        pageCount,
        content: text,
        tag: lower.endsWith('.pdf') ? 'PDF' : 'Notes',
      });
      const savedDoc: StudyDocument = data.data.document;
      setDocuments((prev) => [savedDoc, ...prev]);
      window.dispatchEvent(new Event('notepilot:docs-updated'));
      toast.success(`"${savedDoc.title}" synced to your library!`);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Could not process that file. Please try again.');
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

  const handleDelete = async (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    setOpenMenuId(null);
    try {
      await deleteDocumentApi(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      window.dispatchEvent(new Event('notepilot:docs-updated'));
      toast.success(`Deleted "${title}"`);
    } catch (err: any) {
      console.error('Failed to delete document:', err);
      toast.error(err?.response?.data?.error || 'Could not delete document.');
    }
  };

  const openWorkspace = (
    docId: string,
    tab: 'summary' | 'flashcards' | 'quiz' | 'chat' = 'summary'
  ) => {
    navigate(`/workspace/${docId}?tab=${tab}`);
  };

  const totalPages = documents.reduce((sum, d) => sum + (d.pageCount || 1), 0);
  const latestDoc = documents[0];
  // JS getDay(): 0=Sun..6=Sat -> map to 0=Mon..6=Sun
  const todayIdx = (new Date().getDay() + 6) % 7;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 pb-10 pt-2 space-y-6 np-fade-in">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md"
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      {/* 1. Hero Drag-and-Drop Upload Zone (Two-column desktop, stacked mobile) */}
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
        className={`rounded-2xl border-[1.5px] border-dashed px-6 py-9 sm:px-10 sm:py-10 cursor-pointer transition-colors ${
          isDragging
            ? 'bg-[#E6EFEA] dark:bg-[#1B3A30]/40 border-[#1B4D3E]'
            : 'bg-[#F4F2E8] dark:bg-[#15201B] border-[#C7CFC8] dark:border-[#2C4037] hover:border-[#1B4D3E] dark:hover:border-[#4D9A80]'
        }`}
      >
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8 text-center sm:text-left">
          {/* Left: Soft Sage Circle Illustration */}
          <div className="w-20 h-20 rounded-full bg-[#E3ECE6] dark:bg-[#1E352C] flex items-center justify-center flex-shrink-0">
            {isUploading ? (
              <span className="w-8 h-8 border-[2.5px] border-[#1B4D3E]/25 border-t-[#1B4D3E] rounded-full animate-spin" />
            ) : (
              <svg className="w-9 h-9 text-[#1B4D3E] dark:text-[#86C7AE]" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-6m0 0-2.5 2.5M12 12l2.5 2.5" />
              </svg>
            )}
          </div>

          {/* Right: Copy + Primary Forest Green Button */}
          <div className="space-y-2.5">
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#14261E] dark:text-[#EDF2EE]">
              {isUploading ? 'Processing your document…' : 'Drag and drop your notes'}
            </h2>
            <p className="text-sm text-[#526058] dark:text-[#9EB0A6] leading-relaxed">
              Upload a PDF and NotePilot will create summaries, flashcards, and quizzes for you.
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                disabled={isUploading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg np-btn-primary text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                </svg>
                Browse PDF
              </button>
            </div>
            <p className="text-[11px] text-[#7D8882]">
              PDF up to 50 MB • TXT &amp; Markdown supported • Your files stay private
            </p>
          </div>
        </div>
      </div>

      {/* 2. 3-Column Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Documents */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] np-card flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#E6EFEA] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#86C7AE] flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#7D8882]">Documents</div>
            <div className="text-2xl font-bold text-[#14261E] dark:text-white leading-tight mt-0.5">
              {documents.length}
            </div>
            <div className="text-[11.5px] text-[#526058] dark:text-[#9EB0A6] truncate mt-1">
              {latestDoc
                ? `${documents.length} uploaded • ${totalPages} pages`
                : 'Ready to upload'}
            </div>
          </div>
        </div>

        {/* Flashcards */}
        <div
          onClick={() => latestDoc && openWorkspace(latestDoc.id, 'flashcards')}
          className={`p-5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] np-card flex flex-col justify-between gap-3 ${
            latestDoc ? 'cursor-pointer hover:border-[#D9822B]/50 transition-colors' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#FBF1DC] dark:bg-[#3A2D14] text-[#D9822B] dark:text-[#E89D3C] flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#7D8882]">Flashcards</div>
                <div className="text-2xl font-bold text-[#14261E] dark:text-white leading-tight mt-0.5">
                  {documents.length} {documents.length === 1 ? 'Deck' : 'Decks'}
                </div>
                <div className="text-[11.5px] text-[#526058] dark:text-[#9EB0A6] mt-0.5">
                  {documents.length > 0 ? 'Ready to review' : 'Upload a PDF to start'}
                </div>
              </div>
            </div>
            <span className="text-[#7D8882] text-sm">→</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#FBF1DC] dark:bg-[#3A2D14] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E89D3C]"
              style={{ width: documents.length > 0 ? '45%' : '0%' }}
            />
          </div>
        </div>

        {/* Study Streak */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] np-card flex flex-col justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#FDEFE3] dark:bg-[#3C2416] text-[#E87A3C] flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2c.5 4.5-3 6-3 10a3 3 0 1 0 6 0c0-1.5-.5-3-1-4 2 1.5 4 4 4 7a6 6 0 1 1-12 0c0-5 4.5-8 6-13z" />
              </svg>
            </div>
            <div>
              <div className="text-xs font-medium text-[#7D8882]">Study streak</div>
              <div className="text-2xl font-bold text-[#14261E] dark:text-white leading-tight mt-0.5">
                {documents.length > 0 ? '1 day' : '0 days'}
              </div>
              <div className="text-[11.5px] text-[#526058] dark:text-[#9EB0A6] mt-0.5">
                Keep it going!
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 pt-0.5">
            {DAYS.map((day, idx) => {
              const isToday = idx === todayIdx && documents.length > 0;
              return (
                <span
                  key={idx}
                  className={`w-6 h-6 rounded-full text-[10px] font-semibold inline-flex items-center justify-center ${
                    isToday
                      ? 'bg-[#E89D3C] text-white'
                      : 'bg-[#F5F2EA] dark:bg-[#1D2D26] text-[#7D8882]'
                  }`}
                >
                  {day}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Active Documents Section */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#14261E] dark:text-[#EDF2EE]">
            Active Documents
          </h2>
          {documents.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold text-[#1B4D3E] dark:text-[#86C7AE] hover:underline"
            >
              View all →
            </button>
          )}
        </div>

        {isLoadingDocs ? (
          <div className="space-y-2.5">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="p-4 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] animate-pulse flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-lg bg-[#F5F2EA] dark:bg-[#1D2D26]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-[#F5F2EA] dark:bg-[#1D2D26]" />
                  <div className="h-3 w-64 rounded bg-[#F5F2EA] dark:bg-[#1D2D26]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="rounded-xl border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#14201B] p-10 text-center np-card space-y-2">
            <p className="text-sm font-semibold text-[#14261E] dark:text-[#EDF2EE]">
              {searchQuery ? 'No matching documents' : 'No documents yet'}
            </p>
            <p className="text-xs text-[#526058] dark:text-[#9EB0A6]">
              {searchQuery
                ? 'Try a different search keyword.'
                : 'Upload your first PDF above to generate summaries, flashcards, and quizzes.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => openWorkspace(doc.id, 'summary')}
                className="relative p-4 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] hover:border-[#C5CFC9] dark:hover:border-[#39574B] np-card transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left: Terracotta PDF Badge + Title + Meta */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-lg bg-[#FBEAE6] dark:bg-[#4A201E] text-[#D9534F] dark:text-[#F89C99] flex flex-col items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span className="text-[8px] font-bold uppercase leading-none mt-0.5">
                      {doc.fileType === 'pdf' ? 'PDF' : 'TXT'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#14261E] dark:text-[#EDF2EE] truncate">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-[#7D8882] mt-0.5 truncate">
                      {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} • {doc.fileSize} • {formatRelativeTime(doc.updatedAt)}
                    </p>
                  </div>
                </div>

                {/* Right: Color-coded Pill Actions + Options Menu */}
                <div className="flex items-center flex-wrap gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openWorkspace(doc.id, 'summary');
                    }}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#A7D7C5] border border-[#CDE2D8] dark:border-[#2C5A4A] hover:brightness-95 transition-all"
                  >
                    Summary
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openWorkspace(doc.id, 'flashcards');
                    }}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-[#FBF1DC] dark:bg-[#3A2D14] text-[#A66314] dark:text-[#F4D08B] border border-[#F0DCBA] dark:border-[#5C4620] hover:brightness-95 transition-all"
                  >
                    Flashcards
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openWorkspace(doc.id, 'quiz');
                    }}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-[#F4F2EA] dark:bg-[#1D2D26] text-[#3F4A44] dark:text-[#C5D1CA] border border-[#E0DDD2] dark:border-[#2E423A] hover:brightness-95 transition-all"
                  >
                    Quiz
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openWorkspace(doc.id, 'chat');
                    }}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-[#EBF4F2] dark:bg-[#19332F] text-[#1B4D3E] dark:text-[#98CFC3] border border-[#CFE3DF] dark:border-[#29504A] hover:brightness-95 transition-all"
                  >
                    Chat with AI
                  </button>

                  {/* ⋮ Options Menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId((cur) => (cur === doc.id ? null : doc.id));
                      }}
                      aria-label="Document options"
                      className="w-7 h-7 rounded-lg text-[#7D8882] hover:bg-[#F5F2EA] dark:hover:bg-[#1D2D26] hover:text-[#14261E] flex items-center justify-center transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <circle cx="12" cy="5" r="1.7" />
                        <circle cx="12" cy="12" r="1.7" />
                        <circle cx="12" cy="19" r="1.7" />
                      </svg>
                    </button>

                    {openMenuId === doc.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-full mt-1 w-36 p-1 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] shadow-md z-40"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            openWorkspace(doc.id, 'summary');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#526058] dark:text-[#C5D1CA] hover:bg-[#F5F2EA] dark:hover:bg-[#1D2D26]"
                        >
                          Open Workspace
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, doc.id, doc.title)}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#D9534F] hover:bg-[#FBEAE6] dark:hover:bg-[#3A1B1A]"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Contextual Soft Sage Banner at Bottom (when a document exists) */}
      {latestDoc && (
        <div className="p-4 rounded-xl bg-[#EFF6F2] dark:bg-[#152822] border border-[#D5E6DD] dark:border-[#26473C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#DCECE4] dark:bg-[#1F3F34] text-[#1B4D3E] dark:text-[#86C7AE] flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#14261E] dark:text-[#EDF2EE]">
                AI Summary ready
              </div>
              <p className="text-xs text-[#526058] dark:text-[#9EB0A6] truncate">
                Key concepts, important definitions, and exam tips extracted from your PDF.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openWorkspace(latestDoc.id, 'summary')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg np-btn-primary text-white text-xs font-semibold whitespace-nowrap flex-shrink-0"
          >
            View Summary →
          </button>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;

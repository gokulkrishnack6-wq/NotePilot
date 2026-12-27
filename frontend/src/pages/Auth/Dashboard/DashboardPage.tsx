import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../../../context/AuthContext';
import {
  extractTextFromFile,
  formatRelativeTime,
  getWordCount,
  type StudyDocument,
} from '../../../utils/documentStore';
import { createDocument, deleteDocumentApi, fetchDocuments } from '../../../api';

type FilterTab = 'all' | 'pdfs' | 'notes' | 'summaries' | 'flashcards' | 'quizzes';
type SortOption = 'recent' | 'name' | 'largest';

const DashboardPage: React.FC = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userId = auth?.user?.id;
  const firstName = auth?.user?.profile?.firstName || auth?.user?.username || 'Student';

  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Paste Excerpt Modal state
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');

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

  // Listen for global topbar search and sidebar "+ Upload PDF" / Cmd+N events
  useEffect(() => {
    const onGlobalSearch = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setSearchQuery(detail || '');
    };
    const onOpenUpload = () => {
      fileInputRef.current?.click();
    };
    window.addEventListener('notepilot:search', onGlobalSearch);
    window.addEventListener('notepilot:open-upload', onOpenUpload);
    return () => {
      window.removeEventListener('notepilot:search', onGlobalSearch);
      window.removeEventListener('notepilot:open-upload', onOpenUpload);
    };
  }, []);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...documents];

    if (activeFilter === 'pdfs') list = list.filter((d) => d.fileType === 'pdf');
    else if (activeFilter === 'notes') list = list.filter((d) => d.fileType !== 'pdf');

    if (q) {
      list = list.filter(
        (doc) =>
          doc.title.toLowerCase().includes(q) ||
          doc.fileName.toLowerCase().includes(q) ||
          (doc.tag && doc.tag.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'name') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'largest') {
      list.sort((a, b) => (b.sizeBytes || b.content.length) - (a.sizeBytes || a.content.length));
    } else {
      list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    return list;
  }, [documents, searchQuery, activeFilter, sortBy]);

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

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteText.trim();
    if (!cleaned) {
      toast.error('Please paste some text first.');
      return;
    }
    const title = pasteTitle.trim() || `Study Note ${new Date().toLocaleDateString()}`;
    const bytes = new Blob([cleaned]).size;
    try {
      const { data } = await createDocument({
        title,
        fileName: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'note'}.txt`,
        fileType: 'note',
        sizeBytes: bytes,
        pageCount: Math.max(1, Math.ceil(cleaned.length / 2200)),
        content: cleaned,
        tag: 'Note',
      });
      const savedDoc: StudyDocument = data.data.document;
      setDocuments((prev) => [savedDoc, ...prev]);
      window.dispatchEvent(new Event('notepilot:docs-updated'));
      setPasteTitle('');
      setPasteText('');
      setShowPasteModal(false);
      toast.success(`"${savedDoc.title}" saved to your library!`);
    } catch (err: any) {
      console.error('Failed to save note:', err);
      toast.error(err?.response?.data?.error || 'Could not save note. Please try again.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDelete = async (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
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
    tab: 'summary' | 'flashcards' | 'quiz' | 'ask' = 'summary'
  ) => {
    navigate(`/workspace/${docId}?tab=${tab}`);
  };

  const latestDoc = documents[0];
  const pdfCount = documents.filter((d) => d.fileType === 'pdf').length;
  const noteCount = documents.filter((d) => d.fileType !== 'pdf').length;

  const filterTabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: `All Documents (${documents.length})` },
    { id: 'pdfs', label: `PDFs (${pdfCount})` },
    { id: 'notes', label: `Notes (${noteCount})` },
    { id: 'summaries', label: 'Summaries' },
    { id: 'flashcards', label: 'Flashcards' },
    { id: 'quizzes', label: 'Quizzes' },
  ];

  // Subtle dot-matrix graphic for Study Streak card (real active state when docs exist)
  const streakActiveDays = documents.length > 0 ? 1 : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8 np-fade-in">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md"
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      {/* Greeting Header */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#111827] dark:text-white">
          Welcome back, {firstName}
        </h1>
        <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
          Upload study materials to generate interactive summaries, flashcards, and quizzes.
        </p>
      </div>

      {/* 3-Column Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Documents */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] np-card flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">Documents</div>
            <div className="text-2xl font-bold tracking-tight text-[#111827] dark:text-white leading-tight">
              {documents.length}
            </div>
            <div className="text-[11px] text-[#9CA3AF] truncate mt-0.5">
              {latestDoc ? latestDoc.title : 'Ready to upload'}
            </div>
          </div>
        </div>

        {/* Flashcard Decks */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] np-card flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
              Flashcard Decks
            </div>
            <div className="text-2xl font-bold tracking-tight text-[#111827] dark:text-white leading-tight">
              {documents.length}
            </div>
            <div className="text-[11px] text-[#9CA3AF] truncate mt-0.5">
              {documents.length > 0 ? 'Ready to practice' : 'Upload notes to begin'}
            </div>
          </div>
        </div>

        {/* Study Streak */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] np-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2c.5 4.5-3 6-3 10a3 3 0 1 0 6 0c0-1.5-.5-3-1-4 2 1.5 4 4 4 7a6 6 0 1 1-12 0c0-5 4.5-8 6-13z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                Study Streak
              </div>
              <div className="text-2xl font-bold tracking-tight text-[#111827] dark:text-white leading-tight">
                {streakActiveDays} {streakActiveDays === 1 ? 'day' : 'days'}
              </div>
              <div className="text-[11px] text-[#9CA3AF] truncate mt-0.5">
                {streakActiveDays > 0 ? 'Active today' : 'Start studying today'}
              </div>
            </div>
          </div>

          {/* Subtle dot-matrix graphic */}
          <div className="hidden sm:grid grid-cols-5 gap-1 flex-shrink-0" aria-hidden="true">
            {Array.from({ length: 15 }).map((_, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-[2px] ${
                  i === 14 && streakActiveDays > 0
                    ? 'bg-[#4F46E5] dark:bg-[#818CF8]'
                    : 'bg-[#E5E7EB] dark:bg-[#1F2937]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Hero Upload Dropzone */}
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
        className={`relative rounded-2xl py-10 px-6 text-center cursor-pointer transition-all ${
          isDragging
            ? 'bg-[#EEF2FF] dark:bg-[#312E81]/30 border-[1.5px] border-dashed border-[#4F46E5]'
            : 'bg-[#F5F6FF] dark:bg-[#111827]/70 border-[1.5px] border-dashed border-[#C7D2FE] dark:border-[#3730A3] hover:border-[#6366F1] hover:bg-[#EEF2FF]/70 dark:hover:bg-[#1E1B4B]/40'
        }`}
      >
        {/* Minimal layered documents + sparkle line-art icon */}
        <div className="relative w-14 h-14 mx-auto mb-4 flex items-center justify-center">
          {isUploading ? (
            <span className="w-8 h-8 border-2 border-[#4F46E5]/30 border-t-[#4F46E5] rounded-full animate-spin" />
          ) : (
            <svg className="w-14 h-14 text-[#4F46E5] dark:text-[#818CF8]" viewBox="0 0 64 64" fill="none">
              <rect x="18" y="10" width="30" height="38" rx="6" className="fill-white dark:fill-[#1F2937] stroke-[#C7D2FE] dark:stroke-[#4338CA]" strokeWidth="1.5" />
              <rect x="12" y="16" width="30" height="38" rx="6" className="fill-white dark:fill-[#111827] stroke-[#6366F1] dark:stroke-[#818CF8]" strokeWidth="1.6" />
              <path d="M20 32h14M20 39h10M27 25v-4M27 21l-3 3M27 21l3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M51 12l1.2 3.2L55.5 16.5l-3.3 1.2L51 21l-1.2-3.3-3.3-1.2 3.3-1.3L51 12z" fill="currentColor" opacity="0.85" />
              <circle cx="9" cy="18" r="1.8" fill="currentColor" opacity="0.45" />
            </svg>
          )}
        </div>

        <h2 className="text-base font-semibold text-[#111827] dark:text-white">
          {isUploading
            ? 'Extracting text from your document…'
            : 'Drag & drop your study documents, or click to browse'}
        </h2>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1.5">
          Supports PDF, TXT, and Markdown • Max 50MB per file
        </p>

        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowPasteModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-xs font-medium text-[#374151] dark:text-[#E5E7EB] hover:border-[#6366F1] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] shadow-sm transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" />
            </svg>
            Paste text excerpt
          </button>
        </div>
      </div>

      {/* Active Documents Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-[#111827] dark:text-white">
            Active Documents
          </h2>
        </div>

        {/* Toolbar: Filter Pills + View Toggle + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-all ${
                    active
                      ? 'bg-[#EEF2FF] dark:bg-[#312E81]/50 text-[#4F46E5] dark:text-[#A5B4FC] border-[#C7D2FE] dark:border-[#4338CA]'
                      : 'bg-white dark:bg-[#111827] text-[#6B7280] dark:text-[#9CA3AF] border-[#E5E7EB] dark:border-[#1F2937] hover:text-[#111827] dark:hover:text-white hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Grid/List Toggle */}
            <div className="inline-flex p-0.5 rounded-lg border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#A5B4FC]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#A5B4FC]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
            </div>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort documents"
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-[#374151] dark:text-[#D1D5DB] focus:border-[#6366F1] focus:ring-0 cursor-pointer"
            >
              <option value="recent">Recently Added</option>
              <option value="name">Name (A–Z)</option>
              <option value="largest">Largest First</option>
            </select>
          </div>
        </div>

        {/* Empty State or Documents */}
        {isLoadingDocs ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] animate-pulse flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2937]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-[#F3F4F6] dark:bg-[#1F2937]" />
                  <div className="h-3 w-72 rounded bg-[#F3F4F6] dark:bg-[#1F2937]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-12 text-center np-card space-y-3">
            <div className="w-11 h-11 mx-auto rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <p className="text-sm font-semibold text-[#111827] dark:text-white">
              {searchQuery ? 'No matching documents' : 'No documents yet'}
            </p>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-md mx-auto">
              {searchQuery
                ? 'Try a different search keyword or clear your filter.'
                : 'No documents yet. Upload your first PDF or paste notes above to get started.'}
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-3">
            {filteredDocs.map((doc) => {
              const wordCount = getWordCount(doc.content);
              return (
                <div
                  key={doc.id}
                  onClick={() => openWorkspace(doc.id, 'summary')}
                  className="group p-5 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] hover:border-[#C7D2FE] dark:hover:border-[#4338CA] np-card hover:shadow-md transition-all cursor-pointer flex items-start gap-4"
                >
                  {/* Left: Lavender-bordered file icon */}
                  <div className="w-12 h-12 rounded-xl bg-[#F5F6FF] dark:bg-[#312E81]/40 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>

                  {/* Middle: Details + Quick Actions */}
                  <div className="flex-1 min-w-0 space-y-2.5">
                    {/* Row 1: Title + Badges */}
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-[#111827] dark:text-white group-hover:text-[#4F46E5] dark:group-hover:text-[#A5B4FC] transition-colors truncate">
                        {doc.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase bg-[#F3F4F6] dark:bg-[#1F2937] text-[#4B5563] dark:text-[#D1D5DB]">
                        {doc.fileType}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[#F9FAFB] dark:bg-[#1F2937] text-[#6B7280] dark:text-[#9CA3AF] border border-[#E5E7EB] dark:border-[#374151]">
                        {doc.fileSize}
                      </span>
                      <span className="text-[11px] text-[#9CA3AF]">
                        {formatRelativeTime(doc.updatedAt)}
                      </span>
                    </div>

                    {/* Row 2: Metadata + AI Ready badge */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      <span className="font-mono text-[11px] truncate max-w-[260px]">
                        {doc.fileName}
                      </span>
                      <span>•</span>
                      <span>{doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}</span>
                      <span>•</span>
                      <span>{wordCount.toLocaleString()} words</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#A5B4FC] border border-[#E0E7FF] dark:border-[#4338CA]/50">
                        ✨ AI Study Kit Ready
                      </span>
                    </div>

                    {/* Row 3: Quick Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWorkspace(doc.id, 'summary');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#C7D2FE] border border-[#E0E7FF] dark:border-[#4338CA] hover:bg-[#E0E7FF] dark:hover:bg-[#312E81] transition-colors"
                      >
                        ✨ Generate Summary
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWorkspace(doc.id, 'flashcards');
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-[#374151] dark:text-[#D1D5DB] hover:border-[#6366F1] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                      >
                        Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWorkspace(doc.id, 'quiz');
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-[#374151] dark:text-[#D1D5DB] hover:border-[#6366F1] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                      >
                        Take Quiz
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWorkspace(doc.id, 'ask');
                        }}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] text-[#374151] dark:text-[#D1D5DB] hover:border-[#6366F1] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                      >
                        Chat with PDF
                      </button>
                    </div>
                  </div>

                  {/* Right: Delete button */}
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, doc.id, doc.title)}
                    aria-label={`Delete ${doc.title}`}
                    title="Delete"
                    className="p-2 rounded-xl text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#7F1D1D]/30 transition-colors flex-shrink-0"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc) => {
              const wordCount = getWordCount(doc.content);
              return (
                <div
                  key={doc.id}
                  onClick={() => openWorkspace(doc.id, 'summary')}
                  className="group p-5 rounded-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] hover:border-[#C7D2FE] dark:hover:border-[#4338CA] np-card hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[#F5F6FF] dark:bg-[#312E81]/40 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, doc.id, doc.title)}
                        aria-label={`Delete ${doc.title}`}
                        className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#7F1D1D]/30 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3" />
                        </svg>
                      </button>
                    </div>
                    <h3 className="text-sm font-semibold text-[#111827] dark:text-white group-hover:text-[#4F46E5] dark:group-hover:text-[#A5B4FC] transition-colors line-clamp-2">
                      {doc.title}
                    </h3>
                    <p className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] mt-1 truncate">
                      {doc.fileName}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] mt-2">
                      {doc.pageCount}p • {wordCount.toLocaleString()} words • {doc.fileSize}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-[#F3F4F6] dark:border-[#1F2937]">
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
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F8F9FC] dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-[#374151] text-[#374151] dark:text-[#D1D5DB] hover:bg-[#EEF2FF] dark:hover:bg-[#312E81] hover:text-[#4F46E5] dark:hover:text-[#C7D2FE] transition-colors"
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Paste Text Excerpt Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]">
          <div className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-2xl p-6 shadow-2xl np-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold tracking-[-0.02em] text-[#111827] dark:text-white">
                Paste text excerpt
              </h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937]"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handlePasteSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB] mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g. Organic Chemistry Lecture 4"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-[#F8F9FC] dark:bg-[#0B0F19] text-sm text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#6366F1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB] mb-1.5">
                  Notes / Excerpt
                </label>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={7}
                  required
                  placeholder="Paste your lecture notes, article text, or chapter excerpt here..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#374151] bg-[#F8F9FC] dark:bg-[#0B0F19] text-sm text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#6366F1] resize-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPasteModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#374151] text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl np-btn-primary text-white text-xs font-semibold"
                >
                  Save to Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;

import React, { useContext, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import type { Message, Difficulty } from '../../../types';
import * as api from '../../../api';
import { type StudyDocument } from '../../../utils/documentStore';
import { AuthContext } from '../../../context/AuthContext';

import SummaryResponse from '../../../components/features/SummaryResponse';
import QuizResponse from '../../../components/features/QuizResponse';
import FlashcardsResponse from '../../../components/features/FlashcardsResponse';
import ErrorBoundary from '../../../components/common/ErrorBoundary';
import {
  citationMarkdownComponents,
  formatMarkdownCitations,
} from '../../../components/common/CitationText';

type WorkspaceTab = 'summary' | 'flashcards' | 'quiz' | 'ask' | 'image';

const STARTER_PROMPTS = [
  'Explain the key concepts simply',
  'What are the most likely exam questions?',
  'Give me a real-world analogy for this topic',
];

const FeatureWorkspace: React.FC = () => {
  const { featureId, docId } = useParams<{ featureId?: string; docId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id;

  const [allDocs, setAllDocs] = useState<StudyDocument[]>([]);

  const [activeDocId, setActiveDocId] = useState<string>('');
  const [sourceText, setSourceText] = useState<string>('');
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  const hasPlaceholderText = sourceText.includes('Text could not be automatically extracted in the browser');

  const handleEditOrPasteNotes = () => {
    if (hasPlaceholderText) {
      setSourceText('');
    }
    setTimeout(() => notesTextareaRef.current?.focus(), 0);
  };

  const handleSaveNotes = async () => {
    const cleaned = sourceText.trim();
    if (!activeDocId) {
      toast.success('Notes ready! Click Generate to use them.');
      return;
    }
    try {
      const { data } = await api.updateDocument(activeDocId, { content: cleaned });
      const savedDoc: StudyDocument = data.data.document;
      setAllDocs((prev) => prev.map((d) => (d.id === activeDocId ? savedDoc : d)));
      window.dispatchEvent(new Event('notepilot:docs-updated'));
      toast.success('Notes saved and synced!');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not save notes.');
    }
  };

  const deriveInitialTab = (): WorkspaceTab => {
    const qTab = searchParams.get('tab');
    if (qTab === 'chat' || qTab === 'ask') return 'ask';
    if (qTab === 'summary' || qTab === 'flashcards' || qTab === 'quiz' || qTab === 'image') {
      return qTab;
    }
    if (featureId === 'ask' || featureId === 'chat') return 'ask';
    if (featureId === 'summary' || featureId === 'flashcards' || featureId === 'quiz' || featureId === 'image') {
      return featureId;
    }
    return 'summary';
  };

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(deriveInitialTab);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [summaryType, setSummaryType] = useState<'paragraph' | 'keypoints' | 'bullets'>('keypoints');
  const [quizOptions, setQuizOptions] = useState<{
    numberOfQuestions: number;
    difficulty: Difficulty;
    questionType: 'multiple-choice' | 'true-false' | 'short-answer' | 'mixed';
  }>({
    numberOfQuestions: 5,
    difficulty: 'medium',
    questionType: 'multiple-choice',
  });
  const [flashcardType, setFlashcardType] = useState<'basic' | 'qa' | 'cloze'>('basic');

  useEffect(() => {
    let active = true;
    const loadSavedChats = async () => {
      if (!activeDocId || !userId) {
        if (active) setMessages([]);
        return;
      }
      try {
        const { data } = await api.fetchDocumentChats(activeDocId);
        if (active && Array.isArray(data?.data?.messages)) {
          setMessages(data.data.messages);
        }
      } catch (err) {
        console.warn('Could not load saved document chats:', err);
      }
    };
    loadSavedChats();
    return () => {
      active = false;
    };
  }, [activeDocId, userId]);

  const activeDoc = allDocs.find((d) => d.id === activeDocId);

  useEffect(() => {
    let active = true;
    const loadCloudDocs = async () => {
      if (!userId) {
        if (active) setAllDocs([]);
        return;
      }
      try {
        const { data } = await api.fetchDocuments();
        if (!active) return;
        const userDocs: StudyDocument[] = Array.isArray(data?.data?.documents)
          ? data.data.documents
          : [];
        setAllDocs(userDocs);
        const match = (docId && userDocs.find((d) => d.id === docId)) || userDocs[0];
        setActiveDocId(match?.id || '');
        setSourceText(match?.content || '');
      } catch (err) {
        console.error('Failed to load workspace documents:', err);
      }
    };
    loadCloudDocs();
    return () => {
      active = false;
    };
  }, [userId, docId]);

  useEffect(() => {
    if (featureId === 'ask' || featureId === 'chat') {
      setActiveTab('ask');
    } else if (featureId === 'summary' || featureId === 'flashcards' || featureId === 'quiz' || featureId === 'image') {
      setActiveTab(featureId);
    }
  }, [featureId]);

  const handleSelectDoc = (id: string) => {
    setActiveDocId(id);
    const found = allDocs.find((d) => d.id === id);
    if (found) setSourceText(found.content);
  };

  const handleTabChange = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const addAssistantMessage = (content: any, type: Message['type']) => {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, role: 'assistant', content, type },
    ]);
  };

  const runGeneration = async (
    tab: WorkspaceTab,
    sourceOrPrompt: string,
    instructions?: string
  ) => {
    const cleanSource = sourceOrPrompt.trim();
    const cleanInstructions = (instructions || '').trim();

    if (tab === 'summary' || tab === 'quiz' || tab === 'flashcards') {
      if (!cleanSource || hasPlaceholderText) {
        toast.error(
          'No extracted PDF text yet. Please upload a PDF or paste study notes in the left pane first.'
        );
        return;
      }
    } else if (!cleanSource) {
      toast.error('Please type a question or prompt first.');
      return;
    }

    const userBubbleText =
      tab === 'ask' || tab === 'image'
        ? cleanSource
        : cleanInstructions
        ? `${cleanInstructions} (from ${activeDoc?.title || 'source notes'})`
        : `Generate ${tab === 'summary' ? 'summary' : tab === 'flashcards' ? 'flashcards' : 'quiz'} from "${activeDoc?.title || 'source notes'}"`;

    setIsLoading(true);
    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-u`,
        role: 'user',
        content: userBubbleText,
        type: 'text',
      },
    ]);

    try {
      let response;
      switch (tab) {
        case 'ask': {
          const silentContext =
            sourceText.trim() && !hasPlaceholderText ? sourceText : undefined;
          response = await api.askQuestion(cleanSource, silentContext, activeDoc?.title, activeDocId || undefined);
          addAssistantMessage(response.data.data, 'text');
          break;
        }
        case 'summary':
          response = await api.generateSummary(cleanSource, summaryType, cleanInstructions, activeDocId || undefined);
          addAssistantMessage(response.data.data, 'summary');
          break;
        case 'quiz':
          response = await api.generateQuiz(
            cleanSource,
            quizOptions.numberOfQuestions,
            quizOptions.difficulty,
            quizOptions.questionType,
            cleanInstructions,
            activeDocId || undefined
          );
          addAssistantMessage(response.data.data, 'quiz');
          break;
        case 'flashcards':
          response = await api.generateFlashcards(cleanSource, flashcardType, cleanInstructions, activeDocId || undefined);
          addAssistantMessage(response.data.data, 'flashcards');
          break;
        case 'image':
          response = await api.generateImage(cleanSource);
          addAssistantMessage(response.data.data, 'image');
          break;
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || 'An error occurred. Please check your backend connection.';
      toast.error(errorMessage);
      addAssistantMessage(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const typed = input.trim();
    setInput('');

    // For Summary, Flashcards, and Quiz: ALWAYS send sourceText as the PDF content
    // and treat whatever the user typed strictly as optional instructions.
    if (activeTab === 'summary' || activeTab === 'quiz' || activeTab === 'flashcards') {
      await runGeneration(activeTab, sourceText, typed);
      return;
    }

    if (!typed) return;
    // Pass ONLY the user's typed message as the visible chat prompt; PDF context is sent silently in the background.
    await runGeneration(activeTab, typed);
  };

  const handleGenerateFromDoc = () => {
    if (!sourceText.trim()) {
      toast.error('Paste some notes or select a document on the left first.');
      return;
    }
    runGeneration(activeTab, sourceText);
  };

  const renderMessageContent = (message: Message) => {
    switch (message.type) {
      case 'text':
        return (
          <div className="prose prose-sm prose-slate dark:prose-invert max-w-none leading-relaxed">
            <ReactMarkdown components={citationMarkdownComponents}>
              {formatMarkdownCitations(message.content)}
            </ReactMarkdown>
          </div>
        );
      case 'summary':
        return <SummaryResponse data={message.content} title={activeDoc?.title || 'NotePilot Summary'} />;
      case 'quiz':
        return (
          <ErrorBoundary fallbackTitle="Could not display quiz">
            <QuizResponse
              data={message.content}
              onGenerateFlashcardsFromMistakes={async (mistakesContent) => {
                handleTabChange('flashcards');
                await runGeneration(
                  'flashcards',
                  mistakesContent,
                  'Create targeted active-recall flashcards specifically from these missed quiz questions.'
                );
              }}
            />
          </ErrorBoundary>
        );
      case 'flashcards':
        return (
          <FlashcardsResponse
            data={{
              flashcards: Array.isArray(message.content.flashcards)
                ? message.content.flashcards.map((f: any) =>
                    typeof f === 'string'
                      ? { front: f, back: '', difficulty: 'medium', tags: [] }
                      : f
                  )
                : [],
            }}
          />
        );
      case 'image':
        return (
          <div className="flex flex-col items-center gap-3">
            <img
              src={message.content.imageUrl}
              alt="Generated study visual"
              className="rounded-xl max-w-md w-full border border-[#E5E7EB] dark:border-[#2E3347] shadow-sm"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(message.content.imageUrl);
                toast.success('Image URL copied to clipboard!');
              }}
              className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors"
            >
              Copy Image URL
            </button>
          </div>
        );
      case 'error':
        return (
          <div className="p-3.5 rounded-xl bg-[#FEE2E2] dark:bg-[#7F1D1D]/30 border border-[#FECACA] dark:border-[#7F1D1D] text-sm text-[#DC2626] dark:text-[#FCA5A5]">
            {message.content}
          </div>
        );
      default:
        return null;
    }
  };

  const tabs: { id: WorkspaceTab; label: string }[] = [
    { id: 'summary', label: 'Summary' },
    { id: 'flashcards', label: 'Flashcards' },
    { id: 'quiz', label: 'Quiz' },
    { id: 'ask', label: 'AI Chat' },
    ...(activeTab === 'image' ? [{ id: 'image' as WorkspaceTab, label: 'Image' }] : []),
  ];

  const placeholders: Record<WorkspaceTab, string> = {
    summary: "Optional instructions (e.g., 'Focus on key formulas', 'Keep it brief')...",
    flashcards: "Optional instructions (e.g., 'Definitions only', 'Focus on page 2')...",
    quiz: "Optional instructions (e.g., 'Focus on page 1', 'Make it hard', '10 MCQs')...",
    ask: 'Ask anything about this PDF...',
    image: 'Describe a diagram or visual concept to generate…',
  };

  return (
    <div className="h-[calc(100vh-4rem)] bg-[#F8F9FC] dark:bg-[#0B0F19] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
      {/* Left Pane: PDF / Note Viewer */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col border-r border-[#E8EAF0] dark:border-[#1F2937] bg-white dark:bg-[#111827] min-h-0">
        <div className="h-14 px-4 border-b border-[#E5E7EB] dark:border-[#2E3347] flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </span>
            <select
              value={activeDocId}
              onChange={(e) => handleSelectDoc(e.target.value)}
              aria-label="Select study document"
              className="w-full text-xs font-semibold bg-transparent text-[#0F172A] dark:text-white border-none focus:ring-0 truncate cursor-pointer pr-6"
            >
              {allDocs.map((d) => (
                <option key={d.id} value={d.id} className="bg-white dark:bg-[#161822] text-[#0F172A] dark:text-white">
                  {d.title}
                </option>
              ))}
              {allDocs.length === 0 && <option value="">No documents uploaded</option>}
            </select>
          </div>
          {activeDoc && (
            <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8] flex-shrink-0">
              {activeDoc.pageCount}p
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 bg-[#FAFAFA] dark:bg-[#0F1117]">
          <div className="max-w-xl mx-auto bg-white dark:bg-[#161822] border border-[#E5E7EB] dark:border-[#2E3347] rounded-2xl p-5 shadow-sm flex flex-col h-full min-h-[380px]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-[#F1F5F9] dark:border-[#222536]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Source Notes / Extracted Text
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleEditOrPasteNotes}
                  className="px-2 py-1 rounded-md text-[11px] font-medium border border-[#E5E7EB] dark:border-[#374151] bg-[#F8F9FC] dark:bg-[#1F2937] text-[#374151] dark:text-[#D1D5DB] hover:border-[#6366F1] hover:text-[#4F46E5] transition-colors"
                >
                  Edit / Paste
                </button>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#EEF2FF] dark:bg-[#312E81]/60 text-[#4F46E5] dark:text-[#C7D2FE] hover:bg-[#E0E7FF] transition-colors"
                >
                  Save
                </button>
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  {sourceText.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
            </div>

            {hasPlaceholderText && (
              <div className="mb-3 p-3 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/40 border border-[#C7D2FE] dark:border-[#4338CA] flex items-center justify-between gap-3">
                <p className="text-xs text-[#312E81] dark:text-[#E0E7FF]">
                  No text was extracted from this PDF. Paste your study notes here to generate summaries, flashcards, and quizzes.
                </p>
                <button
                  type="button"
                  onClick={handleEditOrPasteNotes}
                  className="px-2.5 py-1 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[11px] font-semibold flex-shrink-0 transition-colors"
                >
                  Paste text
                </button>
              </div>
            )}

            <textarea
              ref={notesTextareaRef}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste your lecture notes or document excerpt here…"
              className="flex-1 w-full resize-none bg-transparent border-none focus:ring-0 text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1] placeholder-[#94A3B8] p-0"
            />
          </div>
        </div>
      </aside>

      {/* Right Pane: AI Study Assistant */}
      <section className="lg:col-span-7 xl:col-span-7 flex flex-col min-h-0 bg-[#F8F9FC] dark:bg-[#0B0F19]">
        {/* Tab Switcher Header */}
        <div className="h-14 px-4 sm:px-6 border-b border-[#E8EAF0] dark:border-[#1F2937] bg-white dark:bg-[#111827] flex items-center justify-between gap-3 flex-shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1B1E2B] gap-0.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#222536] text-[#4F46E5] dark:text-[#A5B4FC] shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab !== 'ask' && activeTab !== 'image' && (
            <button
              type="button"
              onClick={handleGenerateFromDoc}
              disabled={isLoading || !sourceText.trim()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Generate from doc
            </button>
          )}
        </div>

        {/* Thread / Output Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-4">
          {messages.length === 0 && (
            <div className="max-w-lg mx-auto my-8 text-center space-y-5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  {activeTab === 'summary' && 'Ready to summarize your notes'}
                  {activeTab === 'flashcards' && 'Ready to build active-recall flashcards'}
                  {activeTab === 'quiz' && 'Ready to generate an adaptive quiz'}
                  {activeTab === 'ask' && 'Ask NotePilot anything'}
                  {activeTab === 'image' && 'Create a study visual'}
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                  {activeTab === 'ask'
                    ? 'Pick a starter prompt below or type your own question.'
                    : 'Click the button below to generate from your active document, or paste custom text in the composer.'}
                </p>
              </div>

              {activeTab === 'ask' ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {STARTER_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => runGeneration('ask', chip)}
                      className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              ) : activeTab !== 'image' ? (
                <button
                  type="button"
                  onClick={handleGenerateFromDoc}
                  disabled={isLoading || !sourceText.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Generate {activeTab === 'summary' ? 'Summary' : activeTab === 'flashcards' ? 'Flashcards' : 'Quiz'} from Document
                </button>
              ) : null}
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} np-fade-in`}
            >
              {msg.role === 'user' ? (
                <div className="max-w-xl px-4 py-3 rounded-2xl rounded-tr-sm bg-[#4F46E5] text-white text-sm leading-relaxed shadow-sm">
                  {typeof msg.content === 'string'
                    ? msg.content.includes('Question:') &&
                      (msg.content.includes('Context from "') || msg.content.includes('--- Page '))
                      ? msg.content.split('Question:').pop()?.trim() || msg.content
                      : msg.content.replace(/---\s*Page\s*\d+\s*---[\s\S]*?(?=\n\n|$)/g, '').trim() || msg.content
                    : JSON.stringify(msg.content)}
                </div>
              ) : (
                <div className="w-full max-w-2xl p-5 rounded-2xl rounded-tl-sm bg-white dark:bg-[#161822] border border-[#E5E7EB] dark:border-[#2E3347] shadow-sm">
                  <ErrorBoundary fallbackTitle="Could not display this AI response">
                    {renderMessageContent(msg)}
                  </ErrorBoundary>
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start np-fade-in">
              <div className="w-full max-w-2xl p-5 rounded-2xl rounded-tl-sm bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] np-card space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81]/60 flex items-center justify-center">
                      <span className="w-3 h-3 rounded-full border-2 border-[#4F46E5]/30 border-t-[#4F46E5] animate-spin" />
                    </span>
                    <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC]">
                      Generating{' '}
                      {activeTab === 'summary'
                        ? 'summary'
                        : activeTab === 'flashcards'
                        ? 'flashcards'
                        : activeTab === 'quiz'
                        ? 'quiz'
                        : 'answer'}{' '}
                      with AI…
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#9CA3AF]">Fast Flash</span>
                </div>

                {/* Shimmer skeleton tailored to output type */}
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-3 w-3/4 rounded-full bg-[#F3F4F6] dark:bg-[#1F2937]" />
                  <div className="h-3 w-full rounded-full bg-[#F3F4F6] dark:bg-[#1F2937]" />
                  <div className="h-3 w-5/6 rounded-full bg-[#F3F4F6] dark:bg-[#1F2937]" />
                  {activeTab !== 'ask' && (
                    <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="h-12 rounded-xl bg-[#F5F6FF] dark:bg-[#1F2937]/70" />
                      <div className="h-12 rounded-xl bg-[#F5F6FF] dark:bg-[#1F2937]/70" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Composer */}
        <div className="border-t border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] px-4 sm:px-6 py-3.5 flex-shrink-0">
          {/* Feature-specific controls */}
          {(activeTab === 'summary' || activeTab === 'quiz' || activeTab === 'flashcards') && (
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              {activeTab === 'summary' && (
                <select
                  value={summaryType}
                  onChange={(e) => setSummaryType(e.target.value as 'paragraph' | 'keypoints' | 'bullets')}
                  disabled={isLoading}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] focus:border-[#4F46E5] focus:ring-0"
                >
                  <option value="keypoints">Key Points</option>
                  <option value="paragraph">Paragraph</option>
                  <option value="bullets">Bullet List</option>
                </select>
              )}

              {activeTab === 'quiz' && (
                <>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quizOptions.numberOfQuestions}
                    onChange={(e) =>
                      setQuizOptions((q) => ({ ...q, numberOfQuestions: Number(e.target.value) }))
                    }
                    disabled={isLoading}
                    title="Number of questions"
                    className="w-16 px-2 py-1 rounded-lg text-xs font-medium text-center border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] focus:border-[#4F46E5] focus:ring-0"
                  />
                  <select
                    value={quizOptions.difficulty}
                    onChange={(e) =>
                      setQuizOptions((q) => ({ ...q, difficulty: e.target.value as Difficulty }))
                    }
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] focus:border-[#4F46E5] focus:ring-0"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                  <select
                    value={quizOptions.questionType}
                    onChange={(e) =>
                      setQuizOptions((q) => ({
                        ...q,
                        questionType: e.target.value as
                          | 'multiple-choice'
                          | 'true-false'
                          | 'short-answer'
                          | 'mixed',
                      }))
                    }
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] focus:border-[#4F46E5] focus:ring-0"
                  >
                    <option value="multiple-choice">Multiple Choice</option>
                    <option value="true-false">True / False</option>
                    <option value="short-answer">Short Answer</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </>
              )}

              {activeTab === 'flashcards' && (
                <select
                  value={flashcardType}
                  onChange={(e) => setFlashcardType(e.target.value as 'basic' | 'qa' | 'cloze')}
                  disabled={isLoading}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] focus:border-[#4F46E5] focus:ring-0"
                >
                  <option value="basic">Basic Cards</option>
                  <option value="qa">Q&amp;A Format</option>
                  <option value="cloze">Cloze Deletion</option>
                </select>
              )}
            </div>
          )}

          <form onSubmit={handleSendMessage} className="flex items-end gap-2.5">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
              placeholder={placeholders[activeTab]}
              rows={1}
              disabled={isLoading}
              className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#0F1117] text-sm text-[#0F172A] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] max-h-32"
            />
            <button
              type="submit"
              disabled={
                isLoading ||
                (activeTab === 'ask' || activeTab === 'image'
                  ? !input.trim()
                  : !sourceText.trim())
              }
              className="px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 flex-shrink-0"
            >
              <span>
                {activeTab === 'ask' || activeTab === 'image' || input.trim() ? 'Send' : 'Generate'}
              </span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

export default FeatureWorkspace;

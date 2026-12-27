import React from 'react';
import { Link, useParams } from 'react-router-dom';

const TOOL_META: Record<string, { title: string; subtitle: string; ctaLabel: string; ctaTo: string }> = {
  notebook: {
    title: 'Notebook & Excerpts',
    subtitle: 'Paste lecture excerpts, highlight key definitions, and turn them into instant study kits.',
    ctaLabel: 'Open Library',
    ctaTo: '/dashboard',
  },
  schedule: {
    title: 'Revision Schedule',
    subtitle: 'Spaced-repetition study plans tailored to your uploaded PDFs and upcoming exams.',
    ctaLabel: 'Practice Flashcards',
    ctaTo: '/feature/flashcards',
  },
  analytics: {
    title: 'Study Analytics',
    subtitle: 'Track quiz accuracy, flashcard mastery, and time spent across your subjects.',
    ctaLabel: 'Take a Quiz',
    ctaTo: '/feature/quiz',
  },
};

const StudyToolPlaceholder: React.FC = () => {
  const { toolId } = useParams<{ toolId: string }>();
  const meta = (toolId && TOOL_META[toolId]) || TOOL_META.notebook;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12">
      <div className="bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-2xl p-10 text-center np-card np-fade-in">
        <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#EEF2FF] dark:bg-[#312E81]/50 border border-[#E0E7FF] dark:border-[#4338CA]/50 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF2FF] dark:bg-[#312E81]/50 text-[#4F46E5] dark:text-[#A5B4FC] mb-3">
          Coming Soon
        </span>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#111827] dark:text-white">
          {meta.title}
        </h1>
        <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-2 max-w-md mx-auto">
          {meta.subtitle}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            to={meta.ctaTo}
            className="np-btn-primary text-white px-5 py-2.5 rounded-xl text-sm font-semibold no-underline transition-all"
          >
            {meta.ctaLabel}
          </Link>
          <Link
            to="/dashboard"
            className="px-5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-sm font-medium text-[#374151] dark:text-[#D1D5DB] hover:bg-[#F8F9FC] dark:hover:bg-[#1F2937] no-underline transition-colors"
          >
            Back to Library
          </Link>
        </div>
      </div>
    </div>
  );
};

export default StudyToolPlaceholder;

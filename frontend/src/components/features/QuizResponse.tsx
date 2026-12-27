import React, { useMemo, useState } from 'react';
import type { QuizData } from '../../types';

interface NormalizedQuestion {
  question: string;
  options: string[];
  answer: string;
  explanation?: string;
}

const normalizeOptions = (raw: any): string[] => {
  if (Array.isArray(raw)) {
    return raw.map((opt) => (typeof opt === 'string' ? opt : String(opt ?? ''))).filter(Boolean);
  }
  if (raw && typeof raw === 'object') {
    return Object.values(raw)
      .map((opt) => (typeof opt === 'string' ? opt : String(opt ?? '')))
      .filter(Boolean);
  }
  return [];
};

const normalizeQuestions = (data: any): NormalizedQuestion[] => {
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.quiz)
    ? data.quiz
    : Array.isArray(data?.questions)
    ? data.questions
    : Array.isArray(data?.items)
    ? data.items
    : [];

  return rawList
    .filter((q: any) => q && typeof q === 'object')
    .map((q: any) => ({
      question: String(q?.question ?? q?.prompt ?? 'Untitled question'),
      options: normalizeOptions(q?.options),
      answer: String(q?.answer ?? q?.correctAnswer ?? q?.correct_answer ?? ''),
      explanation: q?.explanation ? String(q.explanation) : undefined,
    }));
};

const QuizResponse: React.FC<{ data: QuizData | any }> = ({ data }) => {
  const questions = useMemo(() => normalizeQuestions(data), [data]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);

  if (!Array.isArray(questions) || questions.length === 0) {
    return (
      <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
        No quiz questions were generated. Try again with more detailed notes.
      </p>
    );
  }

  const normalize = (s: unknown) => String(s ?? '').trim().toLowerCase();
  const isCorrectOption = (opt: string, answer: string) => {
    const o = normalize(opt);
    const a = normalize(answer);
    if (!o || !a) return false;
    return o === a || o.startsWith(`${a})`) || o.startsWith(`${a}.`) || a.includes(o);
  };

  const score = questions.reduce((acc, q, idx) => {
    const picked = selectedAnswers[idx];
    if (picked && isCorrectOption(picked, q.answer)) return acc + 1;
    return acc;
  }, 0);

  const safeIndex = Math.min(Math.max(currentIndex, 0), questions.length - 1);
  const q = questions[safeIndex];
  const picked = selectedAnswers[safeIndex];
  const isRevealed = !!revealed[safeIndex];

  const handleSelectOption = (option: string) => {
    if (isRevealed) return;
    setSelectedAnswers((prev) => ({ ...prev, [safeIndex]: option }));
    setRevealed((prev) => ({ ...prev, [safeIndex]: true }));
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedAnswers({});
    setRevealed({});
    setShowSummary(false);
  };

  if (showSummary) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="space-y-4 text-center py-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center text-xl font-bold">
          {pct}%
        </div>
        <div>
          <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">Quiz Complete</h3>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            You answered <strong className="text-[#0F172A] dark:text-white">{score}</strong> of{' '}
            <strong className="text-[#0F172A] dark:text-white">{questions.length}</strong> correctly.
          </p>
        </div>
        <div className="flex justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors"
          >
            Retake Quiz
          </button>
          <button
            type="button"
            onClick={() => setShowSummary(false)}
            className="px-4 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#2E3347] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1B1E2B] transition-colors"
          >
            Review Questions
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Score */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#2E3347]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Question {safeIndex + 1} of {questions.length}
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#F1F5F9] dark:bg-[#222536] text-[#0F172A] dark:text-[#F1F5F9]">
          Score: {score}/{questions.length}
        </span>
      </div>

      {/* Question Text */}
      <p className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white leading-relaxed">
        {q?.question}
      </p>

      {/* Options */}
      {Array.isArray(q?.options) && q.options.length > 0 ? (
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const selected = picked === opt;
            const correct = isCorrectOption(opt, q.answer);
            let cls =
              'border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#4F46E5] dark:hover:border-[#818CF8]';

            if (isRevealed) {
              if (correct) {
                cls =
                  'border-[#15803D] dark:border-[#4ADE80] bg-[#DCFCE7]/70 dark:bg-[#14532D]/50 text-[#14532D] dark:text-[#BBF7D0]';
              } else if (selected && !correct) {
                cls =
                  'border-[#DC2626] dark:border-[#F87171] bg-[#FEE2E2]/70 dark:bg-[#7F1D1D]/40 text-[#7F1D1D] dark:text-[#FECACA]';
              } else {
                cls =
                  'border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA]/60 dark:bg-[#1B1E2B]/60 text-[#64748B] dark:text-[#94A3B8] opacity-75';
              }
            }

            return (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectOption(opt)}
                disabled={isRevealed}
                className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all flex items-center gap-3 ${cls}`}
              >
                <span className="w-6 h-6 rounded-md border border-current/25 flex items-center justify-center text-xs font-mono flex-shrink-0">
                  {String.fromCharCode(65 + i)}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed((prev) => ({ ...prev, [safeIndex]: !prev[safeIndex] }))}
          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#C7D2FE]"
        >
          {isRevealed ? 'Hide Answer' : 'Reveal Answer'}
        </button>
      )}

      {/* Answer Explanation */}
      {isRevealed && (
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B1E2B] border border-[#E5E7EB] dark:border-[#2E3347] text-sm">
          <p className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
            Correct Answer: {q.answer || 'See explanation below'}
          </p>
          {q.explanation && (
            <p className="text-[#475569] dark:text-[#CBD5E1] mt-1 text-xs leading-relaxed">
              {q.explanation}
            </p>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={safeIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Previous
        </button>

        {safeIndex === questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setShowSummary(true)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#4F46E5] hover:bg-[#4338CA] text-white transition-colors"
          >
            View Score
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#4F46E5] hover:bg-[#4338CA] text-white transition-colors"
          >
            Next Question
          </button>
        )}
      </div>
    </div>
  );
};

export default QuizResponse;

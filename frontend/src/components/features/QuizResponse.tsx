import React, { useEffect, useMemo, useState } from 'react';
import type { QuizData } from '../../types';
import { CitationText, PageCitationBadge } from '../common/CitationText';

interface NormalizedQuestion {
  question: string;
  options: string[];
  answer: string;
  explanation?: string;
  sourcePage?: string;
}

interface QuizResponseProps {
  data: QuizData | any;
  onGenerateFlashcardsFromMistakes?: (mistakesContent: string) => Promise<void> | void;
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
      sourcePage: q?.sourcePage ? String(q.sourcePage).trim() : undefined,
    }));
};

const normalize = (s: unknown) => String(s ?? '').trim().toLowerCase();

const isCorrectOption = (opt: string, answer: string) => {
  const o = normalize(opt);
  const a = normalize(answer);
  if (!o || !a) return false;
  return o === a || o.startsWith(`${a})`) || o.startsWith(`${a}.`) || a.includes(o);
};

const QuizResponse: React.FC<QuizResponseProps> = ({
  data,
  onGenerateFlashcardsFromMistakes,
}) => {
  const initialQuestions = useMemo(() => normalizeQuestions(data), [data]);
  const [activeQuestions, setActiveQuestions] = useState<NormalizedQuestion[]>(initialQuestions);
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);
  const [cardsError, setCardsError] = useState('');

  useEffect(() => {
    setActiveQuestions(initialQuestions);
    setIsRetryMode(false);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setRevealed({});
    setShowSummary(false);
    setCardsError('');
  }, [initialQuestions]);

  if (!Array.isArray(activeQuestions) || activeQuestions.length === 0) {
    return (
      <p className="text-sm text-[#7D8882] dark:text-[#7D8882]">
        No quiz questions were generated. Try again with more detailed notes.
      </p>
    );
  }

  const missedQuestions = activeQuestions.filter((q, idx) => {
    const picked = selectedAnswers[idx];
    return !picked || !isCorrectOption(picked, q.answer);
  });

  const score = activeQuestions.length - missedQuestions.length;

  const safeIndex = Math.min(Math.max(currentIndex, 0), activeQuestions.length - 1);
  const q = activeQuestions[safeIndex];
  const picked = selectedAnswers[safeIndex];
  const isRevealed = !!revealed[safeIndex];

  const handleSelectOption = (option: string) => {
    if (isRevealed) return;
    setSelectedAnswers((prev) => ({ ...prev, [safeIndex]: option }));
    setRevealed((prev) => ({ ...prev, [safeIndex]: true }));
  };

  const handleRestartFull = () => {
    setActiveQuestions(initialQuestions);
    setIsRetryMode(false);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setRevealed({});
    setShowSummary(false);
    setCardsError('');
  };

  const handleRetryMissed = () => {
    if (missedQuestions.length === 0) return;
    setActiveQuestions(missedQuestions);
    setIsRetryMode(true);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setRevealed({});
    setShowSummary(false);
    setCardsError('');
  };

  const handleMakeFlashcardsFromMistakes = async () => {
    if (!onGenerateFlashcardsFromMistakes || missedQuestions.length === 0) return;
    setCardsError('');
    setIsGeneratingCards(true);

    const mistakesText = missedQuestions
      .map((item, idx) => {
        const lines = [
          `Mistake ${idx + 1}: ${item.question}`,
          `Correct Answer: ${item.answer || 'N/A'}`,
        ];
        if (item.explanation) {
          lines.push(`Explanation: ${item.explanation}`);
        }
        return lines.join('\n');
      })
      .join('\n\n');

    try {
      await onGenerateFlashcardsFromMistakes(mistakesText);
    } catch (err: any) {
      setCardsError(
        err?.response?.data?.error ||
          err?.message ||
          'AI is busy right now — please wait a few seconds and try again.'
      );
    } finally {
      setIsGeneratingCards(false);
    }
  };

  if (showSummary) {
    const pct = Math.round((score / activeQuestions.length) * 100);
    const isPerfect = missedQuestions.length === 0;

    return (
      <div className="space-y-5 text-center py-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#A7D7C5] flex items-center justify-center text-xl font-bold">
          {pct}%
        </div>

        <div className="space-y-2">
          <div className="flex justify-center">
            {isPerfect ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#DCFCE7] dark:bg-[#14532D]/60 text-[#15803D] dark:text-[#BBF7D0]">
                Perfect Score!
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] dark:bg-[#78350F]/50 text-[#B45309] dark:text-[#FDE68A]">
                {missedQuestions.length} missed — Weak Areas
              </span>
            )}
          </div>
          <h3 className="text-lg font-bold text-[#14261E] dark:text-white">
            {score} / {activeQuestions.length} Correct
          </h3>
          <p className="text-xs text-[#7D8882] dark:text-[#7D8882]">
            {isPerfect
              ? 'You nailed every single question in this set.'
              : 'Drill your weak areas right away with targeted retries or flashcards.'}
          </p>
        </div>

        {/* Closed-loop Weak Areas Actions */}
        {!isPerfect && (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleRetryMissed}
              className="w-full sm:w-auto px-4 py-2 rounded-xl np-btn-primary text-white text-xs font-semibold transition-all"
            >
              Retry Missed Questions ({missedQuestions.length})
            </button>

            {onGenerateFlashcardsFromMistakes && (
              <button
                type="button"
                disabled={isGeneratingCards}
                onClick={handleMakeFlashcardsFromMistakes}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#CDE2D8] dark:border-[#143A2F] bg-[#E8F3EE] dark:bg-[#1B3A30]/50 text-[#1B4D3E] dark:text-[#CDE2D8] hover:bg-[#DCECE4] dark:hover:bg-[#1B3A30] text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {isGeneratingCards ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-[#1B4D3E]/30 border-t-[#1B4D3E] rounded-full animate-spin" />
                    Generating…
                  </>
                ) : (
                  'Generate Flashcards from Mistakes'
                )}
              </button>
            )}
          </div>
        )}

        {cardsError && (
          <div className="max-w-md mx-auto p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#7F1D1D]/30 border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#DC2626] dark:text-[#FCA5A5]">
            {cardsError}
          </div>
        )}

        <div className="flex justify-center gap-2 pt-2 border-t border-[#F0ECE2] dark:border-[#243830]">
          <button
            type="button"
            onClick={handleRestartFull}
            className="px-3.5 py-1.5 rounded-lg border border-[#E6E1D6] dark:border-[#243830] text-xs font-medium text-[#3F4A44] dark:text-[#C7CFC8] hover:bg-[#F7F5EE] dark:hover:bg-[#182620] transition-colors"
          >
            {isRetryMode ? 'Retake Full Quiz' : 'Retake Quiz'}
          </button>
          <button
            type="button"
            onClick={() => setShowSummary(false)}
            className="px-3.5 py-1.5 rounded-lg border border-[#E6E1D6] dark:border-[#243830] text-xs font-medium text-[#3F4A44] dark:text-[#C7CFC8] hover:bg-[#F7F5EE] dark:hover:bg-[#182620] transition-colors"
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
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E1D6] dark:border-[#243830]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#A7D7C5]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#14261E] dark:text-white">
            {isRetryMode ? 'Weak Areas · ' : ''}Question {safeIndex + 1} of {activeQuestions.length}
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#F0ECE2] dark:bg-[#1D2D26] text-[#14261E] dark:text-[#F0ECE2]">
          Score: {score}/{activeQuestions.length}
        </span>
      </div>

      {/* Question Text */}
      <p className="text-sm sm:text-base font-semibold text-[#14261E] dark:text-white leading-relaxed">
        {q?.question}
      </p>

      {/* Options */}
      {Array.isArray(q?.options) && q.options.length > 0 ? (
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const selected = picked === opt;
            const correct = isCorrectOption(opt, q.answer);
            let cls =
              'border-[#E6E1D6] dark:border-[#243830] bg-[#FAF8F3] dark:bg-[#182620] text-[#14261E] dark:text-[#F0ECE2] hover:border-[#1B4D3E] dark:hover:border-[#86C7AE]';

            if (isRevealed) {
              if (correct) {
                cls =
                  'border-[#15803D] dark:border-[#4ADE80] bg-[#DCFCE7]/70 dark:bg-[#14532D]/50 text-[#14532D] dark:text-[#BBF7D0]';
              } else if (selected && !correct) {
                cls =
                  'border-[#DC2626] dark:border-[#F87171] bg-[#FEE2E2]/70 dark:bg-[#7F1D1D]/40 text-[#7F1D1D] dark:text-[#FECACA]';
              } else {
                cls =
                  'border-[#E6E1D6] dark:border-[#243830] bg-[#FAF8F3]/60 dark:bg-[#182620]/60 text-[#7D8882] dark:text-[#7D8882] opacity-75';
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
          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#CDE2D8]"
        >
          {isRevealed ? 'Hide Answer' : 'Reveal Answer'}
        </button>
      )}

      {/* Answer Explanation */}
      {isRevealed && (
        <div className="p-3.5 rounded-xl bg-[#F7F5EE] dark:bg-[#182620] border border-[#E6E1D6] dark:border-[#243830] text-sm space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
              Correct Answer: {q.answer || 'See explanation below'}
            </p>
            {q.sourcePage && <PageCitationBadge label={q.sourcePage} />}
          </div>
          {q.explanation && (
            <p className="text-[#526058] dark:text-[#C7CFC8] text-xs leading-relaxed">
              <CitationText text={q.explanation} />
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E6E1D6] dark:border-[#243830] text-[#3F4A44] dark:text-[#C7CFC8] hover:border-[#1B4D3E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Previous
        </button>

        {safeIndex === activeQuestions.length - 1 ? (
          <button
            type="button"
            onClick={() => setShowSummary(true)}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#1B4D3E] hover:bg-[#143A2F] text-white transition-colors"
          >
            View Score
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(activeQuestions.length - 1, i + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#1B4D3E] hover:bg-[#143A2F] text-white transition-colors"
          >
            Next Question
          </button>
        )}
      </div>
    </div>
  );
};

export default QuizResponse;

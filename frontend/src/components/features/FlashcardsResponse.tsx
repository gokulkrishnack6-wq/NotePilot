import React, { useState } from 'react';

interface Flashcard {
  front: string;
  back: string;
  difficulty?: string;
  tags?: string[];
}

interface Props {
  data: { flashcards: Flashcard[] };
}

const FlashcardsResponse: React.FC<Props> = ({ data }) => {
  const cards = Array.isArray(data.flashcards) ? data.flashcards : [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  if (cards.length === 0) {
    return (
      <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
        No flashcards were generated. Try providing a bit more study content.
      </p>
    );
  }

  const card = cards[currentIndex] || cards[0];

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev === 0 ? cards.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev === cards.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">Flashcards</h3>
        </div>
        <span className="text-xs font-mono font-medium text-[#64748B] dark:text-[#94A3B8]">
          Card {currentIndex + 1} / {cards.length}
        </span>
      </div>

      {/* Flip Card */}
      <div
        className="np-perspective cursor-pointer select-none"
        onClick={() => setIsFlipped((prev) => !prev)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsFlipped((prev) => !prev);
          }
        }}
      >
        <div
          className={`relative min-h-[200px] np-preserve-3d ${isFlipped ? 'np-rotate-y-180' : ''}`}
        >
          {/* Front */}
          <div className="absolute inset-0 np-backface-hidden rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8]">
                Question / Front
              </span>
              {card.difficulty && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#C7D2FE]">
                  {card.difficulty}
                </span>
              )}
            </div>
            <p className="text-base font-medium text-[#0F172A] dark:text-white text-center my-4 leading-relaxed">
              {card.front}
            </p>
            <span className="text-[11px] text-center text-[#64748B] dark:text-[#94A3B8]">
              Click card to flip for answer
            </span>
          </div>

          {/* Back */}
          <div className="absolute inset-0 np-backface-hidden np-rotate-y-180 rounded-2xl border border-[#C7D2FE] dark:border-[#4F46E5] bg-[#EEF2FF]/60 dark:bg-[#312E81]/40 p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
                Answer / Back
              </span>
              {card.tags && card.tags.length > 0 && (
                <span className="text-[10px] text-[#475569] dark:text-[#CBD5E1] truncate max-w-[160px]">
                  {card.tags.join(', ')}
                </span>
              )}
            </div>
            <p className="text-sm sm:text-base font-medium text-[#0F172A] dark:text-white text-center my-4 leading-relaxed">
              {card.back || 'No back content provided for this card.'}
            </p>
            <span className="text-[11px] text-center text-[#64748B] dark:text-[#94A3B8]">
              Click card to flip back
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handlePrev}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] hover:text-[#4F46E5] transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Prev
        </button>

        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#4F46E5] hover:bg-[#4338CA] text-white transition-colors"
        >
          {isFlipped ? 'Show Front' : 'Flip Card'}
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] hover:text-[#4F46E5] transition-colors"
        >
          Next
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Progress dots */}
      <div className="flex justify-center gap-1.5 pt-1">
        {cards.map((_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Go to card ${idx + 1}`}
            onClick={() => {
              setIsFlipped(false);
              setCurrentIndex(idx);
            }}
            className={`h-1.5 rounded-full transition-all ${
              idx === currentIndex
                ? 'w-5 bg-[#4F46E5] dark:bg-[#818CF8]'
                : 'w-1.5 bg-[#CBD5E1] dark:bg-[#475569]'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default FlashcardsResponse;

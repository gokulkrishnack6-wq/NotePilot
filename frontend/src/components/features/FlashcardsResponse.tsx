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
      <p className="text-sm text-[#7D8882] dark:text-[#7D8882]">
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
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#A7D7C5]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#14261E] dark:text-white">Flashcards</h3>
        </div>
        <span className="text-xs font-mono font-medium text-[#7D8882] dark:text-[#7D8882]">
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
          <div className="absolute inset-0 np-backface-hidden rounded-2xl border border-[#E6E1D6] dark:border-[#243830] bg-[#FAF8F3] dark:bg-[#182620] p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4D3E] dark:text-[#86C7AE]">
                Question / Front
              </span>
              {card.difficulty && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#E8F3EE] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#CDE2D8]">
                  {card.difficulty}
                </span>
              )}
            </div>
            <p className="text-base font-medium text-[#14261E] dark:text-white text-center my-4 leading-relaxed">
              {card.front}
            </p>
            <span className="text-[11px] text-center text-[#7D8882] dark:text-[#7D8882]">
              Click card to flip for answer
            </span>
          </div>

          {/* Back */}
          <div className="absolute inset-0 np-backface-hidden np-rotate-y-180 rounded-2xl border border-[#CDE2D8] dark:border-[#1B4D3E] bg-[#E8F3EE]/60 dark:bg-[#1B3A30]/40 p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
                Answer / Back
              </span>
              {card.tags && card.tags.length > 0 && (
                <span className="text-[10px] text-[#526058] dark:text-[#C7CFC8] truncate max-w-[160px]">
                  {card.tags.join(', ')}
                </span>
              )}
            </div>
            <p className="text-sm sm:text-base font-medium text-[#14261E] dark:text-white text-center my-4 leading-relaxed">
              {card.back || 'No back content provided for this card.'}
            </p>
            <span className="text-[11px] text-center text-[#7D8882] dark:text-[#7D8882]">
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#182620] text-[#3F4A44] dark:text-[#C7CFC8] hover:border-[#1B4D3E] hover:text-[#1B4D3E] transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Prev
        </button>

        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1B4D3E] hover:bg-[#143A2F] text-white transition-colors"
        >
          {isFlipped ? 'Show Front' : 'Flip Card'}
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#182620] text-[#3F4A44] dark:text-[#C7CFC8] hover:border-[#1B4D3E] hover:text-[#1B4D3E] transition-colors"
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
                ? 'w-5 bg-[#1B4D3E] dark:bg-[#86C7AE]'
                : 'w-1.5 bg-[#C7CFC8] dark:bg-[#526058]'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default FlashcardsResponse;

import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  showSubtitle?: boolean;
}

const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  showSubtitle = false,
}) => {
  const boxSize =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-10 h-10 rounded-xl' : 'w-9 h-9 rounded-lg';
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';
  const textSize = size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-[17px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${boxSize} bg-[#1B4D3E] dark:bg-[#2A6F5A] text-white inline-flex items-center justify-center flex-shrink-0`}
      >
        {/* Crisp notebook / pen icon */}
        <svg
          className={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </span>
      {showText && (
        <span className="flex flex-col leading-tight">
          <span
            className={`${textSize} font-bold tracking-[-0.02em] text-[#14261E] dark:text-[#EDF2EE]`}
          >
            NotePilot
          </span>
          {showSubtitle && (
            <span className="text-[11px] font-medium text-[#7D8882] dark:text-[#96A69D]">
              AI Study Assistant
            </span>
          )}
        </span>
      )}
    </span>
  );
};

export default BrandLogo;

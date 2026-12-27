import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  showVersion?: boolean;
}

const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  showVersion = false,
}) => {
  const boxSize =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-10 h-10 rounded-xl' : 'w-8 h-8 rounded-xl';
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const textSize = size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-[17px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${boxSize} np-btn-primary text-white inline-flex items-center justify-center flex-shrink-0`}
      >
        {/* Paper-plane / pilot icon */}
        <svg
          className={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22l-4-9-9-4 20-7z" />
        </svg>
      </span>
      {showText && (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`${textSize} font-bold tracking-[-0.025em] text-[#111827] dark:text-[#F3F4F6]`}
          >
            NotePilot
          </span>
          {showVersion && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F4F6] dark:bg-[#1F2937] text-[#6B7280] dark:text-[#9CA3AF] border border-[#E5E7EB] dark:border-[#374151]">
              v1.4
            </span>
          )}
        </span>
      )}
    </span>
  );
};

export default BrandLogo;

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
  const imgSize =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-[17px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/logo.png"
        alt="NotePilot"
        className={`${imgSize} object-contain flex-shrink-0`}
      />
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

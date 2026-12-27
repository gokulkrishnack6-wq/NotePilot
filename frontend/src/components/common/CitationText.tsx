import React from 'react';

const CITATION_REGEX = /(\[Pages?\s+[\d,\s–-]+\])/gi;

/**
 * Renders inline [Page X] tags as soft sage forest-green pill badges.
 */
export const renderCitationNodes = (text: string): React.ReactNode[] => {
  if (!text) return [];
  const parts = text.split(CITATION_REGEX);
  return parts.map((part, idx) => {
    if (CITATION_REGEX.test(part)) {
      CITATION_REGEX.lastIndex = 0;
      return (
        <span
          key={idx}
          className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-medium bg-[#E8F3EE] text-[#1B4D3E] border border-[#CDE2D8] dark:bg-[#1B3A30] dark:text-[#A7D7C5] dark:border-[#2C5A4A] align-baseline whitespace-nowrap"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export const formatMarkdownCitations = (markdown: string): string => {
  if (!markdown) return '';
  return markdown.replace(
    /\[((?:Page|Pages)\s+[\d,\s–-]+)\](?!\()/gi,
    '[$1](#np-cite)'
  );
};

export const PageCitationBadge: React.FC<{ label: string }> = ({ label }) => (
  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E8F3EE] text-[#1B4D3E] border border-[#CDE2D8] dark:bg-[#1B3A30] dark:text-[#A7D7C5] dark:border-[#2C5A4A] whitespace-nowrap">
    {label}
  </span>
);

export const CitationText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => <span className={className}>{renderCitationNodes(text)}</span>;

export const citationMarkdownComponents = {
  a: ({ href, children, ...props }: any) => {
    if (href === '#np-cite') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-medium bg-[#E8F3EE] text-[#1B4D3E] border border-[#CDE2D8] dark:bg-[#1B3A30] dark:text-[#A7D7C5] dark:border-[#2C5A4A] align-baseline whitespace-nowrap no-underline">
          {children}
        </span>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="text-[#1B4D3E] dark:text-[#86C7AE] underline"
        {...props}
      >
        {children}
      </a>
    );
  },
};

export default CitationText;

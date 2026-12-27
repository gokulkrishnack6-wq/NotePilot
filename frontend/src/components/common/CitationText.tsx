import React from 'react';

const CITATION_REGEX = /(\[Pages?\s+[\d,\s–-]+\])/gi;

/**
 * Renders inline [Page X] tags as crisp Indigo pill badges.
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
          className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 align-baseline whitespace-nowrap"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

/**
 * Pre-processes Markdown so [Page X] tags become styled inline citation links
 * that ReactMarkdown can render via custom `a` component overrides.
 */
export const formatMarkdownCitations = (markdown: string): string => {
  if (!markdown) return '';
  return markdown.replace(
    /\[((?:Page|Pages)\s+[\d,\s–-]+)\](?!\()/gi,
    '[$1](#np-cite)'
  );
};

export const PageCitationBadge: React.FC<{ label: string }> = ({ label }) => (
  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 whitespace-nowrap">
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
        <span className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 align-baseline whitespace-nowrap no-underline">
          {children}
        </span>
      );
    }
    return (
      <a href={href} target="_blank" rel="noreferrer" {...props}>
        {children}
      </a>
    );
  },
};

export default CitationText;

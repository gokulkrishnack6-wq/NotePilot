import React from 'react';
import ReactMarkdown from 'react-markdown';
import type { SummaryData } from '../../types';
import toast from 'react-hot-toast';
import {
  citationMarkdownComponents,
  formatMarkdownCitations,
} from '../common/CitationText';

interface Props {
  data: SummaryData;
  title?: string;
}

const SummaryResponse: React.FC<Props> = ({ data, title = 'NotePilot Summary' }) => {
  const safeSummary =
    typeof data?.summary === 'string'
      ? data.summary
      : data?.summary
      ? JSON.stringify(data.summary)
      : '';

  const safeKeyPoints = Array.isArray(data?.keyPoints)
    ? data.keyPoints
        .map((p: any) => (typeof p === 'string' ? p.trim() : p?.text || JSON.stringify(p)))
        .filter(Boolean)
    : [];

  const safeTerms = Array.isArray(data?.importantTerms)
    ? data.importantTerms.filter((t) => t && t.term)
    : [];

  const buildPlainText = () => {
    const sections = [title, '='.repeat(title.length), '', 'Overview', safeSummary];
    if (safeKeyPoints.length > 0) {
      sections.push('', 'Key Points', ...safeKeyPoints.map((p) => `- ${p}`));
    }
    if (safeTerms.length > 0) {
      sections.push(
        '',
        'Important Terms',
        ...safeTerms.map((t) => (t.definition ? `- **${t.term}**: ${t.definition}` : `- ${t.term}`))
      );
    }
    return sections.join('\n');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(buildPlainText());
    toast.success('Summary copied to clipboard!');
  };

  const handleExport = () => {
    const blob = new Blob([buildPlainText()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'summary'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Summary exported as Markdown!');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E1D6] dark:border-[#243830]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E8F3EE] dark:bg-[#1B3A30]/60 text-[#1B4D3E] dark:text-[#A7D7C5]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#14201B] dark:text-white">Summary</h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E6E1D6] dark:border-[#374151] bg-[#FAF8F3] dark:bg-[#243830] text-[#374151] dark:text-[#D1D5DB] hover:border-[#1B4D3E] hover:text-[#1B4D3E] dark:hover:text-[#A7D7C5] transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            Copy
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E6E1D6] dark:border-[#374151] bg-[#FAF8F3] dark:bg-[#243830] text-[#374151] dark:text-[#D1D5DB] hover:border-[#1B4D3E] hover:text-[#1B4D3E] dark:hover:text-[#A7D7C5] transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            Export .md
          </button>
        </div>
      </div>

      {/* Overview */}
      <div>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
          Overview
        </h4>
        <div className="prose prose-sm prose-slate dark:prose-invert max-w-none text-sm leading-relaxed text-[#374151] dark:text-[#D1D5DB]">
          <ReactMarkdown components={citationMarkdownComponents}>
            {formatMarkdownCitations(safeSummary)}
          </ReactMarkdown>
        </div>
      </div>

      {/* Key Points */}
      {safeKeyPoints.length > 0 && (
        <div className="pt-4 border-t border-[#F3F4F6] dark:border-[#243830]">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2.5">
            Key Points & Concepts
          </h4>
          <ul className="space-y-2">
            {safeKeyPoints.map((point, index) => (
              <li key={index} className="flex items-start gap-2.5 text-sm text-[#14201B] dark:text-[#F3F4F6]">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#1B4D3E] dark:bg-[#86C7AE] flex-shrink-0" />
                <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                  <ReactMarkdown components={citationMarkdownComponents}>
                    {formatMarkdownCitations(point)}
                  </ReactMarkdown>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Important Terms */}
      {safeTerms.length > 0 && (
        <div className="pt-4 border-t border-[#F3F4F6] dark:border-[#243830]">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2.5">
            Important Terms & Definitions
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {safeTerms.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0F1714] border border-[#E6E1D6] dark:border-[#243830] text-sm"
              >
                <span className="font-semibold text-[#1B4D3E] dark:text-[#A7D7C5]">{item.term}</span>
                {item.definition && (
                  <span className="text-[#4B5563] dark:text-[#D1D5DB]"> — {item.definition}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SummaryResponse;

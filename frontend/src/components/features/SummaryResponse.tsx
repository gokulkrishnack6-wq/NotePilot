import React from 'react';
import type { SummaryData } from '../../types';
import toast from 'react-hot-toast';

interface Props {
  data: SummaryData;
  title?: string;
}

const SummaryResponse: React.FC<Props> = ({ data, title = 'NotePilot Summary' }) => {
  const buildPlainText = () => {
    const keyPts =
      Array.isArray(data.keyPoints) && data.keyPoints.length > 0
        ? `\n\nKey Points:\n${data.keyPoints.map((p) => `- ${p}`).join('\n')}`
        : '';
    return `${title}\n${'='.repeat(title.length)}\n\n${data.summary}${keyPts}`;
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#2E3347]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#A5B4FC]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
            </svg>
          </span>
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">Summary</h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] hover:border-[#4F46E5] hover:text-[#4F46E5] dark:hover:text-[#A5B4FC] transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            Export .md
          </button>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1] whitespace-pre-line">
        {data.summary}
      </p>

      {Array.isArray(data.keyPoints) && data.keyPoints.length > 0 && (
        <div className="pt-3 border-t border-[#F1F5F9] dark:border-[#222536]">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-2.5">
            Key Takeaways
          </h4>
          <ul className="space-y-2">
            {data.keyPoints.map((point, index) => (
              <li key={index} className="flex items-start gap-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8] flex-shrink-0" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SummaryResponse;

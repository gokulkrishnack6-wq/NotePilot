import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BrandLogo from '../components/common/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { AuthContext } from '../context/AuthContext';

const LandingPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const auth = useContext(AuthContext);
  const navigate = useNavigate();

  const handleUploadCta = () => {
    if (auth?.isAuthenticated) {
      navigate('/dashboard?upload=1');
    } else {
      navigate('/register');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1117] text-[#0F172A] dark:text-[#F1F5F9] transition-colors">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#0F1117]/85 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#2E3347]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="no-underline">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
            <a href="#features" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
              How it works
            </a>
            <a href="#workspace-preview" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
              Workspace
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center transition-colors"
            >
              {theme === 'light' ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                </svg>
              )}
            </button>

            {auth?.isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm transition-colors no-underline"
              >
                Open Library
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors no-underline"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm transition-colors no-underline"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-[#4F46E5]/[0.06] dark:bg-[#818CF8]/[0.08] blur-3xl" />
        </div>

        <div className="relative max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF2FF] dark:bg-[#312E81]/60 border border-[#C7D2FE] dark:border-[#4338CA] text-[#4F46E5] dark:text-[#C7D2FE] text-xs font-semibold mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8]" />
            Powered by Gemini AI — built for faster studying
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#0F172A] dark:text-white leading-[1.1] mb-6">
            Turn PDFs & notes into{' '}
            <span className="text-[#4F46E5] dark:text-[#818CF8]">
              summaries, flashcards & quizzes
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-[#64748B] dark:text-[#94A3B8] max-w-2xl mx-auto leading-relaxed mb-10">
            Your AI co-pilot for turning PDFs and notes into summaries, flashcards, and quizzes. Study inside one distraction-free split workspace.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={handleUploadCta}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              Upload your first PDF
            </button>
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-[#161822] hover:bg-[#F8FAFC] dark:hover:bg-[#1B1E2B] text-[#0F172A] dark:text-[#F1F5F9] border border-[#E5E7EB] dark:border-[#2E3347] text-sm font-semibold transition-all no-underline"
            >
              Get Started Free
              <svg className="w-4 h-4 text-[#64748B]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
          </div>
          <p className="mt-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
            Free account • No credit card required • Instant study workspace
          </p>
        </div>

        {/* Split Workspace Product Preview */}
        <div id="workspace-preview" className="relative max-w-6xl mx-auto px-6 pb-24">
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.12)] overflow-hidden">
            {/* Window Top Bar */}
            <div className="h-11 px-4 border-b border-[#E5E7EB] dark:border-[#2E3347] bg-[#F8FAFC] dark:bg-[#1B1E2B] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span className="ml-3 text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
                  bio101-cellular-respiration.pdf
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium">
                <span className="px-2.5 py-1 rounded-md bg-[#EEF2FF] dark:bg-[#312E81] text-[#4F46E5] dark:text-[#C7D2FE]">
                  Summary
                </span>
                <span className="px-2.5 py-1 rounded-md text-[#64748B] dark:text-[#94A3B8]">Flashcards</span>
                <span className="px-2.5 py-1 rounded-md text-[#64748B] dark:text-[#94A3B8]">Quiz</span>
                <span className="px-2.5 py-1 rounded-md text-[#64748B] dark:text-[#94A3B8]">AI Chat</span>
              </div>
            </div>

            {/* Split Content Mock */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB] dark:divide-[#2E3347]">
              {/* Left Document Pane */}
              <div className="lg:col-span-6 p-8 bg-[#FAFAFA] dark:bg-[#0F1117] text-left">
                <div className="max-w-md mx-auto bg-white dark:bg-[#161822] border border-[#E5E7EB] dark:border-[#2E3347] rounded-xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8]">
                      Page 1 of 14
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B]">BIO-101</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
                    Cellular Respiration & ATP Synthesis
                  </h3>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                    Cellular respiration converts biochemical energy from nutrients into{' '}
                    <mark className="bg-[#EEF2FF] dark:bg-[#312E81] text-[#312E81] dark:text-[#E0E7FF] px-1 rounded">
                      adenosine triphosphate (ATP)
                    </mark>{' '}
                    across three main stages: glycolysis, the citric acid cycle, and oxidative phosphorylation.
                  </p>
                  <div className="space-y-2 pt-2">
                    <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800" />
                    <div className="h-2.5 w-5/6 rounded bg-slate-100 dark:bg-slate-800" />
                    <div className="h-2.5 w-4/6 rounded bg-slate-100 dark:bg-slate-800" />
                  </div>
                </div>
              </div>

              {/* Right AI Study Pane */}
              <div className="lg:col-span-6 p-8 text-left space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
                    Executive Summary
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#DCFCE7] dark:bg-[#14532D] text-[#15803D] dark:text-[#BBF7D0]">
                    Ready
                  </span>
                </div>
                <div className="space-y-3 text-sm text-[#475569] dark:text-[#94A3B8]">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#4F46E5] flex-shrink-0" />
                    <p>
                      <strong className="text-[#0F172A] dark:text-white">Glycolysis</strong> occurs in the cytoplasm without oxygen, netting 2 ATP and 2 NADH.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#4F46E5] flex-shrink-0" />
                    <p>
                      <strong className="text-[#0F172A] dark:text-white">Citric Acid Cycle</strong> oxidizes Acetyl-CoA in the mitochondrial matrix.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#4F46E5] flex-shrink-0" />
                    <p>
                      <strong className="text-[#0F172A] dark:text-white">Oxidative Phosphorylation</strong> generates ~28–32 ATP via the electron transport chain.
                    </p>
                  </div>
                </div>
                <div className="pt-2 grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B1E2B] border border-[#E5E7EB] dark:border-[#2E3347]">
                    <div className="text-lg font-bold text-[#0F172A] dark:text-white">12</div>
                    <div className="text-[11px] text-[#64748B]">Flashcards</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B1E2B] border border-[#E5E7EB] dark:border-[#2E3347]">
                    <div className="text-lg font-bold text-[#0F172A] dark:text-white">5</div>
                    <div className="text-[11px] text-[#64748B]">Quiz Qs</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B1E2B] border border-[#E5E7EB] dark:border-[#2E3347]">
                    <div className="text-lg font-bold text-[#4F46E5] dark:text-[#818CF8]">AI</div>
                    <div className="text-[11px] text-[#64748B]">Chat Ready</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 border-t border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-14">
            <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white mb-3">
              Everything you need to master a subject
            </h2>
            <p className="text-[#64748B] dark:text-[#94A3B8]">
              Upload your lecture slides or paste rough notes. NotePilot structures them into active-recall study material in seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Smart Summaries',
                desc: 'Distill dense chapters into concise paragraphs, key takeaways, or bulleted study outlines.',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
                ),
              },
              {
                title: 'Interactive Flashcards',
                desc: 'Generate Basic, Q&A, or Cloze cards and flip through them right beside your document.',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
                ),
              },
              {
                title: 'Adaptive Quizzes',
                desc: 'Test retention with multiple-choice, true/false, or short-answer questions and instant scoring.',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
                ),
              },
              {
                title: 'Contextual AI Chat',
                desc: 'Ask follow-up questions with starter prompts and get clear Markdown-formatted explanations.',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-5l-5 5v-5z" />
                ),
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-6 rounded-2xl border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] hover:border-[#C7D2FE] dark:hover:border-[#4F46E5] transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#312E81]/70 text-[#4F46E5] dark:text-[#A5B4FC] flex items-center justify-center mb-4">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    {item.icon}
                  </svg>
                </div>
                <h3 className="text-base font-semibold text-[#0F172A] dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 border-t border-[#E5E7EB] dark:border-[#2E3347]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-xl mx-auto mb-14">
            <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white mb-3">
              From PDF to mastery in three steps
            </h2>
            <p className="text-[#64748B] dark:text-[#94A3B8]">
              Designed to keep you focused — zero clutter, instant results.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Upload a PDF or note',
                desc: 'Drag and drop lecture PDFs or text notes directly into your NotePilot library.',
              },
              {
                step: '02',
                title: 'Open the split workspace',
                desc: 'Read your source material on the left while generating summaries, cards, or quizzes on the right.',
              },
              {
                step: '03',
                title: 'Drill with active recall',
                desc: 'Flip flashcards, answer timed quiz questions, and chat with Gemini AI on tricky topics.',
              },
            ].map((s) => (
              <div key={s.step} className="p-6 rounded-2xl bg-white dark:bg-[#161822] border border-[#E5E7EB] dark:border-[#2E3347]">
                <span className="inline-block font-mono text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] mb-3">
                  STEP {s.step}
                </span>
                <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white mb-2">{s.title}</h3>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 border-t border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#161822]">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo size="sm" />
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Your AI co-pilot for turning PDFs and notes into summaries, flashcards, and quizzes.
          </p>
          <div className="flex items-center gap-4 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            <Link to="/login" className="hover:text-[#0F172A] dark:hover:text-white no-underline">
              Log in
            </Link>
            <Link to="/register" className="hover:text-[#0F172A] dark:hover:text-white no-underline">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;

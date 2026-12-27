import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../common/BrandLogo';
import {
  formatFileSize,
  getTotalStorageBytes,
  type StudyDocument,
} from '../../utils/documentStore';
import { fetchDocuments } from '../../api';

const ONE_GB = 1024 * 1024 * 1024;

const AppLayout: React.FC = () => {
  const auth = useContext(AuthContext);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [globalSearch, setGlobalSearch] = useState(searchParams.get('q') || '');

  const userId = auth?.user?.id;
  const [docs, setDocs] = useState<StudyDocument[]>([]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (!userId) {
        if (active) setDocs([]);
        return;
      }
      try {
        const { data } = await fetchDocuments();
        if (active && Array.isArray(data?.data?.documents)) {
          setDocs(data.data.documents);
        }
      } catch (err) {
        console.warn('Could not sync documents for sidebar:', err);
      }
    };
    refresh();
    window.addEventListener('notepilot:docs-updated', refresh);
    return () => {
      active = false;
      window.removeEventListener('notepilot:docs-updated', refresh);
    };
  }, [userId]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  // Global keyboard shortcuts: Cmd/Ctrl+K (focus search), Cmd/Ctrl+N (upload PDF)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        triggerUpload();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname]);

  const triggerUpload = () => {
    if (location.pathname === '/dashboard') {
      window.dispatchEvent(new Event('notepilot:open-upload'));
    } else {
      navigate('/dashboard?upload=1');
    }
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (location.pathname !== '/dashboard') {
      navigate(q ? `/dashboard?q=${encodeURIComponent(q)}` : '/dashboard');
    } else {
      const next = new URLSearchParams(searchParams);
      if (q) next.set('q', q);
      else next.delete('q');
      navigate(`/dashboard${next.toString() ? `?${next.toString()}` : ''}`, { replace: true });
    }
  };

  const handleGlobalSearchChange = (value: string) => {
    setGlobalSearch(value);
    if (location.pathname === '/dashboard') {
      window.dispatchEvent(new CustomEvent('notepilot:search', { detail: value }));
    }
  };

  const handleLogout = () => {
    auth?.logout();
    toast.success('Signed out cleanly');
    navigate('/login');
  };

  // User info
  const firstName = auth?.user?.profile?.firstName || auth?.user?.username || 'Student';
  const lastName = auth?.user?.profile?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim();
  const email = auth?.user?.email || '';
  const initials = firstName.charAt(0).toUpperCase();

  // Real storage calculation
  const usedBytes = getTotalStorageBytes(docs);
  const usedPercent = Math.min(Math.max((usedBytes / ONE_GB) * 100, usedBytes > 0 ? 2 : 0), 100);
  const docCount = docs.length;

  // Dynamic breadcrumb
  const getBreadcrumb = (): { section: string; page: string } => {
    if (location.pathname === '/dashboard') {
      const filter = searchParams.get('filter');
      if (filter) {
        const labels: Record<string, string> = {
          pdfs: 'PDF Documents',
          notes: 'Notes & Excerpts',
          summaries: 'Summaries',
          flashcards: 'Flashcard Decks',
          quizzes: 'Quizzes & Tests',
        };
        return { section: 'Library', page: labels[filter] || 'All Documents' };
      }
      return { section: 'Library', page: 'All Documents' };
    }
    if (location.pathname.startsWith('/workspace/')) {
      const docId = location.pathname.split('/workspace/')[1]?.split('?')[0];
      const doc = docId ? docs.find((d) => d.id === docId) : undefined;
      return { section: 'Workspace', page: doc?.title || 'Study Session' };
    }
    if (location.pathname.startsWith('/feature/')) {
      const id = location.pathname.split('/feature/')[1];
      const labels: Record<string, string> = {
        ask: 'Chat with AI',
        summary: 'Summaries',
        flashcards: 'Flashcard Decks',
        quiz: 'Quizzes & Tests',
        image: 'Visual Diagrams',
      };
      return { section: 'Workspace', page: labels[id] || 'Study Tool' };
    }
    if (location.pathname.startsWith('/tools/')) {
      const id = location.pathname.split('/tools/')[1];
      const labels: Record<string, string> = {
        notebook: 'Notebook & Excerpts',
        schedule: 'Revision Schedule',
        analytics: 'Analytics',
      };
      return { section: 'Study Tools', page: labels[id] || 'Overview' };
    }
    return { section: 'Library', page: 'All Documents' };
  };

  const breadcrumb = getBreadcrumb();

  const workspaceLinks = [
    {
      label: 'Library',
      to: '/dashboard',
      active: location.pathname === '/dashboard' && !searchParams.get('filter'),
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM14 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V6zM4 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2zM14 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2z"
        />
      ),
    },
    {
      label: 'Flashcard Decks',
      to: '/feature/flashcards',
      active: location.pathname === '/feature/flashcards',
      badge: docCount > 0 ? String(docCount) : undefined,
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10"
        />
      ),
    },
    {
      label: 'Quizzes & Tests',
      to: '/feature/quiz',
      active: location.pathname === '/feature/quiz',
      badge: docCount > 0 ? String(docCount) : undefined,
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4"
        />
      ),
    },
    {
      label: 'Summaries',
      to: '/feature/summary',
      active: location.pathname === '/feature/summary',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"
        />
      ),
    },
    {
      label: 'Chat with AI',
      to: '/feature/ask',
      active: location.pathname === '/feature/ask',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-5l-5 5v-5z"
        />
      ),
    },
  ];

  const toolLinks = [
    {
      label: 'Notebook & Excerpts',
      to: '/tools/notebook',
      active: location.pathname === '/tools/notebook',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
        />
      ),
    },
    {
      label: 'Revision Schedule',
      to: '/tools/schedule',
      active: location.pathname === '/tools/schedule',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z"
        />
      ),
    },
    {
      label: 'Analytics',
      to: '/tools/analytics',
      active: location.pathname === '/tools/analytics',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"
        />
      ),
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between flex-shrink-0">
        <Link to="/dashboard" className="no-underline">
          <BrandLogo size="md" showVersion />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937]"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Primary Upload CTA */}
      <div className="px-4 pb-5">
        <button
          type="button"
          onClick={triggerUpload}
          className="w-full np-btn-primary text-white rounded-xl px-3.5 py-2.5 text-sm font-semibold flex items-center justify-between transition-all"
        >
          <span className="inline-flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.3} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
            </svg>
            Upload PDF
          </span>
          <kbd className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-white/20 text-white/95">
            ⌘N
          </kbd>
        </button>
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 overflow-y-auto px-3 space-y-6">
        {/* WORKSPACE */}
        <div>
          <div className="px-2.5 mb-2 text-[11px] font-semibold tracking-wider uppercase text-[#9CA3AF] dark:text-[#6B7280]">
            Workspace
          </div>
          <nav className="space-y-0.5">
            {workspaceLinks.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-xl text-[13.5px] transition-all no-underline ${
                  item.active
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81]/40 text-[#4F46E5] dark:text-[#A5B4FC] font-semibold border border-[#E0E7FF] dark:border-[#4338CA]/50'
                    : 'text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:text-[#111827] dark:hover:text-white font-medium border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <svg
                    className={`w-4 h-4 flex-shrink-0 ${
                      item.active
                        ? 'text-[#4F46E5] dark:text-[#A5B4FC]'
                        : 'text-[#9CA3AF] group-hover:text-[#6B7280] dark:group-hover:text-[#D1D5DB]'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    viewBox="0 0 24 24"
                  >
                    {item.icon}
                  </svg>
                  <span className="truncate">{item.label}</span>
                </span>

                {item.active ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8] shadow-[0_0_8px_rgba(79,70,229,0.75)] flex-shrink-0" />
                ) : item.badge ? (
                  <span className="px-1.5 min-w-[20px] h-5 rounded-full bg-[#F3F4F6] dark:bg-[#1F2937] text-[#6B7280] dark:text-[#9CA3AF] text-[11px] font-medium inline-flex items-center justify-center flex-shrink-0">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        </div>

        {/* STUDY TOOLS */}
        <div>
          <div className="px-2.5 mb-2 text-[11px] font-semibold tracking-wider uppercase text-[#9CA3AF] dark:text-[#6B7280]">
            Study Tools
          </div>
          <nav className="space-y-0.5">
            {toolLinks.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-xl text-[13.5px] transition-all no-underline ${
                  item.active
                    ? 'bg-[#EEF2FF] dark:bg-[#312E81]/40 text-[#4F46E5] dark:text-[#A5B4FC] font-semibold border border-[#E0E7FF] dark:border-[#4338CA]/50'
                    : 'text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:text-[#111827] dark:hover:text-white font-medium border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <svg
                    className={`w-4 h-4 flex-shrink-0 ${
                      item.active
                        ? 'text-[#4F46E5] dark:text-[#A5B4FC]'
                        : 'text-[#9CA3AF] group-hover:text-[#6B7280] dark:group-hover:text-[#D1D5DB]'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    viewBox="0 0 24 24"
                  >
                    {item.icon}
                  </svg>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#818CF8] shadow-[0_0_8px_rgba(79,70,229,0.75)] flex-shrink-0" />
                )}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="p-3 space-y-2.5 flex-shrink-0 border-t border-[#E8EAF0] dark:border-[#1F2937]">
        {/* Storage Usage Widget */}
        <div className="p-3 rounded-xl bg-white dark:bg-[#111827] border border-[#E8EAF0] dark:border-[#1F2937]">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">Storage</span>
            <span className="font-mono text-[#6B7280] dark:text-[#9CA3AF]">
              {formatFileSize(usedBytes)} / 1 GB
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#EEF2FF] dark:bg-[#1F2937] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4F46E5] dark:bg-[#818CF8] transition-all duration-300"
              style={{ width: `${usedPercent}%` }}
            />
          </div>
          <p className="text-[10.5px] text-[#9CA3AF] mt-1.5">
            {formatFileSize(usedBytes)} of 1 GB used
          </p>
        </div>

        {/* User Profile Card */}
        <div className="relative">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111827] border border-[#E8EAF0] dark:border-[#1F2937]">
            <div className="w-8 h-8 rounded-full np-btn-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                {fullName}
              </div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                {email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
              aria-label="Account settings"
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="3" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>

          {showProfileMenu && (
            <div className="absolute bottom-full left-0 right-0 mb-2 p-1.5 rounded-xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] shadow-lg z-50 np-fade-in">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  toggleTheme();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors"
              >
                {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#7F1D1D]/30 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v1" />
                </svg>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FC] dark:bg-[#0B0F19] text-[#111827] dark:text-[#F3F4F6] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-[#FCFCFE] dark:bg-[#0E1320] border-r border-[#E8EAF0] dark:border-[#1F2937] z-40">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-[#FCFCFE] dark:bg-[#0E1320] border-r border-[#E8EAF0] dark:border-[#1F2937] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 min-h-screen">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-[#E8EAF0] dark:border-[#1F2937] px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Mobile menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-xl border border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-center text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#6B7280] dark:text-[#9CA3AF] font-medium hidden sm:inline">
                {breadcrumb.section}
              </span>
              <span className="text-[#D1D5DB] dark:text-[#374151] hidden sm:inline">/</span>
              <span className="font-semibold text-[#111827] dark:text-white truncate">
                {breadcrumb.page}
              </span>
            </div>
          </div>

          {/* Center: Pill Global Search */}
          <form onSubmit={handleGlobalSearchSubmit} className="hidden md:flex flex-1 max-w-md mx-auto">
            <div className="relative w-full">
              <svg
                className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => handleGlobalSearchChange(e.target.value)}
                placeholder="Search documents, flashcards, or topics..."
                className="w-full pl-10 pr-12 py-1.5 rounded-full border border-[#E5E7EB] dark:border-[#1F2937] bg-[#F8F9FC] dark:bg-[#0B0F19] text-sm text-[#111827] dark:text-[#F3F4F6] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 focus:border-[#6366F1] transition-all"
              />
              <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md border border-[#E5E7EB] dark:border-[#374151] bg-white dark:bg-[#1F2937] text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                ⌘K
              </kbd>
            </div>
          </form>

          {/* Right: Utility Icons */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => toast('No new notifications.')}
              aria-label="Notifications"
              title="Notifications"
              className="w-9 h-9 rounded-full text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] flex items-center justify-center transition-colors"
            >
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => toast('Shortcuts: ⌘K Search • ⌘N Upload PDF')}
              aria-label="Help & shortcuts"
              title="Help & keyboard shortcuts"
              className="w-9 h-9 rounded-full text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] flex items-center justify-center transition-colors"
            >
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" />
              </svg>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-9 h-9 rounded-full text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] flex items-center justify-center transition-colors"
            >
              {theme === 'light' ? (
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                </svg>
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;

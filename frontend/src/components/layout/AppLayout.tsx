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
  const [showTopAvatarMenu, setShowTopAvatarMenu] = useState(false);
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

  const firstName = auth?.user?.profile?.firstName || auth?.user?.username || 'Student';
  const lastName = auth?.user?.profile?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim();
  const email = auth?.user?.email || '';
  const initials = firstName.charAt(0).toUpperCase();

  const usedBytes = getTotalStorageBytes(docs);
  const usedPercent = Math.min(Math.max((usedBytes / ONE_GB) * 100, usedBytes > 0 ? 3 : 0), 100);
  const docCount = docs.length;
  const recentDocs = docs.slice(0, 3);

  const isDashboard = location.pathname === '/dashboard';

  const getWorkspaceTitle = () => {
    if (location.pathname.startsWith('/workspace/')) {
      const docId = location.pathname.split('/workspace/')[1]?.split('?')[0];
      const doc = docId ? docs.find((d) => d.id === docId) : undefined;
      return doc?.title || 'Study Workspace';
    }
    if (location.pathname.startsWith('/feature/')) {
      const id = location.pathname.split('/feature/')[1];
      const labels: Record<string, string> = {
        ask: 'Chat with AI',
        summary: 'Summaries',
        flashcards: 'Flashcards',
        quiz: 'Quizzes & Tests',
      };
      return labels[id] || 'Study Workspace';
    }
    return 'Library';
  };

  const navLinks = [
    {
      label: 'Library',
      to: '/dashboard',
      active: isDashboard,
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM14 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V6zM4 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2zM14 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2z"
        />
      ),
    },
    {
      label: 'Flashcards',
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

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Top Logo Area */}
      <div className="px-4 pt-5 pb-4 flex items-center justify-between flex-shrink-0">
        <Link to="/dashboard" className="no-underline">
          <BrandLogo size="md" showSubtitle />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-[#7D8882] hover:bg-[#E6EFEA]"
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
          className="w-full np-btn-primary text-white rounded-lg px-3.5 py-2.5 text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          Upload PDF
        </button>
      </div>

      {/* Single Clean Navigation List + RECENT */}
      <div className="flex-1 overflow-y-auto px-3 space-y-6">
        <nav className="space-y-0.5">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`group flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] transition-colors no-underline ${
                item.active
                  ? 'bg-[#E6EFEA] dark:bg-[#1B3A30] text-[#1B4D3E] dark:text-[#A7D7C5] font-semibold'
                  : 'text-[#526058] dark:text-[#9EB0A6] hover:bg-[#EDE9DE] dark:hover:bg-[#18241F] hover:text-[#14261E] dark:hover:text-white font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <svg
                  className={`w-4 h-4 flex-shrink-0 ${
                    item.active
                      ? 'text-[#1B4D3E] dark:text-[#A7D7C5]'
                      : 'text-[#7D8882] group-hover:text-[#526058]'
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  viewBox="0 0 24 24"
                >
                  {item.icon}
                </svg>
                <span className="truncate">{item.label}</span>
              </span>

              {item.active ? (
                <span className="w-2 h-2 rounded-full bg-[#E89D3C] flex-shrink-0" />
              ) : item.badge ? (
                <span className="px-1.5 min-w-[20px] h-5 rounded-full bg-[#EAE6DA] dark:bg-[#1E2E28] text-[#526058] dark:text-[#A7D7C5] text-[10.5px] font-semibold inline-flex items-center justify-center flex-shrink-0">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        {/* RECENT Section */}
        <div>
          <div className="px-3 mb-2 text-[10.5px] font-semibold tracking-wider uppercase text-[#7D8882]">
            Recent
          </div>
          {recentDocs.length === 0 ? (
            <p className="px-3 text-xs text-[#7D8882] italic">No files uploaded yet</p>
          ) : (
            <div className="space-y-1">
              {recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  to={`/workspace/${doc.id}`}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#EDE9DE] dark:hover:bg-[#18241F] transition-colors no-underline"
                >
                  <span className="px-1.5 py-0.5 rounded bg-[#FBEAE6] dark:bg-[#4A201E] text-[#D9534F] dark:text-[#F89C99] text-[9px] font-bold uppercase flex-shrink-0">
                    {doc.fileType === 'pdf' ? 'PDF' : 'TXT'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#14261E] dark:text-[#EDF2EE] truncate">
                      {doc.title}
                    </div>
                    <div className="text-[10.5px] text-[#7D8882] truncate">
                      {doc.fileType.toUpperCase()} • {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Storage Card + User Profile Row */}
      <div className="p-3 space-y-2.5 flex-shrink-0 border-t border-[#E5E0D5] dark:border-[#1F2F28]">
        {/* Warm amber-tinted compact storage meter */}
        <div className="p-3 rounded-xl bg-[#FBF6EC] dark:bg-[#232018] border border-[#EFE3C8] dark:border-[#3E3522]">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-semibold text-[#14261E] dark:text-[#F5EFE0]">Storage</span>
            <span className="font-mono text-[#7D8882] dark:text-[#C4B89B]">
              {formatFileSize(usedBytes)} / 1 GB
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#EFE3C8] dark:bg-[#3A3222] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#D9822B] dark:bg-[#E89D3C] transition-all duration-300"
              style={{ width: `${usedPercent}%` }}
            />
          </div>
          <p className="text-[10.5px] text-[#7D8882] dark:text-[#B3A589] mt-1.5">
            {formatFileSize(usedBytes)} of 1 GB used
          </p>
        </div>

        {/* User Profile Row */}
        <div className="relative">
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#EDE9DE] dark:hover:bg-[#18241F] transition-colors">
            <div className="w-8 h-8 rounded-full bg-[#1B4D3E] dark:bg-[#2A6F5A] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#14261E] dark:text-[#EDF2EE] truncate">
                {fullName}
              </div>
              <div className="text-[10.5px] text-[#7D8882] truncate">
                {email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
              aria-label="Account menu"
              className="p-1.5 rounded-lg text-[#7D8882] hover:text-[#14261E] dark:hover:text-white transition-colors flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="3" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>

          {showProfileMenu && (
            <div className="absolute bottom-full left-0 right-0 mb-2 p-1.5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] shadow-md z-50 np-fade-in">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  toggleTheme();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#526058] dark:text-[#C5D1CA] hover:bg-[#F5F2EA] dark:hover:bg-[#1B2C25] transition-colors"
              >
                {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#D9534F] hover:bg-[#FBEAE6] dark:hover:bg-[#3A1B1A] transition-colors"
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
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0F1714] text-[#14261E] dark:text-[#EDF2EE] flex">
      {/* Desktop Fixed Sidebar (~240px) */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-60 bg-[#F5F2EA] dark:bg-[#111C18] border-r border-[#E5E0D5] dark:border-[#1F2F28] z-40">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-60 max-w-[82vw] bg-[#F5F2EA] dark:bg-[#111C18] border-r border-[#E5E0D5] dark:border-[#1F2F28] h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0 min-h-screen">
        {/* Clean Top Header Bar over #FAF8F3 */}
        <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 dark:bg-[#0F1714]/95 backdrop-blur-sm px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          {/* Left: Mobile Menu + Greeting / Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#14201B] flex items-center justify-center text-[#526058]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            {isDashboard ? (
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#14261E] dark:text-[#EDF2EE] truncate">
                  Welcome back, {firstName}
                </h1>
                <p className="text-xs sm:text-[13px] text-[#526058] dark:text-[#9EB0A6] truncate">
                  Let&apos;s turn your notes into knowledge today.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm truncate">
                <Link
                  to="/dashboard"
                  className="text-[#7D8882] hover:text-[#1B4D3E] dark:hover:text-[#A7D7C5] font-medium no-underline hidden sm:inline"
                >
                  Library
                </Link>
                <span className="text-[#C7CFC8] hidden sm:inline">/</span>
                <span className="font-semibold text-[#14261E] dark:text-[#EDF2EE] truncate">
                  {getWorkspaceTitle()}
                </span>
              </div>
            )}
          </div>

          {/* Right: Search Bar + Bell + Avatar Dropdown */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <form onSubmit={handleGlobalSearchSubmit} className="hidden md:block">
              <div className="relative w-64">
                <svg
                  className="w-4 h-4 text-[#7D8882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  placeholder="Search your library..."
                  className="w-full pl-9 pr-11 py-1.5 rounded-lg border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#14201B] text-xs text-[#14261E] dark:text-[#EDF2EE] placeholder-[#7D8882] focus:outline-none focus:border-[#1B4D3E]"
                />
                <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#F5F2EA] dark:bg-[#1D2D26] text-[10px] font-mono text-[#7D8882]">
                  ⌘K
                </kbd>
              </div>
            </form>

            <button
              type="button"
              onClick={() => toast('No new notifications.')}
              aria-label="Notifications"
              className="w-9 h-9 rounded-lg border border-[#E6E1D6] dark:border-[#243830] bg-white dark:bg-[#14201B] text-[#526058] dark:text-[#9EB0A6] hover:text-[#1B4D3E] flex items-center justify-center transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTopAvatarMenu((v) => !v)}
                aria-label="User menu"
                className="w-9 h-9 rounded-full bg-[#1B4D3E] dark:bg-[#2A6F5A] text-white text-xs font-bold flex items-center justify-center hover:bg-[#143A2F] transition-colors"
              >
                {initials}
              </button>
              {showTopAvatarMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 p-1.5 rounded-xl bg-white dark:bg-[#14201B] border border-[#E6E1D6] dark:border-[#243830] shadow-md z-50 np-fade-in">
                  <div className="px-2.5 py-2 border-b border-[#F0ECE2] dark:border-[#1F2F28] mb-1">
                    <div className="text-xs font-semibold text-[#14261E] dark:text-white truncate">
                      {fullName}
                    </div>
                    <div className="text-[10.5px] text-[#7D8882] truncate">{email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTopAvatarMenu(false);
                      toggleTheme();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#526058] dark:text-[#C5D1CA] hover:bg-[#F5F2EA] dark:hover:bg-[#1B2C25]"
                  >
                    {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTopAvatarMenu(false);
                      handleLogout();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#D9534F] hover:bg-[#FBEAE6] dark:hover:bg-[#3A1B1A]"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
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

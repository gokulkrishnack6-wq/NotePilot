import React, { useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from './BrandLogo';

const Navbar: React.FC = () => {
  const auth = useContext(AuthContext);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    auth?.logout();
    navigate('/login');
  };

  const isDashboard = location.pathname === '/dashboard';
  const isWorkspace = location.pathname.startsWith('/workspace') || location.pathname.startsWith('/feature/');

  const getPageLabel = () => {
    if (location.pathname.startsWith('/feature/')) {
      const id = location.pathname.split('/feature/')[1];
      const labels: Record<string, string> = {
        ask: 'AI Chat',
        summary: 'Summary',
        quiz: 'Quiz',
        flashcards: 'Flashcards',
        image: 'Image Generation',
      };
      return labels[id] || 'Study Workspace';
    }
    if (location.pathname.startsWith('/workspace')) return 'Study Workspace';
    return 'Library';
  };

  const displayName = auth?.user?.profile?.firstName || auth?.user?.username || 'Student';
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 h-16 bg-white/90 dark:bg-[#161822]/90 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#2E3347]">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
        {/* Left: Brand + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {!isDashboard && (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              title="Back to Library"
              className="w-8 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#2E3347] bg-[#FAFAFA] dark:bg-[#1B1E2B] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center transition-colors flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          <Link to="/dashboard" className="no-underline flex-shrink-0">
            <BrandLogo size="sm" />
          </Link>

          {isWorkspace && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
              <span>/</span>
              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {getPageLabel()}
              </span>
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {!isDashboard && (
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#1B1E2B] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#222536] no-underline transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM14 6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V6zM4 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2zM14 16a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-2z" />
              </svg>
              Library
            </Link>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="w-8 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#2E3347] bg-white dark:bg-[#1B1E2B] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center transition-colors"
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

          {/* User Chip */}
          {auth?.user && (
            <div className="hidden md:flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-[#E5E7EB] dark:border-[#2E3347] bg-[#F8FAFC] dark:bg-[#1B1E2B]">
              <span className="w-6 h-6 rounded-full bg-[#4F46E5] dark:bg-[#818CF8] text-white dark:text-[#0F172A] text-xs font-bold flex items-center justify-center">
                {initials}
              </span>
              <span className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {displayName}
              </span>
            </div>
          )}

          {/* Logout */}
          {auth?.user && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#7F1D1D]/30 border border-transparent hover:border-[#FECACA] dark:hover:border-[#7F1D1D] transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v1" />
              </svg>
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;

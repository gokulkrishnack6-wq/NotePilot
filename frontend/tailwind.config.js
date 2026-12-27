/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'np-bg': '#F8F9FC',
        'np-sidebar': '#FCFCFE',
        'np-card': '#FFFFFF',
        'np-border': '#E8EAF0',
        'np-indigo': '#4F46E5',
        'np-indigo-light': '#6366F1',
        'np-indigo-soft': '#EEF2FF',
        'np-dropzone': '#F5F6FF',
        'np-dark-bg': '#0B0F19',
        'np-dark-card': '#111827',
        'np-dark-border': '#1F2937',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'np-card': '0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 12px rgba(15, 23, 42, 0.03)',
        'np-glow': '0 4px 12px rgba(99, 102, 241, 0.25)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'np-indigo': '#4F46E5',
        'np-indigo-hover': '#4338CA',
        'np-indigo-soft': '#EEF2FF',
        'np-indigo-dark': '#818CF8',
        'np-alabaster': '#FAFAFA',
        'np-obsidian': '#0F1117',
        'np-card-dark': '#161822',
        'np-surface-dark': '#1B1E2B',
        'np-border-light': '#E5E7EB',
        'np-border-dark': '#2E3347',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

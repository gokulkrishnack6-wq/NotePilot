/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'mj-bg': '#FAF8F3',
        'mj-sidebar': '#F5F2EA',
        'mj-card': '#FFFFFF',
        'mj-card-alt': '#FCFBF7',
        'mj-border': '#E6E1D6',
        'mj-sidebar-border': '#E5E0D5',
        'mj-forest': '#1B4D3E',
        'mj-forest-hover': '#143A2F',
        'mj-sage': '#E6EFEA',
        'mj-sage-soft': '#E8F3EE',
        'mj-amber': '#E89D3C',
        'mj-amber-soft': '#FBF1DC',
        'mj-amber-text': '#A66314',
        'mj-coral-soft': '#FBEAE6',
        'mj-coral': '#D9534F',
        'mj-ink': '#14261E',
        'mj-body': '#526058',
        'mj-muted': '#7D8882',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'mj-card': '0 1px 2px rgba(27, 77, 62, 0.04)',
      },
    },
  },
  plugins: [],
};

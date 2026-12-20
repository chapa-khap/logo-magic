/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['FixelText', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['FixelDisplay', 'FixelText', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['FixelText', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        'surface-3': 'var(--surface-3)',
        border: 'var(--border)',
        'border-hi': 'var(--border-hi)',
        txt: 'var(--text)',
        'txt-dim': 'var(--text-dim)',
        'txt-faint': 'var(--text-faint)',
        accent: 'var(--accent)',
        'accent-2': 'var(--accent-2)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        error: 'var(--error)',
      }
    },
  },
  plugins: [],
}

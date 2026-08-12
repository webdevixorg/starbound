/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './layouts/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      borderWidth: {
        '3': '3px',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
      },
      fontSize: {
        'fluid-hero-title': 'clamp(1.5rem, 4vw + 1rem, 3.5rem)',
        'fluid-hero-subtitle': 'clamp(1.125rem, 2vw + 0.5rem, 1.75rem)',
        'fluid-hero-desc': 'clamp(0.875rem, 1.5vw + 0.25rem, 1.125rem)',
      },
      borderRadius: {
        'brand': '5px',
      },
      colors: {
        'surface': '#ffffff',
        'surface-muted': '#f5f5f5',
        'surface-alt': '#f3f4f6', // gray-100
      },
      transitionDuration: {
        'fast': '150ms',
        'normal': '300ms',
        'slow': '500ms',
        'hero-zoom': '8000ms',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
};

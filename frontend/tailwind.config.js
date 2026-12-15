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
        heading: ['var(--font-plus-jakarta)', 'var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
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
        // Logivis Automotive — Precision Performance & Trust Design Tokens
        'brand-dark': '#0F172A',     // Deep Slate / Midnight Navy (Headers, Footers, Base Text)
        'brand-slate': '#1E293B',    // Slate 800 (Dark Cards, Promotional Containers)
        'brand-red': '#DC2626',      // Performance Red (Primary CTAs, Add-to-Cart, Highlights)
        'brand-emerald': '#059669',  // Emerald Green (Verified Fitment, In Stock, OEM Genuine)
        'brand-amber': '#F59E0B',    // Amber Warning (Limited Stock, Technical Notes)
        'brand-bg': '#F8FAFC',       // Cool Off-White (Clean Product Backdrop)
        'brand-border': '#E2E8F0',   // Crisp Card Border Stroke
        'brand-muted': '#475569',    // Slate 600 (Specifications, Secondary Metadata)
        'surface': '#ffffff',
        'surface-muted': '#F8FAFC',
        'surface-alt': '#F1F5F9',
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

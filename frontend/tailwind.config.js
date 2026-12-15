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
      borderRadius: {
        'brand': '8px',
      },
      colors: {
        // Logivis Automotive — Futuristic Alabaster, Midnight-Navy & Cyber-Teal Design Tokens
        'brand-dark': '#0F172A',          // Deep Midnight-Navy (High-Contrast Ink & Headings)
        'brand-slate': '#334155',         // Cool Slate 700 (Secondary Body Copy)
        'brand-accent': '#0284C7',        // Cyber Sky-Blue (Accents, Focus Rings, Highlights)
        'brand-accent-strong': '#0369A1', // Accessible Deep Sky-Blue (Primary CTAs, AA+ Contrast)
        'brand-cyan': '#06B6D4',          // Cyber-Teal (Subtle Glows, Metallic Accents, Status)
        'brand-red': '#DC2626',           // Semantic Discount / Alert Red
        'brand-emerald': '#059669',       // Emerald Green (Verified Fitment, In Stock, OEM Genuine)
        'brand-amber': '#D97706',         // Amber Warning (Limited Stock, Technical Notes)
        'brand-bg': '#F4F7FB',            // Luminous Alabaster (Primary Page Canvas)
        'brand-surface': '#E8EEF5',       // Cool Slate Mist (Secondary Panels & Glass Backdrops)
        'brand-border': '#DCE4EE',        // Crisp Translucent-Friendly Border Stroke
        'brand-muted': '#475569',         // Slate 600 (Specifications, Secondary Metadata)
        'surface': '#FFFFFF',
        'surface-muted': '#F4F7FB',
        'surface-alt': '#E8EEF5',
      },
      boxShadow: {
        'glass': '0 8px 30px -12px rgba(15, 23, 42, 0.08), inset 0 1px 0 0 rgba(255, 255, 255, 0.7)',
        'glass-hover': '0 14px 36px -12px rgba(2, 132, 199, 0.14), inset 0 1px 0 0 rgba(255, 255, 255, 0.9)',
      },
      transitionDuration: {
        'fast': '150ms',
        'normal': '300ms',
        'slow': '500ms',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
};

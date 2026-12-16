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
        // Logivis Automotive — #ff003eeb Crimson Menu & CTA System + Brand Palette
        'brand-dark': '#0B192C',          // Midnight Cobalt Navy (High-Contrast Ink & Headings)
        'brand-ink': '#0B1320',           // Abyssal Ink (Primary Headings & LKR Pricing)
        'brand-slate': '#334155',         // Cool Slate (Secondary Body Copy)
        'brand-accent': '#ff003eeb',      // Logivis Vivid Crimson (Menu Bar, Primary CTAs, Focus Rings)
        'brand-accent-strong': '#C2002F', // Deep Crimson (Button Hover, Accessible AA Links on Light)
        'brand-accent-deep': '#990025',   // Pressed Deep Crimson (AAA Contrast)
        'brand-tint': '#FFF0F3',          // Soft Crimson Blush Tint (Chips, Soft Buttons, Promo Strips)
        'brand-orange': '#FF4500',        // Logivis Red-Orange (Secondary Highlight)
        'brand-rust': '#C22B0A',          // Rust Orange (Accessible Secondary Accent)
        'brand-cyan': '#00D4FF',          // Electric Cyan (Telemetry, EV/Hybrid & Diagnostic Accents)
        'brand-cyan-tint': '#E6FAFF',     // Cyan Tint (Verified Vehicle Fitment Pills)
        'brand-red': '#B91C1C',           // Alert Crimson (Mismatch / Out-of-Stock Warnings)
        'brand-emerald': '#5CAA2E',       // Plus & Security Emerald (Verified Fitment, In Stock, Plus)
        'brand-amber': '#B45309',         // Caution Amber (Low Stock, Dispatch Cutoffs)
        'brand-bg': '#F4F7FB',            // Cool Alabaster (Primary Page Canvas)
        'brand-surface': '#E8EEF5',       // Cool Slate Mist (Secondary Panels)
        'brand-border': '#DCE3EC',        // Frost Border Stroke
        'brand-muted': '#475569',         // Slate Steel (Specifications, Secondary Metadata)
        'surface': '#FFFFFF',
        'surface-muted': '#F4F7FB',
        'surface-alt': '#E8EEF5',
      },
      boxShadow: {
        'glass': '0 8px 30px -12px rgba(11, 25, 44, 0.08), inset 0 1px 0 0 rgba(255, 255, 255, 0.7)',
        'glass-hover': '0 14px 36px -12px rgba(255, 0, 62, 0.14), inset 0 1px 0 0 rgba(255, 255, 255, 0.9)',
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

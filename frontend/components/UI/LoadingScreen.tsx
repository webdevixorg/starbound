import React from 'react';
import { motion } from 'framer-motion';

/**
 * Premium full‑screen loading component.
 * Uses a subtle animated gradient and spinner to indicate activity.
 * Aligns with the project’s visual design guidelines (dark mode, glassmorphism).
 * Accessible – role="status" and aria‑live="polite".
 */
export default function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm z-50"
      role="status"
      aria-live="polite"
    >
      {/* Animated spinner using framer‑motion for smoothness */}
      <motion.div
        className="w-16 h-16 border-4 border-emerald-200 border-t-emerald-600 rounded-full"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
      />
    </div>
  );
}

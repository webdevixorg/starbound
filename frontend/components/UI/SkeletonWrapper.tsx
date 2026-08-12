import React from 'react';

interface SkeletonWrapperProps {
  isLoading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SkeletonWrapper({
  isLoading,
  skeleton,
  children,
  className = '',
}: SkeletonWrapperProps) {
  return (
    <div className={`grid ${className}`}>
      {/* 
        Both elements share the exact same grid area (1 / 1 / 2 / 2).
        This forces the parent div to always be as tall as the tallest child,
        completely eliminating layout shift (CLS) when swapping between them.
      */}
      <div 
        className={`col-start-1 row-start-1 transition-opacity duration-300 ${
          isLoading ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none z-[-1]'
        }`}
        aria-hidden={!isLoading}
      >
        {skeleton}
      </div>
      
      <div 
        className={`col-start-1 row-start-1 transition-opacity duration-300 ${
          isLoading ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
        }`}
        aria-hidden={isLoading}
      >
        {children}
      </div>
    </div>
  );
}

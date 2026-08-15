'use client';

import React, { useState, useEffect, useMemo } from 'react';
import NextImage from 'next/image';
import { getImageSrc, preloadImage } from '@/utils/imageUtils';
import { getPublicImageUrl } from '@/helpers/media';

/**
 * Creates a dynamic shimmer placeholder SVG for any width and height
 * @param width - The width of the placeholder
 * @param height - The height of the placeholder
 * @returns SVG string with continuous shimmer animation
 */
export const createShimmerSVG = (
  width: number = 300,
  height: number = 300
): string => {
  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="shimmer-${width}-${height}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#f3f4f6" stop-opacity="0.8"/>
          <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
          <stop offset="100%" stop-color="#f3f4f6" stop-opacity="0.8"/>
          <animateTransform 
            attributeName="gradientTransform" 
            dur="1.5s" 
            repeatCount="indefinite" 
            type="translate" 
            values="-${width} 0; ${width} 0; -${width} 0"
          />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="#f3f4f6"/>
      <rect width="${width}" height="${height}" fill="url(#shimmer-${width}-${height})"/>
    </svg>
  `.trim();
};

/**
 * Encodes SVG string to Base64 for use in data URLs
 * @param svgString - The SVG string to encode
 * @returns Base64 encoded data URL
 */
export const svgToBase64DataURL = (svgString: string): string => {
  if (typeof window !== 'undefined') {
    return `data:image/svg+xml;base64,${btoa(svgString)}`;
  } else {
    return `data:image/svg+xml;base64,${Buffer.from(svgString).toString('base64')}`;
  }
};

/**
 * Creates a complete shimmer placeholder data URL for any dimensions
 * @param width - The width of the placeholder
 * @param height - The height of the placeholder
 * @returns Complete data URL ready for use in img src or Next.js blurDataURL
 */
export const createShimmerDataURL = (
  width: number = 300,
  height: number = 300
): string => {
  const svg = createShimmerSVG(width, height);
  return svgToBase64DataURL(svg);
};

/**
 * Pre-built shimmer placeholders for common sizes
 */
export const SHIMMER_PLACEHOLDERS = {
  square: createShimmerDataURL(300, 300),
  landscape: createShimmerDataURL(400, 300),
  portrait: createShimmerDataURL(300, 400),
  wide: createShimmerDataURL(600, 300),
  thumbnail: createShimmerDataURL(150, 150),
  hero: createShimmerDataURL(1200, 600),
} as const;

interface SafeImageProps {
  /**
   * Array of image objects from the backend. Each item only needs image_path.
   * normalizeImageUrl will resolve bare paths to Supabase automatically.
   */
  images?: { image_path: string }[];

  /**
   * Shorthand: pass a single raw image_path from the backend.
   * When combined with contentType + contentId the full Supabase URL is built
   * via getPublicImageUrl. Without context it falls back to normalizeImageUrl.
   */
  imagePath?: string;

  /** Content bucket name, e.g. 'products', 'posts' */
  contentType?: string;
  /** Object ID used as the folder name inside the Supabase bucket */
  contentId?: number;
  /**
   * Which size variant to serve. Defaults to 'full'.
   * Pass 'thumb' for thumbnail strips, 'medium' for cards.
   */
  optimizedSize?: 'thumb' | 'medium' | 'full' | 'original';

  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  fallback?: string;
  /** Explicit base URL override — usually not needed. */
  baseUrl?: string;
  priority?: boolean;
  sizes?: string;
}

const SafeImage: React.FC<SafeImageProps> = ({
  images,
  imagePath,
  alt,
  width,
  height,
  fill = false,
  className = '',
  fallback,
  baseUrl,
  priority = false,
  sizes,
  contentType,
  contentId,
  optimizedSize = 'full',
}) => {
  const dynamicFallback = useMemo(() => {
    if (fallback) return fallback;
    return createShimmerDataURL(width || 300, height || 300);
  }, [fallback, width, height]);

  const [imageSrc, setImageSrc] = useState<string>(dynamicFallback);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  /**
   * Resolve the final image URL.
   *
   * Priority:
   * 1. `imagePath` prop  → getPublicImageUrl (builds full Supabase URL)
   * 2. `images[]` prop   → getImageSrc → normalizeImageUrl
   *                        (bare paths auto-resolve to Supabase via env var)
   */
  const resolvedSrc = useMemo(() => {
    let finalSrc = '';
    // ── imagePath shorthand ───────────────────────────────────────────────────
    if (imagePath) {
      // Already absolute — use as-is
      if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        finalSrc = imagePath;
      } else if (contentType && contentId) {
        // Strip any existing size suffix to avoid double-appending
        const baseName = imagePath.replace(/(_full|_medium|_thumb)\.webp$/, '');
        const suffix =
          optimizedSize === 'original' ? '' :
          optimizedSize === 'medium'   ? '_medium.webp' :
          optimizedSize === 'thumb'    ? '_thumb.webp' :
                                         '_full.webp';
        const fileName = suffix ? `${baseName}${suffix}` : imagePath;
        finalSrc = getPublicImageUrl(contentType, contentId, fileName);
      } else {
        // No context — getPublicImageUrl handles bare paths gracefully
        finalSrc = getPublicImageUrl(contentType ?? '', contentId ?? 0, imagePath);
      }
    } else {
      // ── images[] path ─────────────────────────────────────────────────────────
      finalSrc = getImageSrc(images, dynamicFallback, baseUrl);
    }

    if (finalSrc && finalSrc.includes('prestashop.codezeel.com')) {
      return '/images/placeholders/612x612.png';
    }

    return finalSrc;
  }, [imagePath, images, dynamicFallback, baseUrl, contentType, contentId, optimizedSize]);

  useEffect(() => {
    let isMounted = true;

    const loadImage = async () => {
      try {
        setIsLoading(true);

        if (!resolvedSrc || typeof resolvedSrc !== 'string') {
          if (isMounted) { setImageSrc(dynamicFallback); setIsLoading(false); }
          return;
        }

        if (resolvedSrc === dynamicFallback) {
          if (isMounted) { setImageSrc(resolvedSrc); setIsLoading(false); }
          return;
        }

        if (resolvedSrc.includes('placeholder') || resolvedSrc.includes('/images/placeholders/')) {
          if (isMounted) { setImageSrc(resolvedSrc); setIsLoading(false); }
          return;
        }

        const isValid = await preloadImage(resolvedSrc);
        if (isMounted) {
          if (isValid) {
            setImageSrc(resolvedSrc);
          } else {
            let fallbackUsed = false;
            if (optimizedSize !== 'original' && imagePath && contentType && contentId) {
              const baseName = typeof imagePath === 'string' ? imagePath.replace(/(_full|_medium|_thumb)\.webp$/, '') : '';
              if (baseName) {
                const fallbackSrc = getPublicImageUrl(contentType, contentId, baseName);
                if (fallbackSrc !== resolvedSrc) {
                  const isFallbackValid = await preloadImage(fallbackSrc);
                  if (isFallbackValid && isMounted) {
                    setImageSrc(fallbackSrc);
                    fallbackUsed = true;
                  }
                }
              }
            }
            
            if (!fallbackUsed && isMounted) {
              setImageSrc(dynamicFallback);
            }
          }
          setIsLoading(false);
        }
      } catch (e) {
        console.error('SafeImage load error:', e);
        if (isMounted) {
          setImageSrc(dynamicFallback);
          setIsLoading(false);
        }
      }
    };

    loadImage();
    return () => { isMounted = false; };
  }, [resolvedSrc, dynamicFallback]);

  const handleError = () => {
    if (imageSrc !== dynamicFallback) setImageSrc(dynamicFallback);
  };

  const isPlaceholder =
    imageSrc === dynamicFallback ||
    imageSrc.includes('placeholder') ||
    imageSrc.includes('/images/placeholders/') ||
    imageSrc.includes('data:image/svg+xml');

  const imageProps = {
    src: imageSrc,
    alt,
    className: `${className} ${isLoading ? 'opacity-50' : ''} ${isPlaceholder ? 'object-cover' : 'object-contain'}`,
    onError: handleError,
    priority: priority && !isPlaceholder,
    sizes: fill && !sizes ? '(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw' : sizes,
    placeholder: 'blur' as const,
    blurDataURL: dynamicFallback,
    ...(fill
      ? { fill: true }
      : { width: width || 300, height: height || 300 }),
  };

  return <NextImage {...imageProps} />;
};

export default SafeImage;

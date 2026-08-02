import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

// This function generates a public image URL for Supabase storage or handles external URLs
export const getPublicImageUrl = (
  contentType: string,
  postId: number,
  imagePath: string,
  baseUrl: string = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL
) => {
  if (!postId || !imagePath) return '';
  
  // Clean up double suffixes if frontend appended a suffix to a path that already had one
  let cleanPath = imagePath.replace(/(_full|_medium|_thumb)\.webp(_full|_medium|_thumb)\.webp$/, '$2.webp');

  // If the path doesn't have an extension (like our optimized filenames), append _full.webp by default
  if (!/\.[a-zA-Z0-9]+$/.test(cleanPath)) {
    cleanPath = `${cleanPath}_full.webp`;
  }

  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://') || cleanPath.startsWith('/')) {
    return cleanPath;
  }
  
  return `${baseUrl}/${contentType}/${postId}/${cleanPath}`;
};

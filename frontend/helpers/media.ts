import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

// This function generates a public image URL for Supabase storage or handles external URLs
export const getPublicImageUrl = (
  contentType: string,
  postId: number,
  imagePath: string,
  baseUrl: string = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL
) => {
  if (!postId || !imagePath) return '';
  
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }

  if (imagePath.startsWith('/media/')) {
    // Image stored on Supabase — strip /media/ prefix
    const filepath = imagePath.replace(/^\/media\//, '');
    const cleanName = filepath.replace(/(_full|_medium|_thumb)\.webp(_full|_medium|_thumb)\.webp$/, '$2.webp');
    // Ensure we don't duplicate the contentType/postId if the filepath somehow already contains it
    if (filepath.startsWith(`${contentType}/`)) {
        return `${baseUrl.replace(/\/$/, '')}/${cleanName}`;
    }
    return `${baseUrl.replace(/\/$/, '')}/${contentType}/${postId}/${cleanName}`;
  }

  if (imagePath.startsWith('/images/') || imagePath.startsWith('/img/')) {
    return imagePath;
  }

  // Extract just the filename to ignore any relative paths like /media/ or /uploads/
  let cleanPath = imagePath.split('/').pop() || imagePath;
  
  // Clean up double suffixes if frontend appended a suffix to a path that already had one
  cleanPath = cleanPath.replace(/(_full|_medium|_thumb)\.webp(_full|_medium|_thumb)\.webp$/, '$2.webp');

  // If the path doesn't have an extension (like our optimized filenames), append _full.webp by default
  if (!/\.[a-zA-Z0-9]+$/.test(cleanPath)) {
    cleanPath = `${cleanPath}_full.webp`;
  }

  return `${baseUrl.replace(/\/$/, '')}/${contentType}/${postId}/${cleanPath}`;
};

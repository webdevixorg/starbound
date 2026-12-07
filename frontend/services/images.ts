import { supabase } from './supabase';
import axiosInstance from './AxiosInstance';
import axios, { AxiosResponse } from 'axios';
import { Image } from '@/types/types'; // Adjust the import path as necessary
import axiosInstanceNoAuth from './AxiosInstanceNoAuth';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

// Allowed image extensions
const allowedExts = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
const mimeToExt: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

const MAX_PREUPLOAD_DIMENSION = 2000;
const MAX_PREUPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB

async function prepareImageForUpload(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    file.type === 'image/gif'
  ) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to decode image for pre-optimization'));
        image.src = objectUrl;
      });

      const { naturalWidth: width, naturalHeight: height } = img;
      const needsResize =
        width > MAX_PREUPLOAD_DIMENSION ||
        height > MAX_PREUPLOAD_DIMENSION ||
        file.size > MAX_PREUPLOAD_BYTES;

      if (!needsResize || !width || !height) {
        return file;
      }

      const scale = Math.min(
        1,
        MAX_PREUPLOAD_DIMENSION / Math.max(width, height)
      );
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.92)
      );
      if (!blob || blob.size >= file.size) {
        return file;
      }

      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'upload';
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

export async function fetchUrlImage(url: string): Promise<{ file: File; image_path: string }> {
  try {
    const response = await axiosInstance.post('/images/fetch-url/', { url });
    const { image_base64, filename, mime_type } = response.data;
    const resolvedMime = mime_type || 'image/webp';

    const res = await fetch(`data:${resolvedMime};base64,${image_base64}`);
    const blob = await res.blob();
    const file = new File([blob], filename, { type: resolvedMime });

    return {
      file,
      image_path: URL.createObjectURL(file)
    };
  } catch (error) {
    console.error('Error fetching URL image:', error);
    throw error;
  }
}

export async function uploadImage(
  file: File,
  title: string,
  contentType: string,
  contentId: number
) {
  // Pre-downscale very large camera images (>2000px or >3MB) while preserving alpha
  const fileToUpload = await prepareImageForUpload(file);

  // Get extension safely
  let fileExt = '';
  if (
    fileToUpload.name &&
    typeof fileToUpload.name === 'string' &&
    fileToUpload.name.includes('.')
  ) {
    fileExt = fileToUpload.name.split('.').pop()?.toLowerCase() || '';
  }
  if (!allowedExts.includes(fileExt)) {
    fileExt = mimeToExt[fileToUpload.type] || 'png';
  }

  // Create a unique filename using slug + timestamp + random string
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 6);
  const cleanSlug = title.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const fileName = `${cleanSlug}-${timestamp}-${randomString}`;

  // Convert file to base64 for Django
  const arrayBuffer = await fileToUpload.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  // Convert to base64 efficiently without spreading large arrays
  let binaryString = '';
  for (let i = 0; i < uint8Array.length; i++) {
    binaryString += String.fromCharCode(uint8Array[i]);
  }
  const base64Data = btoa(binaryString);

  try {
    // Send to Django for optimization and upload
    const optimizeResponse = await axiosInstance.post('/images/optimize/', {
      image_data: base64Data,
      filename: fileName,
      content_type: contentType,
      content_id: contentId,
    });

    if (optimizeResponse.data.status === 'success') {
      const { uploaded_images } = optimizeResponse.data;

      if (Object.keys(uploaded_images).length === 0) {
        throw new Error('Failed to upload optimized images to storage backend');
      }

      console.log(
        `Successfully uploaded ${Object.keys(uploaded_images).length} image versions:`,
        uploaded_images
      );

      const fileNameWithExt = `${fileName}_full.webp`;

      return {
        url: fileNameWithExt, // Save only filename in database
        title,
        contentId,
        originalName: fileToUpload.name,
        optimizedVersions: uploaded_images,
      };
    } else {
      throw new Error('Image optimization and upload failed');
    }
  } catch (error) {
    console.error('Image upload failed:', error);
    throw new Error(
      `Image upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export const saveImageUrlToDB = async (
  url: string,
  title: string,
  id: number,
  type: number,
  order: number
) => {
  const payload = {
    image_path: url, // Supabase public URL
    alt: title,
    object_id: id,
    order: order,
    content_type: type,
  };

  try {
    const response = await axiosInstance.post('/images/', payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (response.status !== 201) {
      throw new Error('Image save failed');
    }

    return response.data;
  } catch (error) {
    console.error('Error saving image URL:', error);
    throw error;
  }
};

export const saveUserImageUrlToDB = async (
  url: string,
  title: string,
  id: number,
  type: number,
  order: number
) => {
  const payload = {
    image_path: url,
    alt: title,
    object_id: id,
    order: order,
    content_type: type,
  };

  try {
    // /user-images/ → UserImageViewSet → creates in app_user_image table
    // which is what Profile.image FK references
    const response = await axiosInstance.post('/user-images/', payload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (response.status !== 200 && response.status !== 201) {
      throw new Error('Image save failed');
    }

    return response.data;
  } catch (error) {
    console.error('Error saving image URL:', error);
    throw error;
  }
};

export const fetchImagesByObjectId = async (
  objectId: number
): Promise<Image> => {
  try {
    const response: AxiosResponse = await axiosInstanceNoAuth.get('/images/', {
      params: {
        object_id: objectId,
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching image by object ID:', error);
    throw error;
  }
};

export interface MediaFile {
  id: number;
  file_path: string;
  original_filename: string;
  file_size: number;
  content_type_str: string;
  content_id: number;
  created_at: string;
}

export const fetchMediaLibrary = async (
  page: number = 1,
  contentType?: string
): Promise<{ count: number; next: string | null; previous: string | null; results: MediaFile[] }> => {
  try {
    const response: AxiosResponse = await axiosInstance.get('/media/', {
      params: {
        page,
        content_type: contentType,
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching media library:', error);
    throw error;
  }
};

// Function to update the image order
export const updateImage = async (imageId: number, data: { order: number }) => {
  try {
    // Add a small delay to prevent rapid duplicate calls
    const updateKey = `update_${imageId}_${data.order}`;
    const lastUpdate = sessionStorage.getItem(updateKey);
    const now = Date.now();

    // Prevent duplicate calls within 1 second
    if (lastUpdate && now - parseInt(lastUpdate) < 1000) {
      console.log(`Skipping duplicate update for image ${imageId}`);
      return { status: 'skipped', reason: 'duplicate_call_prevention' };
    }

    sessionStorage.setItem(updateKey, now.toString());

    const response = await axiosInstance.patch(
      `/images/${imageId}/update/`,
      data
    );

    // Clean up the session storage after successful update
    sessionStorage.removeItem(updateKey);

    return response.data;
  } catch (error) {
    console.error(`Error updating order for image ${imageId}:`, error);
    throw error;
  }
};

export const deleteImage = async (
  objectId: number,
  imageId: number,
  contentType: string,
  supabasePath?: string
) => {
  try {
    // 1. Delete from Django backend
    const response = await axiosInstance.delete(`/images/${imageId}/`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (response.status !== 204) {
      throw new Error('Image deletion failed');
    }

    // 2. Delete from Supabase Storage if path is provided and supabase is initialized
    if (supabasePath && supabase) {
      try {
        const bucketName = contentType === 'general' ? 'general' : `${contentType}s`;
        const removeTargets = new Set<string>();

        if (/^https?:\/\//i.test(supabasePath)) {
          try {
            const parsedUrl = new URL(supabasePath);
            const publicMarker = `/storage/v1/object/public/${bucketName}/`;
            const markerIndex = parsedUrl.pathname.indexOf(publicMarker);

            if (markerIndex !== -1) {
              removeTargets.add(
                parsedUrl.pathname.slice(markerIndex + publicMarker.length)
              );
            }
          } catch {
            // Ignore malformed URLs and fall back to the provided value below.
          }
        }

        removeTargets.add(supabasePath);
        removeTargets.add(`${objectId}/${supabasePath}`);

        const { error } = await supabase.storage
          .from(bucketName)
          .remove(Array.from(removeTargets));

        if (error) {
          console.error('Error deleting image from Supabase:', error.message);
          // Optionally, throw error or handle gracefully
        }
      } catch (supabaseError: any) {
        console.error('Error communicating with Supabase:', supabaseError.message || supabaseError);
        // Do not throw so that the Django deletion still registers as successful on the frontend
      }
    }

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        'Error deleting image:',
        error.response?.data || error.message
      );
    } else {
      console.error('Unexpected error deleting image:', error);
    }
    throw error;
  }
};

/**
 * Get optimized image URL for a specific size
 * @param originalUrl - Image filename without extension (e.g., "1234567890_abc123")
 * @param size - Size variant ('thumb', 'medium', 'full')
 * @param contentType - Content type for bucket ('product', 'post', etc.)
 * @param contentId - Content ID for folder
 * @returns Optimized image URL or original if optimized version doesn't exist
 */
export const getOptimizedImageUrl = (
  originalUrl: string,
  size: 'thumb' | 'medium' | 'full',
  contentType: string,
  contentId: number
): string => {
  if (!originalUrl) return '';
  if (originalUrl.startsWith('http')) {
    // If it is an absolute Supabase URL, we can swap the size suffix
    if (originalUrl.includes('supabase.co')) {
      return originalUrl.replace(/(_full|_medium|_thumb)\.webp$/, `_${size}.webp`);
    }
    return originalUrl; // Already absolute external URL
  }

  const baseUrl = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL;
  const bucketName = contentType === 'general' ? 'general' : `${contentType}s`;

  // Extract just the filename to ignore any relative paths like /media/ or /uploads/
  let filename = originalUrl.split('/').pop() || originalUrl;

  // Clean up double suffixes if frontend appended a suffix to a path that already had one
  filename = filename.replace(/(_full|_medium|_thumb)\.webp(_full|_medium|_thumb)\.webp$/, '$2.webp');

  // Strip existing size suffix before applying the new one
  filename = filename.replace(/(_full|_medium|_thumb)\.webp$/, '');

  // Add the new suffix and .webp if it didn't have it
  if (!/\.[a-zA-Z0-9]+$/.test(filename)) {
    filename = `${filename}_${size}.webp`;
  } else {
    // If it has an extension but not our size suffix, replace the extension
    filename = filename.replace(/\.[a-zA-Z0-9]+$/, `_${size}.webp`);
  }

  return `${baseUrl}/${bucketName}/${contentId}/${filename}`;
};

/**
 * Get all available image sizes for responsive images
 * @param originalUrl - Image filename without extension
 * @param contentType - Content type for bucket
 * @param contentId - Content ID for folder
 * @returns Object with URLs for all sizes
 */
export const getResponsiveImageUrls = (
  originalUrl: string,
  contentType: string,
  contentId: number
) => {
  // For original, we'll default to the medium version since we don't store original files
  const originalFullUrl = getOptimizedImageUrl(
    originalUrl,
    'medium',
    contentType,
    contentId
  );

  return {
    thumb: getOptimizedImageUrl(originalUrl, 'thumb', contentType, contentId),
    medium: getOptimizedImageUrl(originalUrl, 'medium', contentType, contentId),
    full: getOptimizedImageUrl(originalUrl, 'full', contentType, contentId),
    original: originalFullUrl,
  };
};


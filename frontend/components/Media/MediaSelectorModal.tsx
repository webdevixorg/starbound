'use client';

import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { fetchMediaLibrary, MediaFile, uploadImage } from '@/services/images';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';
import { useRef } from 'react';

interface MediaSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (imageUrl: string) => void;
  contentTypeFilter?: string;
}

const MediaSelectorModal: React.FC<MediaSelectorModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  contentTypeFilter,
}) => {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>('library');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadMedia = async (pageNumber: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMediaLibrary(pageNumber, contentTypeFilter);
      setFiles(data.results || []);
      setTotalPages(Math.ceil((data.count || 0) / 10)); // Assuming default limit is 10 or from backend
    } catch (_err) {
      setError('Failed to load media library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadMedia(page);
    }
  }, [isOpen, page, contentTypeFilter]);

  if (!isOpen) return null;

  const getFullUrl = (filePath: string) => {
    const baseUrl = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL || 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media';
    return `${baseUrl}/${filePath}`;
  };

  const handleSelect = (file: MediaFile) => {
    onSelect(getFullUrl(file.file_path));
    onClose();
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      // Use generic parameters for media library upload
      const response = await uploadImage(file, file.name, 'general', 0);
      
      const uploadedPath = response.optimizedVersions?.original || 
                           response.optimizedVersions?.large || 
                           Object.values(response.optimizedVersions || {})[0];
                           
      let pathString = uploadedPath;
      if (uploadedPath && typeof uploadedPath === 'object') {
        pathString = (uploadedPath as any).url || (uploadedPath as any).path || (uploadedPath as any).image_path || (uploadedPath as any).filename || null;
      }
      
      if (pathString && typeof pathString === 'string') {
        // If the backend returned a full URL, use it directly. Otherwise construct the full URL.
        let finalPath = pathString;
        if (!pathString.startsWith('http') && !pathString.includes('/')) {
            finalPath = `general/0/${pathString}`;
        }
        
        const finalUrl = finalPath.startsWith('http') 
          ? finalPath 
          : getFullUrl(finalPath);
          
        onSelect(finalUrl);
        onClose();
      } else if (response.url) {
        // Fallback to the predicted URL if optimizedVersions is missing
        const exactPath = `general/0/${response.url}`;
        onSelect(getFullUrl(exactPath));
        onClose();
      } else {
        await loadMedia(1);
        setActiveTab('library');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black bg-opacity-50 transition-opacity">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-11/12 max-w-screen-2xl h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Media Library
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white transition-colors p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 px-6">
          <button
            onClick={() => setActiveTab('library')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'library'
                ? 'border-brand-red text-brand-red'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            Media Library
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-brand-red text-brand-red'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            Upload New
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-gray-900">
          {activeTab === 'upload' ? (
            <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto">
              <div className="w-full bg-white dark:bg-gray-800 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-12 text-center transition-colors hover:border-brand-red">
                {uploading ? (
                  <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-red mb-4"></div>
                    <p className="text-gray-600 dark:text-gray-300 font-medium">Uploading your image...</p>
                    <p className="text-xs text-gray-400 mt-2">This may take a moment while we optimize the file.</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Upload a new image</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Select a file from your computer to add it to your library.</p>
                    
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept="image/*"
                      className="hidden"
                      id="media-upload"
                    />
                    <label
                      htmlFor="media-upload"
                      className="cursor-pointer inline-flex items-center px-6 py-3 border border-transparent shadow-sm text-base font-medium rounded-lg text-white bg-brand-red hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-red transition-colors"
                    >
                      Select File
                    </label>
                  </div>
                )}
              </div>
              {error && (
                <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-lg text-sm text-center w-full">
                  {error}
                </div>
              )}
            </div>
          ) : loading && files.length === 0 ? (
            <div className="flex justify-center items-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-red"></div>
            </div>
          ) : error ? (
            <div className="flex justify-center items-center h-full text-red-500">
              {error}
            </div>
          ) : files.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mb-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-lg font-medium">No media files found</p>
              <p className="text-sm">Upload images first to see them here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {files.map((file) => (
                <div
                  key={file.id}
                  onClick={() => handleSelect(file)}
                  className="group relative bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden cursor-pointer hover:border-brand-red hover:shadow-md transition-all duration-200 flex flex-col h-80"
                >
                  <div className="flex-1 w-full bg-gray-100 dark:bg-gray-700 relative overflow-hidden flex items-center justify-center">
                    {/* Checkered pattern background for transparent images */}
                    <div className="absolute inset-0 z-0" style={{
                      backgroundImage: 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAAXNSR0IArs4c6QAAACVJREFUKFNjZCASMDKgAn9J0f+J0oQyjNFEoG6mgf5JUX8/wRMAIjwKCW/m0/cAAAAASUVORK5CYII=")',
                      backgroundRepeat: 'repeat'
                    }}></div>
                    <img
                      src={getFullUrl(file.file_path)}
                      alt={file.original_filename}
                      className="w-full h-full object-contain relative z-10 transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-brand-red/10 opacity-0 group-hover:opacity-100 transition-opacity z-20 pointer-events-none"></div>
                  </div>
                  
                  <div className="p-3 bg-white dark:bg-gray-800 z-30">
                    <p className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate" title={file.original_filename}>
                      {file.original_filename}
                    </p>
                    <div className="flex justify-between items-center mt-1">
                      <p className="text-[10px] text-gray-500 capitalize">
                        {file.content_type_str}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {formatBytes(file.file_size)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer (Pagination) */}
        {activeTab === 'library' && totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex justify-between items-center">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default MediaSelectorModal;

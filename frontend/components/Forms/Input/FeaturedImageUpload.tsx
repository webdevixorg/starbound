import React, { useState, useRef, useCallback, useEffect } from 'react';
import NextImage from 'next/image';
import { Image, ImageFile } from '@/types/types';
import placeholderImage from '@/components/assets/images/image_placeholder.jpg';
import MediaSelectorModal from '@/components/Media/MediaSelectorModal';

interface FeaturedImageUploadProps {
  setSelectedFiles: React.Dispatch<React.SetStateAction<ImageFile[]>>;
  galleryImages: Image[];
  setGalleryImages: React.Dispatch<React.SetStateAction<Image[]>>;
  setDeletedImages: React.Dispatch<React.SetStateAction<Image[]>>;
}

const FeaturedImageUpload: React.FC<FeaturedImageUploadProps> = ({
  setSelectedFiles,
  galleryImages,
  setGalleryImages,
  setDeletedImages,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [featuredImage, setFeaturedImage] = useState<Image[]>([]);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);

  useEffect(() => {
    const featured = galleryImages.filter((image) => image.order === 1);
    setFeaturedImage(featured);
  }, [galleryImages]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files ? e.target.files[0] : null;
      if (file) {
        const imageFile: ImageFile = {
          file,
          order: 1,
          type: file.type,
          name: file.name,
        };
        setSelectedFiles([imageFile]);
        const imageUrl = URL.createObjectURL(file);
        const newImage: Image = {
          id: galleryImages.length, // Temporary ID for new image
          image_path: imageUrl,
          alt: file.name,
          order: 1,
          object_id: 0, // Temporary object_id for new image
        };
        setFeaturedImage([newImage]);
        setGalleryImages((prevImages) => [...prevImages, newImage]);
      }
    },
    [setSelectedFiles, setGalleryImages, galleryImages]
  );

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleRemoveImage = useCallback(() => {
    if (featuredImage.length > 0) {
      const imageToRemove = featuredImage[0];
      const updatedImages = galleryImages.filter(
        (image) => image.image_path !== imageToRemove.image_path
      );
      setGalleryImages(updatedImages);
      setDeletedImages((prevImages) => [
        ...prevImages,
        ...galleryImages.filter(
          (image) => image.image_path === imageToRemove.image_path
        ),
      ]);
      setFeaturedImage([]);
      setSelectedFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [
    featuredImage,
    galleryImages,
    setDeletedImages,
    setSelectedFiles,
  ]);

  const handleMediaSelect = useCallback((url: string) => {
    const newImage: Image = {
      id: galleryImages.length, // Temporary ID for new image
      image_path: url,
      alt: url.split('/').pop() || 'Media image',
      order: 1,
      object_id: 0, // Temporary object_id for new image
    };
    
    // Replace the current featured image
    if (featuredImage.length > 0) {
      handleRemoveImage();
    }
    
    setFeaturedImage([newImage]);
    setGalleryImages((prevImages) => {
      const filtered = prevImages.filter((img) => img.order !== 1);
      return [...filtered, newImage];
    });
  }, [galleryImages, featuredImage, handleRemoveImage, setGalleryImages]);

  return (
    <div>
      <div className="widget-content relative h-48">
        <NextImage
          src={featuredImage[0]?.image_path || placeholderImage}
          alt={featuredImage.length > 0 ? 'Selected' : 'Placeholder'}
          fill
          className="object-cover"
        />
      </div>
      <div className="widget-footer bg-gray-200">
        <div className="flex items-center justify-between text-lg font-semibold bg-gray-200 p-2">
          {featuredImage.length > 0 ? (
            <>
              <button
                type="button"
                onClick={handleClick}
                className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-1 px-2 focus:outline-none focus:shadow-outline"
              >
                Change
              </button>
              <button
                type="button"
                onClick={handleRemoveImage}
                className="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-2 focus:outline-none focus:shadow-outline"
              >
                Remove
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleClick}
              className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-1 px-4 focus:outline-none focus:shadow-outline"
            >
              Add Image
            </button>
          )}
        </div>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />
      
      <div className="flex justify-center mt-2 w-full">
        <button
          type="button"
          onClick={() => setIsMediaModalOpen(true)}
          className="text-sm text-blue-600 hover:text-blue-800 font-medium py-1 px-2 border border-blue-600 rounded w-full bg-white shadow-sm hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Browse Media Library
        </button>
      </div>

      <MediaSelectorModal
        isOpen={isMediaModalOpen}
        onClose={() => setIsMediaModalOpen(false)}
        onSelect={handleMediaSelect}
      />
    </div>
  );
};

export default FeaturedImageUpload;

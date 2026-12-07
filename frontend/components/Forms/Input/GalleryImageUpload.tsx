import React, { useRef, useCallback, useState } from 'react';
import NextImage from 'next/image';
import { Image, ImageFile } from '@/types/types';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { getPublicImageUrl } from '@/helpers/media';
import MediaSelectorModal from '@/components/Media/MediaSelectorModal';
import { fetchUrlImage } from '@/services/images';
import { toast } from 'react-toastify';

interface ImageUploadProps {
  setSelectedFiles: React.Dispatch<React.SetStateAction<ImageFile[]>>;
  galleryImages: Image[];
  setGalleryImages: React.Dispatch<React.SetStateAction<Image[]>>;
  setDeletedImages: React.Dispatch<React.SetStateAction<Image[]>>;
  contentType: string;
}

const ItemType = {
  IMAGE: 'image',
};

const DraggableImage: React.FC<{
  image: Image;
  index: number;
  moveImage: (dragIndex: number, hoverIndex: number) => void;
  handleRemoveImage: (index: number) => void;
  contentType: string;
}> = ({ image, index, moveImage, handleRemoveImage, contentType }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [, drop] = useDrop({
    accept: ItemType.IMAGE,
    hover(item: { index: number }) {
      if (!ref.current) {
        return;
      }
      const dragIndex = item.index;
      const hoverIndex = index;
      if (dragIndex === hoverIndex) {
        return;
      }
      moveImage(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
  });

  const [{ isDragging }, drag] = useDrag({
    type: ItemType.IMAGE,
    item: { index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  drag(drop(ref));

  return (
    <div
      ref={ref}
      className="relative h-full w-full cursor-pointer"
      style={{ opacity: isDragging ? 0.5 : 1 }}
    >
      <NextImage
        src={
          image.object_id === 0
            ? image.image_path
            : getPublicImageUrl(
                contentType,
                image.object_id,
                image.image_path
              )
        }
        alt={image.alt}
        sizes="(max-width: 640px) 100vw, 640px"
        fill
        className={
          contentType === 'products'
            ? 'object-contain p-1 rounded'
            : 'object-cover rounded'
        }
        priority={index === 0}
      />

      <button
        onClick={() => handleRemoveImage(index)}
        className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full w-6 h-6 flex items-center justify-center"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          className="w-4 h-4"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
};

const ImageUpload: React.FC<ImageUploadProps> = ({
  setSelectedFiles,
  galleryImages,
  setGalleryImages,
  setDeletedImages,
  contentType = 'posts', // Default content type, can be overridden
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);

  const createUniqueImageList = (images: Image[]) => {
    const uniqueImages = new Map<number, Image>();
    images.forEach((image) => {
      uniqueImages.set(image.id, image);
    });
    return Array.from(uniqueImages.values());
  };

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      const imageFiles: ImageFile[] = files.map((file, index) => ({
        file,
        order: galleryImages.length + index + 1, // Ensure unique order starting from the next available position
        type: file.type,
        name: file.name,
      }));
      setSelectedFiles((prevFiles) => [...prevFiles, ...imageFiles]);

      const newImages = files.map((file) => ({
        id: 0, // Temporary ID for new images
        image_path: URL.createObjectURL(file),
        alt: file.name,
        object_id: 0, // Temporary object_id for new images
        order: galleryImages.length + 1, // Ensure unique order starting from the next available position
      }));

      const combinedImages = [...galleryImages, ...newImages];
      const updatedImages = combinedImages.map((image, index) => ({
        ...image,
        order: index + 1, // Reassign order to be sequential starting from 1
      }));

      setGalleryImages(updatedImages);
    },
    [setSelectedFiles, setGalleryImages, galleryImages]
  );

  const handleMediaSelect = useCallback((url: string) => {
    const newImage: Image = {
      id: galleryImages.length, // Temporary ID for new image
      image_path: url,
      alt: url.split('/').pop() || 'Media image',
      object_id: 0, // Temporary object_id for new image
      order: galleryImages.length + 1,
    };

    setGalleryImages((prevImages) => [...prevImages, newImage]);
  }, [galleryImages.length, setGalleryImages]);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFetchUrl = useCallback(async () => {
    const url = window.prompt("Enter image URL to fetch and process:");
    if (!url) return;
    
    setIsFetchingUrl(true);
    try {
      const { file, image_path } = await fetchUrlImage(url);
      
      const imageFile: ImageFile = {
        file,
        order: galleryImages.length + 1,
        type: file.type,
        name: file.name,
      };
      setSelectedFiles((prevFiles) => [...prevFiles, imageFile]);

      const newImage: Image = {
        id: 0, 
        image_path,
        alt: file.name,
        object_id: 0, 
        order: galleryImages.length + 1,
      };

      setGalleryImages((prevImages) => {
        const combinedImages = [...prevImages, newImage];
        return combinedImages.map((image, index) => ({
          ...image,
          order: index + 1, 
        }));
      });
      
      toast.success("Image fetched and processed successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch image from URL");
    } finally {
      setIsFetchingUrl(false);
    }
  }, [galleryImages.length, setGalleryImages, setSelectedFiles]);

  const handleRemoveImageInternal = useCallback(
    (index: number) => {
      const imageToRemove = galleryImages[index];
      const updatedImages = galleryImages
        .filter((_, i) => i !== index)
        .map((image, idx) => ({
          ...image,
          order: idx + 1, // Reassign order to be sequential starting from 1
        }));
      setGalleryImages(createUniqueImageList(updatedImages));
      setDeletedImages((prevImages) => {
        const newDeletedImages = [...prevImages, imageToRemove];
        return newDeletedImages;
      });
    },
    [galleryImages, setGalleryImages, setDeletedImages]
  );

  const moveImage = useCallback(
    (dragIndex: number, hoverIndex: number) => {
      const dragImage = galleryImages[dragIndex];
      const updatedImages = [...galleryImages];
      updatedImages.splice(dragIndex, 1);
      updatedImages.splice(hoverIndex, 0, dragImage);

      // Update the order property based on the new position
      const reorderedImages = updatedImages.map((image, index) => ({
        ...image,
        order: index + 1,
      }));

      setGalleryImages(reorderedImages);
    },
    [galleryImages, setGalleryImages]
  );

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="widget-content">
        <div className="grid grid-cols-2 gap-3">
          {galleryImages
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((image, index) => (
              <div
                key={index}
                className="aspect-square border border-dashed border-gray-300 flex items-center justify-center cursor-pointer rounded bg-gray-50 hover:bg-gray-100 transition"
              >
                <DraggableImage
                  index={index}
                  image={image}
                  moveImage={moveImage}
                  handleRemoveImage={handleRemoveImageInternal}
                  contentType={`${contentType}s`} // Adjust contentType as needed
                />
              </div>
            ))}
          <div
            className="aspect-square  border border-dashed border-gray-300 flex items-center justify-center cursor-pointer rounded bg-gray-50 hover:bg-gray-100 transition"
            onClick={handleClick}
          >
            <span className="text-gray-400 text-4xl font-bold select-none">
              +
            </span>
          </div>
          <div
            className="aspect-square border border-dashed border-blue-300 flex flex-col items-center justify-center cursor-pointer rounded bg-blue-50 hover:bg-blue-100 transition"
            onClick={() => setIsMediaModalOpen(true)}
            title="Browse Media Library"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-xs font-medium text-blue-600">Library</span>
          </div>
          <div
            className={`aspect-square border border-dashed border-orange-300 flex flex-col items-center justify-center cursor-pointer rounded bg-orange-50 hover:bg-orange-100 transition ${isFetchingUrl ? 'opacity-50 cursor-not-allowed' : ''}`}
            onClick={!isFetchingUrl ? handleFetchUrl : undefined}
            title="Fetch Image from URL"
          >
            {isFetchingUrl ? (
              <svg className="animate-spin h-8 w-8 text-orange-400 mb-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-orange-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            )}
            <span className="text-xs font-medium text-orange-600">{isFetchingUrl ? 'Fetching...' : 'URL Fetch'}</span>
          </div>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          multiple
        />
        {contentType === 'product' && (
          <p className="mt-2.5 text-xs text-gray-500 leading-relaxed">
            Auto-optimized on upload to 1000×1000 WebP (600×600 card, 200×200 thumb). Images not 1000×1000 are centered on white to match 1000×1000.
          </p>
        )}
      </div>

      <MediaSelectorModal
        isOpen={isMediaModalOpen}
        onClose={() => setIsMediaModalOpen(false)}
        onSelect={handleMediaSelect}
      />
    </DndProvider>
  );
};

export default ImageUpload;

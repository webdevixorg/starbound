import React, { useState } from 'react';
import SafeImage from '@/components/UI/SafeImage';

interface ProductImage {
  id: number;
  order: number;
  image_path: string;
}

interface Product {
  id: number;
  title: string;
  images: ProductImage[];
}

interface ProductGalleryProps {
  product: Product;
}

const ProductGallery: React.FC<ProductGalleryProps> = ({ product }) => {
  const [selectedImage, setSelectedImage] = useState<ProductImage | null>(
    product.images.find((image) => image.order === 1) ||
      product.images[0] ||
      null
  );
  const [fadeIn, setFadeIn] = useState(true);

  const handleThumbnailClick = (image: ProductImage) => {
    setFadeIn(false);
    setTimeout(() => {
      setSelectedImage(image);
      setFadeIn(true);
    }, 100); // Short delay for fade-out before fade-in
  };

  const sortedImages = [...product.images].sort((a, b) => a.order - b.order);
  const hasMultipleImages = sortedImages.length > 1;

  return (
    <div className="product-gallery flex flex-col-reverse md:flex-row h-full">
      {/* Thumbnail Tiles (Vertical on desktop, horizontal on mobile; shown when >1 image) */}
      {hasMultipleImages && (
        <div className="thumbnail-gallery flex md:flex-col gap-2.5 overflow-auto shrink-0 p-3 md:py-3 md:pl-3 md:pr-2 border-t md:border-t-0 md:border-r border-[#E8EEF5] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {sortedImages.map((image, index) => {
            const isSelected = selectedImage && selectedImage.id === image.id;
            return (
              <div
                key={`image-${image.order}-${index}`}
                className={`thumbnail-item relative cursor-pointer transition-all duration-300 w-16 h-16 md:h-20 md:w-20 shrink-0 rounded-lg overflow-hidden ${
                  isSelected
                    ? 'ring-2 ring-[#ff003eeb] opacity-100'
                    : 'ring-1 ring-gray-200 hover:ring-black/40 opacity-75 hover:opacity-100'
                }`}
                onClick={() => handleThumbnailClick(image)}
              >
                <div className="relative w-full h-full bg-white flex items-center justify-center">
                  {image.image_path.toLowerCase().match(/\.(mp4|webm)$/) ? (
                    <>
                      <video
                        className="w-full h-full object-cover"
                        src={image.image_path}
                        muted
                        loop
                        playsInline
                        autoPlay
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                        <span className="bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider backdrop-blur-sm">
                          360&deg;
                        </span>
                      </div>
                    </>
                  ) : (
                    <SafeImage
                      className="w-full h-full object-cover"
                      imagePath={image.image_path}
                      contentType="products"
                      contentId={product.id}
                      optimizedSize="thumb"
                      alt={`${product.title} - Thumbnail ${image.order}`}
                      fill
                      sizes="80px"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Large Main Image — zero padding/margin edge-to-edge */}
      {selectedImage && (
        <div className="main-image relative w-full aspect-square md:aspect-auto md:h-[540px] block flex-grow bg-white overflow-hidden group">
          <div
            className={`relative w-full h-full transition-opacity duration-300 flex items-center justify-center ${
              fadeIn ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {selectedImage.image_path.toLowerCase().match(/\.(mp4|webm)$/) ? (
              <video
                className="w-full h-full object-cover cursor-grab active:cursor-grabbing"
                src={selectedImage.image_path}
                muted
                loop
                playsInline
                autoPlay
              />
            ) : (
              <SafeImage
                alt={product.title}
                className="object-contain"
                imagePath={selectedImage.image_path}
                contentType="products"
                contentId={product.id}
                optimizedSize="full"
                fill={true}
                sizes="(max-width: 768px) 100vw, 50vw"
                priority={true}
              />
            )}
          </div>
          
          {/* Zoom icon */}
          <div className="absolute bottom-4 right-4 bg-white/80 backdrop-blur-md border border-white/50 text-gray-700 w-10 h-10 flex items-center justify-center rounded-full hover:bg-white hover:text-[#C2002F] hover:shadow-lg hover:scale-110 cursor-pointer transition-all duration-300 shadow-md opacity-0 group-hover:opacity-100 translate-y-4 group-hover:translate-y-0 z-10">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path></svg>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductGallery;

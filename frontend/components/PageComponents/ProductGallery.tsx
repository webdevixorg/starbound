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

  return (
    <div className="product-gallery flex flex-col-reverse md:flex-row gap-4">
      {/* Thumbnail Tiles (Vertical on desktop, horizontal on mobile) */}
      <div className="thumbnail-gallery flex md:flex-col gap-3 overflow-auto shrink-0 mt-4 md:mt-0 p-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {product.images
          .sort((a, b) => a.order - b.order)
          .map((image, index) => {
            const isSelected = selectedImage && selectedImage.id === image.id;
            return (
              <div
                key={`image-${image.order}-${index}`}
                className={`thumbnail-item relative cursor-pointer transition-all duration-300 w-20 h-20 md:h-24 md:w-24 shrink-0 rounded-xl overflow-hidden ${
                  isSelected
                    ? 'ring-1 ring-black shadow-md scale-100 opacity-100'
                    : 'ring-1 ring-gray-200 hover:ring-black/40 hover:scale-[1.03] opacity-70 hover:opacity-100'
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
                      className="w-full h-full object-contain p-1"
                      imagePath={image.image_path}
                      contentType="products"
                      contentId={product.id}
                      optimizedSize="thumb"
                      alt={`${product.title} - Thumbnail ${image.order}`}
                      fill
                      sizes="96px"
                    />
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Large Main Image */}
      {selectedImage && (
        <div className="main-image relative w-full h-[400px] md:h-[550px] block flex-grow bg-white rounded-2xl md:rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden group">
          <div
            className={`relative w-full h-full transition-opacity duration-300 flex items-center justify-center ${
              fadeIn ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {selectedImage.image_path.toLowerCase().match(/\.(mp4|webm)$/) ? (
              <video
                className="w-full h-full object-contain p-2 cursor-grab active:cursor-grabbing"
                src={selectedImage.image_path}
                muted
                loop
                playsInline
                autoPlay
              />
            ) : (
              <SafeImage
                alt={product.title}
                className="object-contain p-2"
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
          <div className="absolute bottom-6 right-6 bg-white/80 backdrop-blur-md border border-white/50 text-gray-700 w-12 h-12 flex items-center justify-center rounded-full hover:bg-white hover:text-[#e05c0b] hover:shadow-lg hover:scale-110 cursor-pointer transition-all duration-300 shadow-md opacity-0 group-hover:opacity-100 translate-y-4 group-hover:translate-y-0 z-10">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path></svg>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductGallery;

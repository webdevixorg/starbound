import React, { useState } from 'react';
import SafeImage from '@/components/UI/SafeImage';
import { getPublicImageUrl } from '@/helpers/media';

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
                className={`thumbnail-item relative border cursor-pointer transition-colors w-20 h-20 md:h-24 md:w-24 shrink-0 ${
                  isSelected
                    ? 'border-black'
                    : 'border-gray-200 hover:border-gray-400'
                }`}
                onClick={() => handleThumbnailClick(image)}
              >
                <div className="relative w-full h-full bg-white">
                  <SafeImage
                    className="w-full h-full object-cover p-0.5"
                    images={[
                      {
                        image_path: image.image_path.startsWith('http')
                          ? image.image_path
                          : getPublicImageUrl(
                              'products',
                              product.id,
                              image.image_path.replace('_full.webp', '_thumb.webp')
                            ),
                      },
                    ]}
                    alt={`${product.title} - Thumbnail ${image.order}`}
                    fill
                  />
                </div>
              </div>
            );
          })}
      </div>

      {/* Large Main Image */}
      {selectedImage && (
        <div className="main-image relative w-full h-[400px] md:h-[550px] block flex-grow bg-white border border-gray-200 group">
          <div
            className={`w-full h-full transition-opacity duration-300 ${
              fadeIn ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <SafeImage
              alt={product.title}
              className="object-contain p-2"
              images={[
                {
                  image_path: selectedImage.image_path.startsWith('http')
                    ? selectedImage.image_path
                    : getPublicImageUrl(
                        'products',
                        product.id,
                        selectedImage.image_path
                      ),
                },
              ]}
              fill={true}
              priority={true} // Add priority for LCP optimization
            />
          </div>
          
          {/* Zoom icon usually seen on Prestashop */}
          <div className="absolute bottom-4 right-4 bg-white border border-gray-200 text-gray-500 w-10 h-10 flex items-center justify-center rounded-sm hover:text-black hover:border-black cursor-pointer transition-colors shadow-sm opacity-0 group-hover:opacity-100">
             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path></svg>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductGallery;

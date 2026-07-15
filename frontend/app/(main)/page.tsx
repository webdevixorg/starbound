// app/(main)/page.tsx
import React from 'react';

import HeroSlider from '@/components/PageComponents/HeroSlider';
import PostSlider from '@/components/PageComponents/PostSlider';
import CategoryPostGrid from '@/components/PageComponents/CategoryPostGrid';
import PostListWithSidebar from '@/components/PageComponents/PostListWithSidebar';
import ProductGridSection from '@/components/PageComponents/ProductGridSection';
import AdSection from '@/components/PageComponents/AdSection';
import AdvancedProductSection from '@/components/PageComponents/AdvancedProductSection';
import BannerPosts from '@/components/PageComponents/BannerPosts';
import HeroFeaturedGrid from '@/components/PageComponents/HeroFeaturedGrid';

const HomePage: React.FC = () => {
  return (
    <div className="bg-white flex flex-col gap-12 md:gap-20 pb-20">
      {/* 1. Hero Banner Slider (Full-Width) */}
      <HeroSlider />

      {/* 2. Hero Featured Grid (Latest Stories) */}
      <section className="w-full">
        <HeroFeaturedGrid filter="latest" count={5} />
      </section>

      {/* 3. Advanced Product Spotlight */}
      <section className="w-full bg-gray-50/30 py-4">
        <AdvancedProductSection categoryId={91} count={6} />
      </section>

      {/* 4. Featured Product Grid */}
      <section className="w-full">
        <div className="container mx-auto px-4">
          <ProductGridSection filter="latest" count={4} />
        </div>
      </section>

      {/* 5. Promotional Banners */}
      <section className="w-full bg-gray-50/30 py-4">
        <BannerPosts
          categoryId={91}
          count={3}
          bannerImage="/images/banner/hot-3.png"
        />
      </section>

      {/* 6. Automotive Tech Stories */}
      <section className="w-full">
        <CategoryPostGrid categoryId={91} count={4} title="Automotive Tech" />
      </section>

      {/* 7. Promotional Advertisement Banner */}
      <section className="w-full">
        <AdSection
          imageUrl="/images/ads/ad-1.png"
          altText="Promotional Ad"
          linkHref="#"
          title="Experience the Future of Automotive"
          description="Discover cutting-edge technology and exclusive offers."
        />
      </section>

      {/* 8. How-To Guides (List with Sidebar) */}
      <section className="w-full">
        <PostListWithSidebar categoryId={89} count={4} title="How-To Guides" />
      </section>

      {/* 9. Motorsports & Culture Grid */}
      <section className="w-full bg-gray-50/30 py-12">
        <CategoryPostGrid
          categoryId={94}
          count={4}
          title="Motorsports & Culture"
        />
      </section>

      {/* 10. News & Updates Slider */}
      <section className="w-full">
        <PostSlider categoryId={90} count={4} title="News & Updates" />
      </section>
    </div>
  );
};

export default HomePage;

import React from 'react';
import Link from 'next/link';
import { DEFAULT_HERO_SLIDES } from '@/helpers/homepageCustomization';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Curated Collections | Starbound',
  description: 'Explore our curated collections of premium automotive parts and accessories.',
};

export default function ListsPage() {
  return (
    <main className="w-full bg-[#f8f9fa] min-h-screen py-16 font-sans">
      <div className="container mx-auto px-4 max-w-6xl">
        <header className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-black uppercase text-gray-900 tracking-tight mb-4">
            Curated Collections
          </h1>
          <p className="text-gray-600 text-lg max-w-2xl mx-auto font-medium">
            Discover our handpicked selections. Whether you're looking for the newest arrivals or our most loved items, we have something for every automotive enthusiast.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {DEFAULT_HERO_SLIDES.map((slide, index) => (
            <article 
              key={index}
              className="group relative rounded-[2rem] overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-500 bg-white border border-gray-100 flex flex-col h-full transform hover:-translate-y-2"
            >
              {/* Image Section */}
              <div className="relative h-72 w-full overflow-hidden bg-gray-900">
                <img loading="lazy"
                  src={slide.image || '/images/placeholder.jpg'}
                  alt={slide.title.replace('\n', ' ')}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                
                {/* Badge */}
                <div className="absolute top-6 left-6 z-10">
                  <span className={`font-black uppercase text-xs tracking-widest px-4 py-1.5 rounded-full shadow-lg ${slide.invertBadge ? 'text-white bg-[#e05c0b]' : 'text-[#e05c0b] bg-white'}`}>
                    {slide.badge}
                  </span>
                </div>
              </div>

              {/* Content Section */}
              <div className="p-8 flex flex-col flex-grow relative z-10 -mt-12 bg-white rounded-t-[2rem] shadow-[0_-10px_30px_rgba(0,0,0,0.1)]">
                <h2 className="text-2xl font-black uppercase text-gray-900 leading-tight mb-3 whitespace-pre-line">
                  {slide.title}
                </h2>
                <p className="text-gray-600 font-medium mb-8 flex-grow">
                  {slide.description}
                </p>
                
                <Link
                  href={slide.link || '/shop'}
                  className="inline-flex items-center justify-center w-full bg-gray-50 hover:bg-[#e05c0b] text-gray-900 hover:text-white font-extrabold uppercase text-sm tracking-wider px-6 py-4 rounded-xl transition-colors duration-300 border border-gray-200 hover:border-transparent group/btn"
                  aria-label={`Shop ${slide.badge} collection`}
                >
                  {slide.ctaText}
                  <svg 
                    className="w-5 h-5 ml-2 transform group-hover/btn:translate-x-1 transition-transform" 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </Link>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}

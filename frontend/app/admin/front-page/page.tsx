'use client';

import React, { useState, useEffect } from 'react';
import {
  getHomepageCustomization,
  buildHomepageView,
  saveHomepageCustomization,
  HeroSlide,
  RightBanner,
} from '@/helpers/homepageCustomization';
import { uploadImage } from '@/services/images';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

export default function FrontPageSettings() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [rightBanners, setRightBanners] = useState<RightBanner[]>([
    { title: '', subtitle: '', link: '', image: '' },
    { title: '', subtitle: '', link: '', image: '' },
  ]);
  const [dealProductId, setDealProductId] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const customization = getHomepageCustomization();
    const view = buildHomepageView(customization);
    setSlides(view.heroSlides);
    setRightBanners(customization.rightBanners || [
      { title: '', subtitle: '', link: '', image: '' },
      { title: '', subtitle: '', link: '', image: '' },
    ]);
    setDealProductId(customization.dealProductId ? String(customization.dealProductId) : '');
  }, []);

  const handleSlideChange = (index: number, field: keyof HeroSlide, value: any) => {
    const newSlides = [...slides];
    newSlides[index] = { ...newSlides[index], [field]: value };
    setSlides(newSlides);
  };

  const handleRightBannerChange = (index: number, field: keyof RightBanner, value: string) => {
    const newBanners = [...rightBanners];
    newBanners[index] = { ...newBanners[index], [field]: value };
    setRightBanners(newBanners);
  };

  const handleSave = () => {
    setIsSaving(true);
    setMessage(null);
    try {
      saveHomepageCustomization({
        dealProductId: dealProductId ? parseInt(dealProductId, 10) : null,
        heroSlides: slides,
        rightBanners: rightBanners as [RightBanner, RightBanner],
      });
      setMessage({ type: 'success', text: 'Front page settings saved successfully!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings.' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleImageUpload = async (index: number, target: 'slide' | 'rightBanner', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadId = target === 'slide' ? index : index + 100;
    setUploadingIndex(uploadId);
    try {
      const response = await uploadImage(file, `banner-${Date.now()}`, 'banner', 0);
      
      const baseUrl = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL || 'https://aoietcpdxtssvenorbqi.supabase.co/storage/v1/object/public/starbound-media';
      const fullUrl = `${baseUrl}/banners/0/${response.url}`;
      
      if (target === 'slide') {
        handleSlideChange(index, 'image', fullUrl);
      } else {
        handleRightBannerChange(index, 'image', fullUrl);
      }
      setMessage({ type: 'success', text: 'Image uploaded successfully!' });
    } catch (error) {
      console.error('Upload failed:', error);
      setMessage({ type: 'error', text: 'Failed to upload image.' });
    } finally {
      setUploadingIndex(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleAddSlide = () => {
    setSlides([
      ...slides,
      {
        badge: 'New',
        title: 'New Slide',
        description: 'Description here',
        ctaText: 'Shop Now',
        link: '/shop',
        image: '',
        invertBadge: false,
      },
    ]);
  };

  const handleRemoveSlide = (index: number) => {
    const newSlides = slides.filter((_, i) => i !== index);
    setSlides(newSlides);
  };

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20 font-sans">
      {/* Sticky Header with Glassmorphism */}
      <div className="sticky top-0 z-50 backdrop-blur-md bg-white/80 border-b border-gray-200/60 shadow-sm transition-all duration-300">
        <div className="mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent flex items-center gap-2">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
              </svg>
              Front Page Setup
            </h1>
            <p className="text-sm text-gray-500 mt-1">Design and configure the homepage layout dynamically.</p>
          </div>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`relative inline-flex items-center justify-center px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-md transition-all duration-300 overflow-hidden ${
              isSaving ? 'bg-indigo-400 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 hover:shadow-lg hover:-translate-y-0.5'
            }`}
          >
            {isSaving ? (
              <div className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Saving...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                Save Changes
              </div>
            )}
          </button>
        </div>
      </div>

      <div className="mx-auto px-6 mt-8 space-y-10">
        
        {/* Messages */}
        <div className={`transition-all duration-500 transform ${message ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-4 opacity-0 scale-95 pointer-events-none'}`}>
          {message && (
            <div className={`p-4 rounded-xl border flex items-center gap-3 shadow-sm ${
              message.type === 'success' ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800' : 'bg-red-50/80 border-red-200 text-red-800'
            }`}>
              {message.type === 'success' ? (
                <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              ) : (
                <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              )}
              <p className="font-medium">{message.text}</p>
            </div>
          )}
        </div>

        {/* Deal of the Week */}
        <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Deal of the Week</h2>
              <p className="text-sm text-gray-500">Highlight a special product on the homepage.</p>
            </div>
          </div>
          
          <div className="max-w-xl">
            <div className="relative group">
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Featured Product ID</label>
              <div className="relative flex items-center">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                  </svg>
                </div>
                <input
                  type="number"
                  value={dealProductId}
                  onChange={(e) => setDealProductId(e.target.value)}
                  placeholder="e.g. 123"
                  className="w-full pl-11 pr-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 text-gray-800 font-medium placeholder:font-normal"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2 ml-1 flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Leave blank to automatically use the first trending product.
              </p>
            </div>
          </div>
        </section>

        {/* Hero Slides */}
        <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L28 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Hero Carousel Slides</h2>
                <p className="text-sm text-gray-500">Configure the main promotional banners.</p>
              </div>
            </div>
            <button
              onClick={handleAddSlide}
              className="group flex items-center gap-2 text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-5 py-2.5 rounded-xl font-semibold transition-all duration-300 hover:shadow-sm"
            >
              <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
              Add New Slide
            </button>
          </div>

          <div className="space-y-6">
            {slides.map((slide, index) => (
              <div key={index} className="group relative border border-gray-100 rounded-2xl p-6 bg-gradient-to-br from-gray-50/50 to-white hover:border-indigo-100 hover:shadow-lg hover:shadow-indigo-50/50 transition-all duration-300">
                <div className="absolute -top-3 -left-3 w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-md border-4 border-white">
                  {index + 1}
                </div>
                
                <button
                  onClick={() => handleRemoveSlide(index)}
                  className="absolute top-4 right-4 text-gray-300 hover:text-red-500 hover:bg-red-50 p-2 rounded-xl transition-all duration-300 opacity-0 group-hover:opacity-100 focus:opacity-100"
                  title="Remove Slide"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
                
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-2">
                  <div className="lg:col-span-7 space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Badge Text</label>
                        <input
                          type="text"
                          value={slide.badge}
                          onChange={(e) => handleSlideChange(index, 'badge', e.target.value)}
                          placeholder="e.g. NEW ARRIVALS"
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300"
                        />
                      </div>
                      <div className="flex items-center mt-6">
                        <label className="flex items-center cursor-pointer group/toggle p-2 rounded-lg hover:bg-gray-100/80 transition-colors w-full">
                          <div className="relative">
                            <input
                              type="checkbox"
                              checked={slide.invertBadge || false}
                              onChange={(e) => handleSlideChange(index, 'invertBadge', e.target.checked)}
                              className="sr-only"
                            />
                            <div className={`block w-10 h-6 rounded-full transition-colors duration-300 ${slide.invertBadge ? 'bg-indigo-500' : 'bg-gray-300'}`}></div>
                            <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform duration-300 ${slide.invertBadge ? 'transform translate-x-4' : ''}`}></div>
                          </div>
                          <span className="ml-3 text-sm font-medium text-gray-700 group-hover/toggle:text-gray-900 transition-colors">Invert Colors</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Main Title</label>
                      <textarea
                        value={slide.title}
                        onChange={(e) => handleSlideChange(index, 'title', e.target.value)}
                        placeholder="Main headline..."
                        rows={2}
                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none resize-none transition-all duration-300 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Sub-description</label>
                      <input
                        type="text"
                        value={slide.description}
                        onChange={(e) => handleSlideChange(index, 'description', e.target.value)}
                        placeholder="Short descriptive text"
                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Button Text</label>
                        <input
                          type="text"
                          value={slide.ctaText}
                          onChange={(e) => handleSlideChange(index, 'ctaText', e.target.value)}
                          placeholder="e.g. Shop Now"
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Button Link</label>
                        <input
                          type="text"
                          value={slide.link}
                          onChange={(e) => handleSlideChange(index, 'link', e.target.value)}
                          placeholder="e.g. /category/new"
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 text-indigo-600"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex flex-col justify-start">
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Slide Image</label>
                    <div className="group/upload relative w-full aspect-video md:aspect-[4/3] lg:aspect-auto lg:h-[280px] rounded-2xl overflow-hidden border-2 border-dashed border-gray-200 bg-gray-50/80 hover:bg-indigo-50/30 hover:border-indigo-300 transition-all duration-300 flex flex-col items-center justify-center cursor-pointer">
                      
                      {slide.image ? (
                        <>
                          <img src={slide.image} alt="Preview" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/upload:scale-105" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/upload:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                            <span className="text-white font-medium bg-black/30 backdrop-blur-sm px-4 py-2 rounded-xl flex items-center gap-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                              Change Image
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-center p-6 text-gray-400 group-hover/upload:text-indigo-500 transition-colors">
                          <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L28 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          <p className="text-sm font-medium">Click to upload image</p>
                          <p className="text-xs mt-1 opacity-75">Recommended: 1920x800px (WebP/JPG)</p>
                        </div>
                      )}

                      {uploadingIndex === index && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-10">
                          <svg className="animate-spin h-8 w-8 text-indigo-600 mb-2" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span className="text-indigo-800 font-medium text-sm">Uploading...</span>
                        </div>
                      )}

                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(index, 'slide', e)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                        disabled={uploadingIndex === index}
                      />
                    </div>
                    
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={slide.image}
                          onChange={(e) => handleSlideChange(index, 'image', e.target.value)}
                          placeholder="Or paste image URL here..."
                          className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-gray-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            
            {slides.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4 text-gray-400">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L28 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </div>
                <h3 className="text-lg font-bold text-gray-700">No Hero Slides</h3>
                <p className="text-sm text-gray-500 mt-1 mb-6 text-center max-w-sm">You currently don't have any promotional slides on your homepage. Add your first slide to engage visitors.</p>
                <button onClick={handleAddSlide} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors shadow-sm">
                  Create First Slide
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Side Banners */}
        <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Featured Grid Banners</h2>
              <p className="text-sm text-gray-500">Configure the two fixed banners next to the hero slider.</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {rightBanners.map((banner, index) => (
              <div key={index} className="border border-gray-100 rounded-2xl p-6 bg-gradient-to-br from-gray-50/50 to-white hover:border-purple-100 hover:shadow-lg hover:shadow-purple-50/50 transition-all duration-300 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-purple-100 to-transparent opacity-50 -z-10 rounded-bl-3xl transform translate-x-12 -translate-y-12 group-hover:translate-x-0 group-hover:translate-y-0 transition-transform duration-500"></div>
                
                <h3 className="font-bold text-gray-800 mb-5 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-500 inline-block"></span>
                  {index === 0 ? 'Top Featured Banner' : 'Bottom Featured Banner'}
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Title (HTML Supported)</label>
                    <textarea
                      value={banner.title}
                      onChange={(e) => handleRightBannerChange(index, 'title', e.target.value)}
                      placeholder="e.g. Special<br/>Collection"
                      rows={2}
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none resize-none transition-all duration-300"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Subtitle</label>
                      <input
                        type="text"
                        value={banner.subtitle}
                        onChange={(e) => handleRightBannerChange(index, 'subtitle', e.target.value)}
                        placeholder="e.g. Save 20%"
                        className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all duration-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Destination URL</label>
                      <input
                        type="text"
                        value={banner.link}
                        onChange={(e) => handleRightBannerChange(index, 'link', e.target.value)}
                        placeholder="e.g. /shop"
                        className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all duration-300 text-purple-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1 mt-2">Background Image</label>
                    
                    <div className="group/upload relative w-full h-40 rounded-xl overflow-hidden border-2 border-dashed border-gray-200 bg-gray-50/80 hover:bg-purple-50/30 hover:border-purple-300 transition-all duration-300 flex flex-col items-center justify-center cursor-pointer">
                      
                      {banner.image ? (
                        <>
                          <img src={banner.image} alt="Banner Preview" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/upload:scale-105" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/upload:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                            <span className="text-white font-medium bg-black/30 backdrop-blur-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-sm">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
                              Replace Image
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-center p-4 text-gray-400 group-hover/upload:text-purple-500 transition-colors">
                          <svg className="w-8 h-8 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L28 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          <p className="text-sm font-medium">Click to upload</p>
                        </div>
                      )}

                      {uploadingIndex === index + 100 && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-10">
                          <svg className="animate-spin h-6 w-6 text-purple-600 mb-1" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span className="text-purple-800 font-medium text-xs">Uploading...</span>
                        </div>
                      )}

                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(index, 'rightBanner', e)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                        disabled={uploadingIndex === index + 100}
                      />
                    </div>
                    
                    <div className="mt-2">
                      <input
                        type="text"
                        value={banner.image}
                        onChange={(e) => handleRightBannerChange(index, 'image', e.target.value)}
                        placeholder="Or paste image URL here..."
                        className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all text-gray-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

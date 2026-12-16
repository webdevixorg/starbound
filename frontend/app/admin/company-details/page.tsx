'use client';

import React, { useState, useEffect, useRef } from 'react';
import NextImage from 'next/image';
import { siteSettings } from '@/config/siteSettings';
import { fetchSiteSettings, updateSiteSettings } from '@/services/apiSiteSettings';
import { toast } from 'react-toastify';
import { uploadImage } from '@/services/images';
import { NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL } from '@/utils/env';

export default function CompanyDetails() {
  const [company, setCompany] = useState(siteSettings.company);
  const [socials, setSocials] = useState(siteSettings.socials);
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data.company_details && Object.keys(data.company_details).length > 0) {
          setCompany(data.company_details as any);
          if (data.company_details.logo_url) {
            setLogoUrl(data.company_details.logo_url);
            setLogoPreview(data.company_details.logo_url);
          }
        }
        if (data.social_links && Object.keys(data.social_links).length > 0) {
          setSocials(data.social_links as any);
        }
      } catch (err) {
        console.error('Failed to load settings from API, using static defaults', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);
  


  const handleCompanyChange = (field: keyof typeof siteSettings.company, value: string) => {
    setCompany({ ...company, [field]: value });
  };

  const handleSocialChange = (field: keyof typeof siteSettings.socials, value: string) => {
    setSocials({ ...socials, [field]: value });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show local preview immediately
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    setIsUploadingLogo(true);
    try {
      // Use the existing uploadImage service which calls /images/optimize/
      const result = await uploadImage(file, file.name, 'general', 0);

      // Build the full public Supabase URL from the returned filename
      const baseUrl = NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL?.replace(/\/$/, '');
      const fullUrl = `${baseUrl}/general/0/${result.url}`;

      setLogoUrl(fullUrl);
      setLogoPreview(fullUrl);
      toast.success('Logo uploaded! Click Save Changes to apply.');
    } catch (err) {
      console.error(err);
      toast.error('Logo upload failed. Please try again.');
      setLogoPreview(logoUrl); // revert preview
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      const token = localStorage.getItem('access_token') || '';
      await updateSiteSettings({
        company_details: { ...company, logo_url: logoUrl },
        social_links: socials
      }, token);
      
      toast.success('Company details saved successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to save company details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20 font-sans">
      {/* Sticky Header */}
      <div className="sticky top-0 z-50 backdrop-blur-md bg-white/80 border-b border-gray-200/60 shadow-sm transition-all duration-300">
        <div className="mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent flex items-center gap-2">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              Company Details
            </h1>
            <p className="text-sm text-gray-500 mt-1">Manage global company information and social media profiles.</p>
          </div>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`relative inline-flex items-center justify-center px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-md transition-all duration-300 overflow-hidden ${
              isSaving ? 'bg-blue-400 cursor-not-allowed' : 'bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-blue-500 hover:to-indigo-500 hover:shadow-lg hover:-translate-y-0.5'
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

      <div className="mx-auto mt-8 space-y-8">

        {/* Logo Upload Section */}
        <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Site Logo</h2>
              <p className="text-sm text-gray-500">Upload your site logo displayed in the header.</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-8">
            {/* Preview */}
            <div className="flex-shrink-0 w-48 h-24 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden relative">
              {logoPreview ? (
                <NextImage
                  src={logoPreview}
                  alt="Logo preview"
                  fill
                  className="object-contain p-3"
                  unoptimized
                  key={logoPreview}
                />
              ) : (
                <div className="text-center">
                  <svg className="w-8 h-8 text-gray-300 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-xs text-gray-400">No logo</p>
                </div>
              )}
            </div>

            {/* Upload controls */}
            <div className="flex-1 space-y-3">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
                id="logo-upload-input"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                disabled={isUploadingLogo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff003eeb] text-white text-sm font-semibold hover:bg-[#C2002F] transition-colors disabled:opacity-60"
              >
                {isUploadingLogo ? (
                  <>
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Uploading...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload New Logo
                  </>
                )}
              </button>
              <p className="text-xs text-gray-500">Recommended: PNG or SVG with transparent background. Max 2MB.</p>
              {logoUrl && (
                <p className="text-xs text-gray-400 truncate max-w-xs">Current: {logoUrl.split('/').pop()}</p>
              )}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          
          {/* General Information Section */}
          <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">General Information</h2>
                <p className="text-sm text-gray-500">Basic details about your store.</p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Company Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={company.name}
                    onChange={(e) => handleCompanyChange('name', e.target.value)}
                    className="w-full pl-11 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300 font-medium"
                    placeholder="e.g. Acme Corporation"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Company Description</label>
                <textarea
                  value={company.description}
                  onChange={(e) => handleCompanyChange('description', e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none resize-none transition-all duration-300"
                  placeholder="A brief description of your company..."
                />
                <p className="text-xs text-gray-500 mt-2 ml-1">This appears in the footer and SEO metadata.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Top Bar Announcement</label>
                <textarea
                  value={(company as any).top_bar_announcement || ''}
                  onChange={(e) => handleCompanyChange('top_bar_announcement' as any, e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none resize-none transition-all duration-300 font-mono text-sm"
                  placeholder="e.g. Get Upto 25% Cashback On First Order: GET25OFF - <a href='/shop'>SHOP NOW</a>"
                />
                <p className="text-xs text-gray-500 mt-2 ml-1">This appears at the very top of the site header. HTML is allowed.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Support Email</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      type="email"
                      value={company.email}
                      onChange={(e) => handleCompanyChange('email', e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300"
                      placeholder="support@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Phone Number</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      value={company.phone}
                      onChange={(e) => handleCompanyChange('phone', e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300"
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Physical Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={company.address}
                    onChange={(e) => handleCompanyChange('address', e.target.value)}
                    className="w-full pl-11 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300"
                    placeholder="123 Example Street, City, Country"
                  />
                </div>
              </div>
              
              <div className="mt-5">
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2 ml-1">Base Currency</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <select
                    value={(company as any).currency || 'LKR'}
                    onChange={(e) => handleCompanyChange('currency' as any, e.target.value)}
                    className="w-full pl-11 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300 appearance-none"
                  >
                      <option value="USD">$ - US Dollar</option>
                      <option value="EUR">€ - Euro</option>
                      <option value="GBP">£ - British Pound</option>
                      <option value="AUD">A$ - Australian Dollar</option>
                      <option value="CAD">C$ - Canadian Dollar</option>
                      <option value="LKR">රු - Sri Lankan Rupee</option>
                      <option value="INR">₹ - Indian Rupee</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                    <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Social Media Section */}
          <section className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-pink-50 text-pink-600 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Social Profiles</h2>
                <p className="text-sm text-gray-500">Links to your official social media accounts.</p>
              </div>
            </div>

            <div className="space-y-5">
              
              <div className="flex items-center gap-4 p-4 border border-blue-100 bg-blue-50/30 rounded-xl relative group">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c4.56-.93 8-4.96 8-9.75z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">Facebook URL</label>
                  <input
                    type="url"
                    value={socials.facebook}
                    onChange={(e) => handleSocialChange('facebook', e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#FF003E]/20 focus:border-blue-500 outline-none transition-all duration-300 text-gray-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 border border-gray-200 bg-gray-50/50 rounded-xl relative group">
                <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">Twitter (X) URL</label>
                  <input
                    type="url"
                    value={socials.twitter}
                    onChange={(e) => handleSocialChange('twitter', e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-500/20 focus:border-gray-500 outline-none transition-all duration-300 text-gray-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 border border-red-100 bg-red-50/30 rounded-xl relative group">
                <div className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.498 6.163a3.003 3.003 0 00-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 00-2.11 2.11c-.51 1.871-.51 5.776-.51 5.776s0 3.905.51 5.776a3.003 3.003 0 002.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 002.11-2.11c.51-1.871.51-5.776.51-5.776s0-3.905-.51-5.776zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">YouTube URL</label>
                  <input
                    type="url"
                    value={socials.youtube}
                    onChange={(e) => handleSocialChange('youtube', e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all duration-300 text-gray-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 border border-pink-100 bg-pink-50/30 rounded-xl relative group">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-white flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051C.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">Instagram URL</label>
                  <input
                    type="url"
                    value={socials.instagram}
                    onChange={(e) => handleSocialChange('instagram', e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 outline-none transition-all duration-300 text-gray-600"
                  />
                </div>
              </div>

            </div>
          </section>

        </div>
      </div>
    </div>
  );
}

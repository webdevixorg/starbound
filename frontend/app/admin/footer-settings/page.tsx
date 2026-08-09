'use client';

import React, { useState, useEffect } from 'react';
import { siteSettings } from '@/config/siteSettings';
import { fetchSiteSettings, updateSiteSettings } from '@/services/apiSiteSettings';

export default function FooterSettings() {
  const [companyLinks, setCompanyLinks] = useState(siteSettings.links.company);
  const [supportLinks, setSupportLinks] = useState(siteSettings.links.support);
  const [servicesLinks, setServicesLinks] = useState(siteSettings.links.services);
  
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data.footer_links && Object.keys(data.footer_links).length > 0) {
          const links = data.footer_links as any;
          if (links.company) setCompanyLinks(links.company);
          if (links.support) setSupportLinks(links.support);
          if (links.services) setServicesLinks(links.services);
        }
      } catch (err) {
        console.error('Failed to load settings from API, using static defaults', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setMessage(null);
    
    try {
      const token = localStorage.getItem('access_token') || '';
      await updateSiteSettings({
        footer_links: {
          company: companyLinks,
          support: supportLinks,
          services: servicesLinks
        }
      }, token);
      
      setMessage({ 
        type: 'success', 
        text: 'Footer links saved successfully!' 
      });
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: 'Failed to save footer links. Please try again.' 
      });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const handleLinkChange = (
    category: 'company' | 'support' | 'services', 
    index: number, 
    field: 'label' | 'href', 
    value: string
  ) => {
    if (category === 'company') {
      const newLinks = [...companyLinks];
      newLinks[index] = { ...newLinks[index], [field]: value };
      setCompanyLinks(newLinks);
    } else if (category === 'support') {
      const newLinks = [...supportLinks];
      newLinks[index] = { ...newLinks[index], [field]: value };
      setSupportLinks(newLinks);
    } else {
      const newLinks = [...servicesLinks];
      newLinks[index] = { ...newLinks[index], [field]: value };
      setServicesLinks(newLinks);
    }
  };

  const addLink = (category: 'company' | 'support' | 'services') => {
    const newLink = { label: 'New Link', href: '/' };
    if (category === 'company') setCompanyLinks([...companyLinks, newLink]);
    else if (category === 'support') setSupportLinks([...supportLinks, newLink]);
    else setServicesLinks([...servicesLinks, newLink]);
  };

  const removeLink = (category: 'company' | 'support' | 'services', index: number) => {
    if (category === 'company') setCompanyLinks(companyLinks.filter((_, i) => i !== index));
    else if (category === 'support') setSupportLinks(supportLinks.filter((_, i) => i !== index));
    else setServicesLinks(servicesLinks.filter((_, i) => i !== index));
  };

  const renderLinkSection = (
    title: string, 
    description: string, 
    links: { label: string, href: string }[], 
    category: 'company' | 'support' | 'services',
    colorClass: string,
    bgClass: string,
    borderClass: string
  ) => (
    <section className={`bg-white p-8 rounded-2xl shadow-sm border border-gray-100/50 hover:shadow-md transition-shadow duration-300`}>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 ${bgClass} ${colorClass} rounded-lg`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{title}</h2>
            <p className="text-sm text-gray-500">{description}</p>
          </div>
        </div>
        <button
          onClick={() => addLink(category)}
          className={`group flex items-center gap-2 text-sm ${bgClass} hover:bg-opacity-80 ${colorClass} px-5 py-2.5 rounded-xl font-semibold transition-all duration-300 hover:shadow-sm`}
        >
          <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Link
        </button>
      </div>

      <div className="space-y-4">
        {links.map((link, index) => (
          <div key={index} className={`flex items-center gap-4 p-4 border ${borderClass} bg-gray-50/50 rounded-xl relative group`}>
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">Label</label>
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) => handleLinkChange(category, index, 'label', e.target.value)}
                  className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">URL / Path</label>
                <input
                  type="text"
                  value={link.href}
                  onChange={(e) => handleLinkChange(category, index, 'href', e.target.value)}
                  className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 text-gray-600"
                />
              </div>
            </div>
            <button
              onClick={() => removeLink(category, index)}
              className="mt-5 p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              title="Remove Link"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        ))}
        {links.length === 0 && (
          <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
            <p>No links configured in this section.</p>
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20 font-sans">
      {/* Sticky Header */}
      <div className="sticky top-0 z-50 backdrop-blur-md bg-white/80 border-b border-gray-200/60 shadow-sm transition-all duration-300">
        <div className="mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent flex items-center gap-2">
              <svg className="w-6 h-6 text-[#e05c0b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
              </svg>
              Footer Settings
            </h1>
            <p className="text-sm text-gray-500 mt-1">Manage the navigation links displayed in the site footer.</p>
          </div>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`relative inline-flex items-center justify-center px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-md transition-all duration-300 overflow-hidden ${
              isSaving ? 'bg-orange-400 cursor-not-allowed' : 'bg-[#e05c0b] hover:bg-[#c44e08] hover:shadow-lg hover:-translate-y-0.5'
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

      <div className="mx-auto px-6 mt-8 space-y-8">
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

        {/* Link Sections */}
        {renderLinkSection(
          'Company Links', 
          'First column of links in the footer.', 
          companyLinks, 
          'company',
          'text-indigo-600',
          'bg-indigo-50',
          'hover:border-indigo-200'
        )}

        {renderLinkSection(
          'Support & Help', 
          'Second column of links in the footer.', 
          supportLinks, 
          'support',
          'text-emerald-600',
          'bg-emerald-50',
          'hover:border-emerald-200'
        )}

        {renderLinkSection(
          'Our Services', 
          'Third column of links in the footer.', 
          servicesLinks, 
          'services',
          'text-purple-600',
          'bg-purple-50',
          'hover:border-purple-200'
        )}
      </div>
    </div>
  );
}

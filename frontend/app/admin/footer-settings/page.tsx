'use client';

import React, { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { siteSettings } from '@/config/siteSettings';
import { fetchSiteSettings, updateSiteSettings } from '@/services/apiSiteSettings';
import { toast } from 'react-toastify';

const linkSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  href: z.string().min(1, 'URL is required').url('Must be a valid URL or path').or(z.string().startsWith('/')),
});

const footerSettingsSchema = z.object({
  company: z.array(linkSchema),
  support: z.array(linkSchema),
  services: z.array(linkSchema),
});

type FooterSettingsFormValues = z.infer<typeof footerSettingsSchema>;

export default function FooterSettings() {
  const [isLoading, setIsLoading] = useState(true);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FooterSettingsFormValues>({
    resolver: zodResolver(footerSettingsSchema),
    defaultValues: {
      company: siteSettings.links.company,
      support: siteSettings.links.support,
      services: siteSettings.links.services,
    },
  });

  const { fields: companyFields, append: appendCompany, remove: removeCompany } = useFieldArray({
    control,
    name: 'company',
  });
  
  const { fields: supportFields, append: appendSupport, remove: removeSupport } = useFieldArray({
    control,
    name: 'support',
  });
  
  const { fields: servicesFields, append: appendServices, remove: removeServices } = useFieldArray({
    control,
    name: 'services',
  });

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data.footer_links && Object.keys(data.footer_links).length > 0) {
          const links = data.footer_links as any;
          reset({
            company: links.company || [],
            support: links.support || [],
            services: links.services || [],
          });
        }
      } catch (err) {
        console.error('Failed to load settings from API, using static defaults', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, [reset]);

  const onSubmit = async (data: FooterSettingsFormValues) => {
    try {
      const token = localStorage.getItem('access_token') || '';
      await updateSiteSettings({
        footer_links: data
      }, token);
      
      toast.success('Footer links saved successfully!');
    } catch (_err) {
      toast.error('Failed to save footer links. Please try again.');
    }
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const renderLinkSection = (
    title: string, 
    description: string, 
    fields: Record<"id", string>[], 
    category: 'company' | 'support' | 'services',
    appendFn: (value: any) => void,
    removeFn: (index: number) => void,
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
          type="button"
          onClick={() => appendFn({ label: 'New Link', href: '/' })}
          className={`group flex items-center gap-2 text-sm ${bgClass} hover:bg-opacity-80 ${colorClass} px-5 py-2.5 rounded-xl font-semibold transition-all duration-300 hover:shadow-sm`}
        >
          <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Link
        </button>
      </div>

      <div className="space-y-4">
        {fields.map((field, index) => {
          const fieldError = errors[category]?.[index];
          
          return (
          <div key={field.id} className={`flex flex-col gap-2 p-4 border ${borderClass} bg-gray-50/50 rounded-xl relative group`}>
            <div className="flex items-center gap-4">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">Label</label>
                  <input
                    type="text"
                    {...register(`${category}.${index}.label` as const)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 font-medium"
                  />
                  {fieldError?.label && (
                    <span className="text-red-500 text-xs mt-1 block">{fieldError.label.message}</span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 ml-1">URL / Path</label>
                  <input
                    type="text"
                    {...register(`${category}.${index}.href` as const)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all duration-300 text-gray-600"
                  />
                  {fieldError?.href && (
                    <span className="text-red-500 text-xs mt-1 block">{fieldError.href.message}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeFn(index)}
                className="mt-5 p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Remove Link"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
        )})}
        {fields.length === 0 && (
          <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
            <p>No links configured in this section.</p>
          </div>
        )}
      </div>
    </section>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="min-h-screen bg-gray-50/50 pb-20 font-sans">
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
            type="submit"
            disabled={isSubmitting}
            className={`relative inline-flex items-center justify-center px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-md transition-all duration-300 overflow-hidden ${
              isSubmitting ? 'bg-orange-400 cursor-not-allowed' : 'bg-[#e05c0b] hover:bg-[#c44e08] hover:shadow-lg hover:-translate-y-0.5'
            }`}
          >
            {isSubmitting ? (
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
        {/* Link Sections */}
        {renderLinkSection(
          'Company Links', 
          'First column of links in the footer.', 
          companyFields, 
          'company',
          appendCompany,
          removeCompany,
          'text-indigo-600',
          'bg-indigo-50',
          'hover:border-indigo-200'
        )}

        {renderLinkSection(
          'Support & Help', 
          'Second column of links in the footer.', 
          supportFields, 
          'support',
          appendSupport,
          removeSupport,
          'text-emerald-600',
          'bg-emerald-50',
          'hover:border-emerald-200'
        )}

        {renderLinkSection(
          'Our Services', 
          'Third column of links in the footer.', 
          servicesFields, 
          'services',
          appendServices,
          removeServices,
          'text-purple-600',
          'bg-purple-50',
          'hover:border-purple-200'
        )}
      </div>
    </form>
  );
}

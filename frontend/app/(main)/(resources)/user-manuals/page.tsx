'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import axiosInstanceNoAuth from '@/services/AxiosInstanceNoAuth';

interface SpecEntry {
  label?: string;
  key?: string;
  value?: string;
}

interface TechnicalManual {
  id: string;
  title: string;
  description: string;
  category: string;
  docType: 'Spec Sheet' | 'Technical Guide';
  skuOrSlug: string;
  lastUpdated: string;
  href: string;
  specifications: SpecEntry[];
}

function stripHtml(html: string): string {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

const UserManualsPage: React.FC = () => {
  const [manuals, setManuals] = useState<TechnicalManual[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDocType, setSelectedDocType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    let active = true;
    const fetchManuals = async () => {
      try {
        setLoading(true);
        setError(null);
        const [productsRes, postsRes] = await Promise.all([
          axiosInstanceNoAuth.get('/products/f/', { params: { page_size: 40 } }),
          axiosInstanceNoAuth.get('/posts/f/', { params: { page_size: 30 } }).catch(() => ({ data: [] })),
        ]);

        const rawProducts = Array.isArray(productsRes.data)
          ? productsRes.data
          : Array.isArray(productsRes.data?.results)
            ? productsRes.data.results
            : [];
        const rawPosts = Array.isArray(postsRes.data)
          ? postsRes.data
          : Array.isArray(postsRes.data?.results)
            ? postsRes.data.results
            : [];

        const productManuals: TechnicalManual[] = rawProducts.map((p: any) => {
          const catName =
            Array.isArray(p.categories) && p.categories[0]?.name
              ? p.categories[0].name
              : p.brand_name || 'Auto Parts';
          const specs: SpecEntry[] = Array.isArray(p.specifications) ? p.specifications : [];
          return {
            id: `prod-${p.id}`,
            title: `${p.title} — Technical Specification & Fitment Sheet`,
            description:
              stripHtml(p.short_description || p.description || '') ||
              `Technical specifications, OEM reference (${p.part_number || p.sku || 'N/A'}), and fitment details.`,
            category: catName,
            docType: 'Spec Sheet',
            skuOrSlug: p.part_number || p.sku || p.slug || '',
            lastUpdated: p.updated_at || p.created_at || '',
            href: `/shop/${p.slug}`,
            specifications: specs,
          };
        });

        const postManuals: TechnicalManual[] = rawPosts.map((post: any) => ({
          id: `post-${post.id}`,
          title: post.title || 'Technical Guide',
          description: stripHtml(post.description || ''),
          category: 'Technical Guides',
          docType: 'Technical Guide',
          skuOrSlug: post.slug || '',
          lastUpdated: post.updated_at || post.created_at || '',
          href: `/posts/${post.slug}`,
          specifications: [],
        }));

        if (active) setManuals([...productManuals, ...postManuals]);
      } catch (err) {
        console.error('Error fetching manuals:', err);
        if (active) setError('Unable to load technical manuals right now.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchManuals();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(manuals.map((m) => m.category).filter(Boolean)));
    return ['all', ...unique.sort()];
  }, [manuals]);

  const filteredManuals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = manuals.filter((manual) => {
      const matchesCategory =
        selectedCategory === 'all' || manual.category === selectedCategory;
      const matchesType =
        selectedDocType === 'all' || manual.docType === selectedDocType;
      const matchesSearch =
        !q ||
        manual.title.toLowerCase().includes(q) ||
        manual.description.toLowerCase().includes(q) ||
        manual.skuOrSlug.toLowerCase().includes(q) ||
        manual.category.toLowerCase().includes(q);
      return matchesCategory && matchesType && matchesSearch;
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.lastUpdated).getTime() - new Date(b.lastUpdated).getTime();
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
    });
  }, [manuals, selectedCategory, selectedDocType, searchTerm, sortBy]);

  const handleDownloadSpecSheet = (manual: TechnicalManual) => {
    const lines = [
      manual.title,
      '='.repeat(Math.min(manual.title.length, 72)),
      `Category: ${manual.category}`,
      `Document Type: ${manual.docType}`,
      manual.skuOrSlug ? `Reference / SKU: ${manual.skuOrSlug}` : '',
      manual.lastUpdated
        ? `Last Updated: ${new Date(manual.lastUpdated).toLocaleDateString()}`
        : '',
      '',
      'Overview',
      '--------',
      manual.description,
    ];

    if (manual.specifications.length > 0) {
      lines.push('', 'Technical Specifications', '------------------------');
      for (const spec of manual.specifications) {
        const k = spec.label || spec.key || 'Spec';
        const v = spec.value || '';
        lines.push(`- ${k}: ${v}`);
      }
    }

    lines.push('', `Online URL: ${typeof window !== 'undefined' ? window.location.origin : ''}${manual.href}`);

    const blob = new Blob([lines.filter((l) => l !== undefined).join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(manual.skuOrSlug || manual.id).replace(/[^a-zA-Z0-9-_]/g, '_')}-manual.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
              <p className="text-lg text-gray-600">Loading technical manuals...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-10">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 via-blue-900 to-indigo-900 bg-clip-text text-transparent">
              User Manuals &amp; Spec Sheets
            </h1>
          </div>
          <p className="text-lg text-gray-600 ml-11">
            Download product specification sheets and technical guides directly from our live catalog
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 mb-8">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search manuals, part numbers, SKUs, or topics..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-3 py-3 border border-gray-200 rounded-lg bg-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-sm font-medium text-gray-700">Category:</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-3 py-1.5 bg-white/50 border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category === 'all' ? 'All Categories' : category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-sm font-medium text-gray-700">Document Type:</span>
                  <select
                    value={selectedDocType}
                    onChange={(e) => setSelectedDocType(e.target.value)}
                    className="px-3 py-1.5 bg-white/50 border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Types</option>
                    <option value="Spec Sheet">Spec Sheet</option>
                    <option value="Technical Guide">Technical Guide</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-1.5 bg-white/50 border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="title">Title A-Z</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6">
          {filteredManuals.map((manual) => (
            <div
              key={manual.id}
              className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 hover:shadow-xl transition-all duration-300"
            >
              <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center">
                <div className="lg:w-3/4">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="inline-block px-3 py-0.5 bg-blue-100 text-blue-800 text-xs font-semibold rounded-full">
                      {manual.docType}
                    </span>
                    <span className="inline-block px-3 py-0.5 bg-slate-100 text-slate-700 text-xs font-medium rounded-full">
                      {manual.category}
                    </span>
                    {manual.skuOrSlug && (
                      <span className="text-xs font-mono text-gray-500">
                        Ref: {manual.skuOrSlug}
                      </span>
                    )}
                  </div>

                  <h3 className="font-semibold text-gray-900 text-lg mb-2">{manual.title}</h3>
                  <p className="text-gray-700 text-sm mb-3 line-clamp-2 leading-relaxed">
                    {manual.description}
                  </p>

                  {manual.lastUpdated && (
                    <p className="text-xs text-gray-500">
                      Updated: {new Date(manual.lastUpdated).toLocaleDateString()}
                    </p>
                  )}
                </div>

                <div className="lg:w-1/4 w-full flex flex-col gap-2.5">
                  <button
                    onClick={() => handleDownloadSpecSheet(manual)}
                    className="flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 shadow-md"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <span>Download Spec</span>
                  </button>

                  <Link
                    href={manual.href}
                    className="flex items-center justify-center space-x-2 bg-white text-gray-700 px-5 py-2 rounded-lg font-medium hover:bg-gray-50 transition-all duration-200 border border-gray-200 text-sm"
                  >
                    <span>Open Full Page</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredManuals.length === 0 && !error && (
          <div className="text-center py-12">
            <h3 className="text-lg font-medium text-gray-900 mb-2">No manuals found</h3>
            <p className="text-gray-500">
              Try adjusting your search terms or filters to see more results.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserManualsPage;

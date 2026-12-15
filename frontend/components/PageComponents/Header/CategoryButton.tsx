'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { fetchCategories } from '@/services/api';
import { Category } from '@/types/types';
import { ACTIVE_CATEGORY_PILLARS, resolveCategoryForPillar } from '@/config/brand';
import MenuIcon2 from '@/components/UI/Icons/Menu2';
import ArrowRightIcon from '@/components/UI/Icons/ArrowRight';

export default function CategoryButton() {
  const [apiCategories, setApiCategories] = useState<Category[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await fetchCategories(1, 50, 19);
        const topCategories = Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data)
            ? data
            : [];
        setApiCategories(topCategories);
      } catch (error) {
        console.error('Error fetching categories:', error);
      }
    };

    fetchData();
  }, []);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [menuOpen]);

  return (
    <div className="mr-4 w-[260px] relative z-50 flex items-center h-full" ref={menuRef}>
      <button
        type="button"
        className="w-full text-left font-heading font-bold text-[13px] uppercase tracking-wider flex items-center bg-[#1E293B] text-white border border-slate-700 py-[10px] px-[16px] rounded-[5px] transition-colors hover:bg-[#DC2626] hover:border-[#DC2626]"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <div className="flex items-center">
          <MenuIcon2 />
          <span className="ml-[12px]">Shop 6 Core Pillars</span>
        </div>
      </button>

      {menuOpen && (
        <ul className="absolute top-full left-0 w-full bg-white border border-[#E2E8F0] rounded-b-md shadow-xl overflow-visible mt-1">
          {ACTIVE_CATEGORY_PILLARS.map((pillar) => {
            const matchedCat = resolveCategoryForPillar(pillar, apiCategories);
            const href = matchedCat?.slug
              ? `/shop?category=${encodeURIComponent(matchedCat.slug.trim())}`
              : `/shop?query=${encodeURIComponent(pillar.searchQuery)}`;

            return (
              <li
                key={pillar.id}
                className="relative group border-b border-slate-100 last:border-b-0"
              >
                <Link
                  href={href}
                  className="w-full text-left py-3 px-4 hover:bg-[#F8FAFC] hover:text-[#DC2626] text-[#0F172A] font-semibold text-sm flex justify-between items-center transition-colors"
                  onClick={() => setMenuOpen(false)}
                >
                  <div>
                    <span className="block leading-tight">{pillar.name}</span>
                    <span className="block text-[11px] font-normal text-[#475569] mt-0.5">
                      {pillar.shortDesc}
                    </span>
                  </div>
                  <ArrowRightIcon isOpen={false} />
                </Link>
              </li>
            );
          })}

          <li className="border-t border-slate-200 bg-[#F8FAFC]">
            <Link
              href="/shop"
              className="block w-full py-2.5 px-4 text-[#DC2626] hover:underline text-xs font-bold uppercase tracking-wider text-center"
              onClick={() => setMenuOpen(false)}
            >
              Browse All 74+ In-Stock Parts →
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}

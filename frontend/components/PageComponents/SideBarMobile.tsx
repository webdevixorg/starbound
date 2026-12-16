import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Product } from '@/types/types';
import { fetchProductBySlug, fetchFeaturedAds } from '@/services/apiProducts';
import { normalizeImageUrl } from '@/utils/imageUtils';

interface SubItem {
  label: string;
  href: string;
}

interface MenuItem {
  title: string;
  href: string;
  items: SubItem[];
}

interface MegaMenuImage {
  url: string;
  alt: string;
  href: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  price?: string;
  textColor?: string;
}

interface NavigationItemBase {
  label: string;
  href: string;
  direct?: boolean;
}

interface NavigationItemWithSubItems extends NavigationItemBase {
  subItems?: SubItem[];
  megaMenu?: undefined;
}

interface NavigationItemWithMegaMenu extends NavigationItemBase {
  megaMenu: boolean;
  items: MenuItem[];
  images?: MegaMenuImage[];
  products?: string[];
  layout?: 'default' | 'showcase' | 'shop-by' | 'categories-products';
  showcaseTitle?: string;
  showcaseDescription?: string;
  showcaseLinkText?: string;
  subItems?: undefined;
}

type NavigationItem = NavigationItemWithSubItems | NavigationItemWithMegaMenu;

interface SideBarMobileProps {
  menuItems?: NavigationItem[];
  onOpenPartFinder?: () => void;
}

const MobileMenuProducts = ({ products, layout, label }: { products?: string[], layout?: string, label: string }) => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        if (products && products.length > 0) {
          const promises = products.map(slug => 
            fetchProductBySlug(slug, false, { skipGlobalToast: true }).catch(() => null)
          );
          const results = await Promise.all(promises);
          setFeaturedProducts(results.filter((p): p is Product => p !== null));
        } else {
          const data = await fetchFeaturedAds();
          if (data && data.length > 0) {
            const isCustomLayout = layout === 'showcase' || (!layout && (label.toLowerCase() === 'product types' || label.toLowerCase() === 'new collection'));
            const isShopBy = layout === 'shop-by';
            setFeaturedProducts(data.slice(0, isShopBy ? 3 : (isCustomLayout ? 2 : 2)));
          }
        }
      } catch (err) {
        console.error('Error fetching mobile products:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [products, layout, label]);

  if (loading) return <div className="p-4 text-xs text-gray-400">Loading products...</div>;
  if (featuredProducts.length === 0) return null;

  return (
    <div className="p-4 space-y-3 border-t border-gray-100">
      <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-3">Featured Products</h4>
      {featuredProducts.map((product) => (
        <Link key={product.id} href={`/shop/${product.slug}`} className="flex items-center gap-3 group">
          <div className="w-14 h-14 bg-gray-50 rounded border border-gray-100 flex items-center justify-center relative overflow-hidden flex-shrink-0">
            {product.images && product.images.length > 0 ? (
              <img src={normalizeImageUrl(product.images[0].image_path)} alt={product.title} className="w-full h-full object-contain p-1 mix-blend-multiply transition-transform duration-300 group-hover:scale-110" />
            ) : (
              <span className="text-[9px] text-gray-400">No Img</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h5 className="text-xs font-semibold text-gray-900 truncate group-hover:text-[#C2002F] transition-colors">{product.title}</h5>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-sm font-bold text-[#C2002F]">${Number(product.price).toFixed(2)}</span>
              {product.compare_price && Number(product.compare_price) > Number(product.price) && (
                <span className="text-[10px] text-gray-400 line-through">${Number(product.compare_price).toFixed(2)}</span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
};

const SideBarMobile: React.FC<SideBarMobileProps> = ({ menuItems = [], onOpenPartFinder }) => {
  const [activeTab, setActiveTab] = useState<'Menu' | 'Categories'>('Menu');
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const toggleExpand = (label: string) => {
    setExpandedItems(prev => ({
      ...prev,
      [label]: !prev[label]
    }));
  };

  // Find images from menuItems if they exist to use in promo cards
  let promoImage1: MegaMenuImage | null = null;
  let promoImage2: MegaMenuImage | null = null;
  
  for (const item of menuItems) {
    if (item.megaMenu && item.images && item.images.length > 0) {
      if (!promoImage1) promoImage1 = item.images[0];
      if (!promoImage2 && item.images.length > 1) promoImage2 = item.images[1];
    }
  }

  const categories = [
    { label: 'Accessories', sub: [] },
    { label: 'Sensors', sub: [] },
    { label: 'Auto Parts', sub: [] },
    { label: 'Wheels', sub: [] },
    { label: 'Body Parts', sub: [] },
    { label: 'Gauges', sub: [] },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-white pt-12">
      {/* Tabs */}
      <div className="flex border-b border-[#DCE3EC]">
        <button
          className={`flex-1 py-4 text-center font-bold text-sm transition-colors ${
            activeTab === 'Menu' ? 'text-[#C2002F] border-b-2 border-[#ff003eeb]' : 'text-slate-500'
          }`}
          onClick={() => setActiveTab('Menu')}
        >
          Menu
        </button>
        <button
          className={`flex-1 py-4 text-center font-bold text-sm transition-colors ${
            activeTab === 'Categories' ? 'text-[#C2002F] border-b-2 border-[#ff003eeb]' : 'text-[#0B1320]'
          }`}
          onClick={() => setActiveTab('Categories')}
        >
          Categories
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === 'Menu' && (
          <div className="flex flex-col">
            {onOpenPartFinder && (
              <div className="p-3 border-b border-slate-100 bg-[#FFF0F3]">
                <button
                  type="button"
                  onClick={onOpenPartFinder}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] text-white font-bold text-sm transition-colors shadow-xs"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <span>Fitment Finder</span>
                </button>
              </div>
            )}
            <ul className="flex flex-col">
              {menuItems.map((item, index) => (
                <li key={index} className="border-b border-slate-100">
                  <div className="flex items-center justify-between p-4">
                    <Link href={item.href} className={`${expandedItems[item.label] ? 'text-[#C2002F]' : 'text-[#0B1320]'} font-medium text-sm flex-1 transition-colors`}>
                      {item.label}
                    </Link>
                    {(item.megaMenu || item.subItems) && (
                      <button 
                        onClick={() => toggleExpand(item.label)}
                        className="p-2 -mr-2 text-[#0B1320]"
                        aria-label="Toggle sub-menu"
                      >
                        <span className="text-xl font-light leading-none">
                          {expandedItems[item.label] ? '−' : '+'}
                        </span>
                      </button>
                    )}
                  </div>
                  
                  {/* Expanded Content */}
                  {expandedItems[item.label] && (
                    <div className="text-sm text-[#334155]">
                      {item.megaMenu && item.items && item.items.map((subItem, idx) => {
                        const nestedKey = `${item.label}-${subItem.title}`;
                        const isNestedExpanded = expandedItems[nestedKey];
                        return (
                          <div key={idx} className="border-t border-slate-100">
                            <div className="flex items-center justify-between p-4 pl-8">
                              <Link href={subItem.href} className={`${isNestedExpanded ? 'text-[#C2002F]' : 'text-[#0B1320]'} font-medium flex-1 transition-colors`}>
                                {subItem.title}
                              </Link>
                              {subItem.items && subItem.items.length > 0 && (
                                <button 
                                  onClick={() => toggleExpand(nestedKey)}
                                  className="p-2 -mr-2 text-[#0B1320]"
                                >
                                  <span className="text-xl font-light leading-none">
                                    {isNestedExpanded ? '−' : '+'}
                                  </span>
                                </button>
                              )}
                            </div>
                            {isNestedExpanded && subItem.items && (
                              <ul className="bg-[#F4F7FB] border-t border-slate-100">
                                {subItem.items.map((nested, nIdx) => (
                                  <li key={nIdx} className="border-b border-slate-100 last:border-0">
                                    <Link href={nested.href} className="text-[#475569] hover:text-[#C2002F] block p-4 pl-12 text-sm">
                                      {nested.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                      
                      {/* Sub-items (if not a mega menu but has sub items) */}
                      {item.subItems && (
                        <div>
                          {item.subItems.map((sub, idx) => (
                            <div key={idx} className="border-t border-slate-100">
                              <Link href={sub.href} className="text-[#0B1320] font-medium hover:text-[#C2002F] block p-4 pl-8">
                                {sub.label}
                              </Link>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Promotional Images inside respective menu */}
                      {item.megaMenu && item.images && item.images.length > 0 && (
                        <div className="p-4 space-y-4 border-t border-gray-100">
                          {item.images.map((img, imgIdx) => (
                            <Link href={img.href} key={imgIdx} className="block group">
                              <div className="bg-[#f4f4f4] rounded-lg p-5 relative overflow-hidden min-h-[200px] flex flex-col justify-center shadow-sm">
                                <img src={img.url} alt={img.alt || "Promo"} className="absolute inset-0 w-full h-full object-cover z-0 transition-transform duration-500 group-hover:scale-105" />
                                <div className="relative z-10 w-full pr-2">
                                  {img.badge && (
                                    <span className="inline-block text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide mb-2 shadow-sm bg-white text-gray-900">
                                      {img.badge}
                                    </span>
                                  )}
                                  {img.title && (
                                    <h3 
                                      className={`font-bold text-sm leading-tight mb-1 ${!img.textColor ? 'text-gray-900' : ''}`}
                                      style={img.textColor ? { color: img.textColor } : undefined}
                                    >
                                      {img.title}
                                    </h3>
                                  )}
                                  {img.subtitle && (
                                    <p 
                                      className={`text-[11px] mb-1 ${!img.textColor ? 'text-gray-600' : ''}`}
                                      style={img.textColor ? { color: img.textColor } : undefined}
                                    >
                                      {img.subtitle}
                                    </p>
                                  )}
                                  {img.price && (
                                    <div 
                                      className={`font-bold text-sm mt-1 ${!img.textColor ? 'text-[#C2002F]' : ''}`}
                                      style={img.textColor ? { color: img.textColor } : undefined}
                                    >
                                      {img.price}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                      
                      {/* Products inside respective menu */}
                      {item.megaMenu && (item.products || item.layout === 'shop-by' || item.layout === 'showcase' || item.layout === 'categories-products' || item.label.toLowerCase() === 'product types' || item.label.toLowerCase() === 'new collection') && (
                        <MobileMenuProducts products={item.products} layout={item.layout} label={item.label} />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>

          </div>
        )}

        {activeTab === 'Categories' && (
          <div className="flex flex-col">
            {/* Promo Card 2 - Categories Tab */}
            <div className="p-4 border-b border-gray-100">
              <div className="bg-[#cb3636] rounded-lg p-6 relative overflow-hidden min-h-[180px] flex flex-col justify-center">
                {promoImage2 && (
                  <img src={promoImage2.url} alt="Promo" className="absolute right-[-10%] bottom-[-10%] h-[110%] object-contain z-0" />
                )}
                <div className="relative z-10 w-2/3">
                  <span className="inline-block bg-white text-[#cb3636] text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wide mb-3 shadow-sm">
                    {promoImage2?.badge || 'Special Sale'}
                  </span>
                  <h3 
                    className={`font-bold text-lg leading-tight mb-1 ${!promoImage2?.textColor ? 'text-white' : ''}`}
                    style={promoImage2?.textColor ? { color: promoImage2.textColor } : undefined}
                  >
                    {promoImage2?.title || 'Up To 30% Off'}
                  </h3>
                  <p 
                    className={`text-sm ${!promoImage2?.textColor ? 'text-white/90' : 'opacity-90'}`}
                    style={promoImage2?.textColor ? { color: promoImage2.textColor } : undefined}
                  >
                    {promoImage2?.subtitle || 'New Arrivals'}
                  </p>
                </div>
              </div>
            </div>

            <ul className="flex flex-col">
              {categories.map((cat, index) => (
                <li key={index} className="border-b border-gray-100">
                  <div className="flex items-center justify-between p-4">
                    <span className="text-gray-900 font-medium text-sm flex items-center">
                      {cat.label}
                      {index === 0 && (
                        <span className="ml-2 bg-teal-500 text-white text-[9px] px-1.5 py-0.5 rounded-sm uppercase tracking-wider">Sale</span>
                      )}
                    </span>
                    <button className="p-2 -mr-2 text-gray-900">
                      <span className="text-xl font-light leading-none">+</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default SideBarMobile;

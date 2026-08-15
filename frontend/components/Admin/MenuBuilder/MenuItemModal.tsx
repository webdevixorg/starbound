import React, { useState, useEffect } from 'react';
import ProductSelectorModal from './ProductSelectorModal';
import SafeImage from '@/components/UI/SafeImage';

export interface MegaMenuImage {
  url: string;
  alt: string;
  href: string;
}

export interface HeaderMenuItemBase {
  label: string;
  href: string;
  direct?: boolean;
}

export interface HeaderMenuItemWithMegaMenu extends HeaderMenuItemBase {
  megaMenu: boolean;
  items: Array<{
    title: string;
    href: string;
    items: Array<{ label: string; href: string }>;
  }>;
  images?: MegaMenuImage[];
  products?: string[];
}

export type HeaderMenuItem = HeaderMenuItemBase | HeaderMenuItemWithMegaMenu;

interface MenuItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: HeaderMenuItem) => void;
  initialData?: HeaderMenuItem | null;
}

export default function MenuItemModal({ isOpen, onClose, onSave, initialData }: MenuItemModalProps) {
  const [label, setLabel] = useState('');
  const [href, setHref] = useState('');
  const [isMegaMenu, setIsMegaMenu] = useState(false);
  const [columns, setColumns] = useState<any[]>([]);
  const [images, setImages] = useState<MegaMenuImage[]>([]);
  const [products, setProducts] = useState<string[]>([]);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setLabel(initialData.label || '');
        setHref(initialData.href || '');
        const isMega = 'megaMenu' in initialData && initialData.megaMenu === true;
        setIsMegaMenu(isMega);
        if (isMega && 'items' in initialData) {
          setColumns(initialData.items || []);
        } else {
          setColumns([]);
        }
        if (isMega && 'images' in initialData) {
          setImages(initialData.images || []);
        } else {
          setImages([]);
        }
        if (isMega && 'products' in initialData) {
          setProducts(initialData.products || []);
        } else {
          setProducts([]);
        }
      } else {
        setLabel('');
        setHref('');
        setIsMegaMenu(false);
        setColumns([]);
        setImages([]);
        setProducts([]);
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!label) {
      alert('Label is required');
      return;
    }
    
    if (isMegaMenu) {
      onSave({
        label,
        href,
        megaMenu: true,
        items: columns,
        images: images.filter(img => img.url.trim() !== ''), // only save non-empty images
        products: products
      } as HeaderMenuItemWithMegaMenu);
    } else {
      onSave({
        label,
        href,
        direct: true
      });
    }
    onClose();
  };

  const addColumn = () => {
    setColumns([...columns, { title: 'New Column', href: '#', items: [] }]);
  };

  const updateColumn = (colIndex: number, field: string, value: string) => {
    const newCols = [...columns];
    newCols[colIndex][field] = value;
    setColumns(newCols);
  };

  const removeColumn = (colIndex: number) => {
    const newCols = [...columns];
    newCols.splice(colIndex, 1);
    setColumns(newCols);
  };

  const addLink = (colIndex: number) => {
    const newCols = [...columns];
    if (!newCols[colIndex].items) newCols[colIndex].items = [];
    newCols[colIndex].items.push({ label: 'New Link', href: '#' });
    setColumns(newCols);
  };

  const updateLink = (colIndex: number, linkIndex: number, field: string, value: string) => {
    const newCols = [...columns];
    newCols[colIndex].items[linkIndex][field] = value;
    setColumns(newCols);
  };

  const removeLink = (colIndex: number, linkIndex: number) => {
    const newCols = [...columns];
    newCols[colIndex].items.splice(linkIndex, 1);
    setColumns(newCols);
  };

  const addImage = () => {
    setImages([...images, { url: '', alt: 'Promotional Image', href: '#' }]);
  };

  const updateImage = (index: number, field: keyof MegaMenuImage, value: string) => {
    const newImgs = [...images];
    newImgs[index][field] = value;
    setImages(newImgs);
  };

  const removeImage = (index: number) => {
    const newImgs = [...images];
    newImgs.splice(index, 1);
    setImages(newImgs);
  };
  
  const removeProduct = (slug: string) => {
    setProducts(products.filter(p => p !== slug));
  };

  return (
    <>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/40 backdrop-blur-sm p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          
          {/* Modal Header */}
          <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              {initialData ? 'Edit Menu Item' : 'Add New Menu Item'}
            </h3>
            <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Label (Text)</label>
                <input 
                  type="text" 
                  value={label} 
                  onChange={e => setLabel(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. Shop"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">URL (Href)</label>
                <input 
                  type="text" 
                  value={href} 
                  onChange={e => setHref(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. /shop"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-gray-900">Enable Mega Menu</h4>
                <p className="text-xs text-gray-500 mt-1">If enabled, this item will open a large multi-column dropdown menu.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={isMegaMenu} 
                  onChange={e => setIsMegaMenu(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {isMegaMenu && (
              <div className="space-y-6 pt-4 border-t border-gray-100">
                
                {/* Columns Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-gray-800">Mega Menu Columns</h4>
                      <p className="text-xs text-gray-500">Add columns of links for the left side of the menu.</p>
                    </div>
                    <button onClick={addColumn} className="text-sm font-medium text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                      Add Column
                    </button>
                  </div>

                  {columns.length === 0 ? (
                    <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 text-sm">
                      No columns added yet. Click "Add Column" to start building your mega menu.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {columns.map((col, colIdx) => (
                        <div key={colIdx} className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm relative group">
                          <button 
                            onClick={() => removeColumn(colIdx)}
                            className="absolute top-3 right-3 text-red-400 hover:text-red-600 bg-white rounded-full transition-colors"
                            title="Remove Column"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>

                          <div className="mb-4 pr-6">
                            <input 
                              type="text" 
                              value={col.title} 
                              onChange={e => updateColumn(colIdx, 'title', e.target.value)}
                              className="font-bold text-gray-800 w-full border-b border-transparent hover:border-gray-300 focus:border-indigo-500 outline-none pb-1 transition-colors text-sm"
                              placeholder="Column Title"
                            />
                            <input 
                              type="text" 
                              value={col.href || ''} 
                              onChange={e => updateColumn(colIdx, 'href', e.target.value)}
                              className="text-xs text-gray-500 w-full border-b border-transparent hover:border-gray-300 focus:border-indigo-500 outline-none pb-1 mt-1 transition-colors"
                              placeholder="Optional URL (e.g. /shop)"
                            />
                          </div>

                          <div className="space-y-2">
                            {(col.items || []).map((link: any, linkIdx: number) => (
                              <div key={linkIdx} className="flex items-center gap-2 group/link">
                                <div className="flex-1 space-y-1 bg-gray-50 p-2 rounded-lg border border-gray-100">
                                  <input 
                                    type="text" 
                                    value={link.label}
                                    onChange={e => updateLink(colIdx, linkIdx, 'label', e.target.value)}
                                    className="w-full bg-transparent text-sm text-gray-700 outline-none border-b border-transparent focus:border-indigo-400"
                                    placeholder="Link text"
                                  />
                                  <input 
                                    type="text" 
                                    value={link.href}
                                    onChange={e => updateLink(colIdx, linkIdx, 'href', e.target.value)}
                                    className="w-full bg-transparent text-xs text-gray-500 outline-none border-b border-transparent focus:border-indigo-400"
                                    placeholder="URL"
                                  />
                                </div>
                                <button 
                                  onClick={() => removeLink(colIdx, linkIdx)}
                                  className="text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover/link:opacity-100 transition-opacity"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                              </div>
                            ))}
                          </div>

                          <button 
                            onClick={() => addLink(colIdx)}
                            className="mt-3 w-full py-1.5 text-xs font-medium text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 border border-dashed border-gray-200 rounded-lg transition-colors flex items-center justify-center gap-1"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                            Add Link
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Hand-Picked Products Section */}
                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-gray-800">Featured Products</h4>
                      <p className="text-xs text-gray-500">Hand-pick specific products to display on the right side.</p>
                    </div>
                    <button 
                      onClick={() => setIsProductModalOpen(true)}
                      className="text-sm font-medium text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition-colors flex items-center gap-1"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                      Select Products
                    </button>
                  </div>
                  
                  {products.length === 0 ? (
                    <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 text-sm">
                      No products selected. Click "Select Products" to choose featured items.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {products.map((slug, idx) => (
                        <div key={idx} className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-lg text-sm font-medium">
                          {slug}
                          <button 
                            onClick={() => removeProduct(slug)}
                            className="text-emerald-400 hover:text-emerald-700 transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Promotional Images Section */}
                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-lg font-bold text-gray-800">Promotional Images</h4>
                      <p className="text-xs text-gray-500">Add custom banners to display on the right side.</p>
                    </div>
                    <button onClick={addImage} className="text-sm font-medium text-purple-600 bg-purple-50 px-3 py-1.5 rounded-lg hover:bg-purple-100 transition-colors flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      Add Image
                    </button>
                  </div>

                  {images.length === 0 ? (
                    <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 text-sm">
                      No images added. Click "Add Image" to feature a banner.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {images.map((img, imgIdx) => (
                        <div key={imgIdx} className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm relative group flex gap-4">
                          <button 
                            onClick={() => removeImage(imgIdx)}
                            className="absolute top-2 right-2 text-red-400 hover:text-red-600 bg-white rounded-full transition-colors"
                            title="Remove Image"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                          
                          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center shrink-0 border border-gray-200 overflow-hidden">
                            {img.url ? (
                              <SafeImage imagePath={img.url} alt="Preview" fill className="object-cover" sizes="64px" />
                            ) : (
                              <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            )}
                          </div>

                          <div className="flex-1 space-y-2 pr-6">
                            <input 
                              type="text" 
                              value={img.url} 
                              onChange={e => updateImage(imgIdx, 'url', e.target.value)}
                              className="w-full text-sm bg-gray-50 border border-gray-200 rounded-md px-2 py-1 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                              placeholder="Image URL (required)"
                            />
                            <input 
                              type="text" 
                              value={img.alt} 
                              onChange={e => updateImage(imgIdx, 'alt', e.target.value)}
                              className="w-full text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2 py-1 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                              placeholder="Alt text"
                            />
                            <input 
                              type="text" 
                              value={img.href} 
                              onChange={e => updateImage(imgIdx, 'href', e.target.value)}
                              className="w-full text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2 py-1 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                              placeholder="Link URL"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-3">
            <button 
              onClick={onClose}
              className="px-5 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 bg-gray-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button 
              onClick={handleSave}
              className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm hover:shadow rounded-xl transition-all"
            >
              Save Item
            </button>
          </div>
        </div>
      </div>
      
      <ProductSelectorModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSelect={(slugs) => setProducts(slugs)}
        initialSelectedSlugs={products}
      />
    </>
  );
}

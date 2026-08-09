'use client';

import React, { useState, useRef } from 'react';
import MenuItemModal, { HeaderMenuItem } from './MenuItemModal';

interface MenuBuilderProps {
  initialMenu: HeaderMenuItem[];
  onSaveMenu: (menu: HeaderMenuItem[]) => Promise<void>;
}

export default function MenuBuilder({ initialMenu, onSaveMenu }: MenuBuilderProps) {
  const [menuItems, setMenuItems] = useState<HeaderMenuItem[]>(initialMenu);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Drag and drop state
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    dragItem.current = index;
    // For styling the dragged item slightly
    e.currentTarget.classList.add('opacity-50');
  };

  const handleDragEnter = (e: React.DragEvent, index: number) => {
    dragOverItem.current = index;
  };

  const handleDragEnd = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('opacity-50');
    
    if (dragItem.current !== null && dragOverItem.current !== null && dragItem.current !== dragOverItem.current) {
      const newItems = [...menuItems];
      const draggedItemContent = newItems[dragItem.current];
      
      newItems.splice(dragItem.current, 1);
      newItems.splice(dragOverItem.current, 0, draggedItemContent);
      
      setMenuItems(newItems);
    }
    
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const handleAddNew = () => {
    setEditingIndex(null);
    setIsModalOpen(true);
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setIsModalOpen(true);
  };

  const handleDelete = (index: number) => {
    if (window.confirm('Are you sure you want to delete this menu item?')) {
      const newItems = [...menuItems];
      newItems.splice(index, 1);
      setMenuItems(newItems);
    }
  };

  const handleSaveModal = (item: HeaderMenuItem) => {
    const newItems = [...menuItems];
    if (editingIndex !== null) {
      newItems[editingIndex] = item;
    } else {
      newItems.push(item);
    }
    setMenuItems(newItems);
  };

  const handleSaveToAPI = async () => {
    setIsSaving(true);
    try {
      await onSaveMenu(menuItems);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100/50 relative">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Visual Menu Builder</h2>
          <p className="text-sm text-gray-500 mt-1">Drag and drop cards to reorder. Click edit to customize mega menus.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAddNew}
            className="px-4 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl font-medium text-sm transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
            Add New Item
          </button>
          <button
            onClick={handleSaveToAPI}
            disabled={isSaving}
            className={`px-6 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${
              isSaving ? 'bg-indigo-400 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 hover:shadow-md'
            }`}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {menuItems.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl">
            <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 6h16M4 12h16m-7 6h7" /></svg>
            <h3 className="text-gray-500 font-medium">No menu items found</h3>
            <p className="text-gray-400 text-sm mt-1">Click "Add New Item" to start building your navigation.</p>
          </div>
        ) : (
          menuItems.map((item, index) => {
            const isMega = 'megaMenu' in item && item.megaMenu;
            return (
              <div 
                key={index}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragEnter={(e) => handleDragEnter(e, index)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => e.preventDefault()}
                className="group flex items-center gap-4 bg-gray-50 border border-gray-200 hover:border-indigo-300 rounded-xl p-4 cursor-grab active:cursor-grabbing transition-all hover:shadow-sm"
              >
                <div className="text-gray-400 group-hover:text-indigo-400 cursor-grab">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8h16M4 16h16" /></svg>
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-800">{item.label}</h3>
                    {isMega ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700">Mega Menu</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">Direct Link</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{item.href}</p>
                </div>
                
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleEdit(index)}
                    className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Edit Item"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </button>
                  <button
                    onClick={() => handleDelete(index)}
                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete Item"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <MenuItemModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveModal}
        initialData={editingIndex !== null ? menuItems[editingIndex] : null}
      />
    </div>
  );
}

'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useContent } from '@/context/ContentContext';
import { fetchCategories, deletePost } from '@/services/api';
import { toast } from 'react-toastify';
import DangerZone from '@/components/Admin/DangerZone';
import {
  uploadImage,
  updateImage,
  deleteImage,
  saveImageUrlToDB,
} from '@/services/images';

import {
  createProduct,
  fetchProductBySlug,
  updateProduct,
} from '@/services/apiProducts';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import DOMPurify from 'dompurify';
import { Category, Image, ImageFile, ProductData, Entity } from '@/types/types';
import GalleryImageUpload from '@/components/Forms/Input/GalleryImageUpload';
import CompatibleVehicleSelector from '@/components/Forms/Input/CompatibleVehicleSelector';
import {
  capitalizeFirstLetter,
  formatDateToISOString,
  slugify,
} from '@/helpers/common';
import {
  createHandleDateChange,
  useEventListener,
} from '@/helpers/fromSubmission';
import LoadingSpinner from '@/components/Common/Loading';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';
import ModalAlert from '@/components/Modals/ModalAlert';
import dynamic from 'next/dynamic';
const StarBoundTextEditor = dynamic(() => import('@/modules/StarboundEditor/src/App'), { ssr: false });

// Define the upload result type
interface UploadedImageData {
  url: string;
  title: string;
  contentId: number;
  originalName: string;
}

const FormattedNumberInput = ({
  id,
  value,
  onChange,
  onBlur,
  className,
  placeholder,
  isInteger = false,
}: {
  id: string;
  value: number | null;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: () => void;
  className?: string;
  placeholder?: string;
  isInteger?: boolean;
}) => {
  const [localValue, setLocalValue] = useState<string>('');
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      if (value === null || value === undefined || isNaN(Number(value)) || value.toString() === '') {
        setLocalValue('');
      } else {
        setLocalValue(Number(value).toLocaleString('en-US', { maximumFractionDigits: isInteger ? 0 : 2 }));
      }
    }
  }, [value, isFocused, isInteger]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const filtered = isInteger ? raw.replace(/[^0-9,-]/g, '') : raw.replace(/[^0-9,.-]/g, '');
    setLocalValue(filtered);
    
    const numericStr = filtered.replace(/,/g, '');
    onChange({
      ...e,
      target: {
        ...e.target,
        value: numericStr,
      },
    } as any);
  };

  const handleFocus = () => {
    setIsFocused(true);
    if (value !== null && value !== undefined && !isNaN(Number(value)) && value.toString() !== '') {
      setLocalValue(value.toString());
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (onBlur) onBlur();
  };

  return (
    <input
      id={id}
      type="text"
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={className}
      placeholder={placeholder}
    />
  );
};

export default function AddProductPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = searchParams ? searchParams.get('slug') || undefined : undefined;
  const { user, role } = useAuth();

  const { contentTypes, loading: contentLoading } = useContent();

  // Determine if we're editing or creating
  const [isEditing, setIsEditing] = useState<boolean>(Boolean(slug));
  const pageTitle = isEditing ? 'Edit Product' : 'Add New Product';
  const pageDescription = isEditing
    ? 'Update your product information'
    : 'Create a new product listing';
  const submitButtonText = isEditing ? 'Update Product' : 'Save Product';

  // State declarations
  const [currentPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);
  const [contentTypeId, setContentTypeId] = useState<number>(0);
  const [contentType, setContentType] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<string>('');
  const [postSlug, setPostSlug] = useState('');
  const [date, setDate] = useState('');
  const [isEditingDate, setIsEditingDate] = useState(false);
  const [isEditingSlug, setIsEditingSlug] = useState(false);
  const [status, setStatus] = useState<string>('draft');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<ImageFile[]>([]);
  const [galleryImages, setGalleryImages] = useState<Image[]>([]);
  const [deletedImages, setDeletedImages] = useState<Image[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);
  const [showErrorModal, setShowErrorModal] = useState<boolean>(false);
  const [isClient, setIsClient] = useState(false);
  const [baseCurrencySymbol, setBaseCurrencySymbol] = useState<string>('$');
  const [expandedCategories, setExpandedCategories] = useState<Set<number>>(
    new Set()
  );
  // Product-specific states
  const [additionalInfo, setAdditionalInfo] = useState<string>('');
  const [shortDescription, setShortDescription] = useState<string>('');
  const [price, setPrice] = useState<number | null>(null);
  const [sku, setSku] = useState<string>('');
  const [partNumber, setPartNumber] = useState<string>('');
  const [stockQuantity, setStockQuantity] = useState<number | null>(null);
  const [originalPrice, setOriginalPrice] = useState<number | null>(null);
  const [specifications, setSpecifications] = useState<Array<{ name: string; value: string }>>([
    { name: '', value: '' }
  ]);
  const [highlights, setHighlights] = useState<Array<{ title: string; description: string; icon?: string }>>([
    { title: '', description: '', icon: 'shield' }
  ]);

  // Compatible Vehicles state
  const [compatibleVehicles, setCompatibleVehicles] = useState<Entity[]>([]);

  // Specification management helpers
  const handleAddSpecification = (name: string = '', value: string = '') => {
    setSpecifications((prev) => [...prev, { name, value }]);
  };

  const handleRemoveSpecification = (index: number) => {
    setSpecifications((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      return updated.length > 0 ? updated : [{ name: '', value: '' }];
    });
  };

  const handleSpecificationChange = (
    index: number,
    field: 'name' | 'value',
    val: string
  ) => {
    setSpecifications((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  // Highlights management helpers
  const handleAddHighlight = (
    title: string = '',
    description: string = '',
    icon: string = 'shield'
  ) => {
    setHighlights((prev) => [...prev, { title, description, icon }]);
  };

  const handleRemoveHighlight = (index: number) => {
    setHighlights((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      return updated.length > 0 ? updated : [{ title: '', description: '', icon: 'shield' }];
    });
  };

  const handleHighlightChange = (
    index: number,
    field: 'title' | 'description' | 'icon',
    val: string
  ) => {
    setHighlights((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  // Add this state and ref to your component's state declarations
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(event.target as Node)
      ) {
        setIsStatusMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  // Form validation
  const [validationErrors, setValidationErrors] = useState<{
    [key: string]: string;
  }>({});

  const inputRef = useRef<HTMLInputElement>(null);

  // Ensure client-side rendering
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Base URL for preview
  const baseURL = `${
    typeof window !== 'undefined' ? window.location.origin : ''
  }/${contentType}s/`;

  // Toggle Category Expansion
  const toggleCategoryExpansion = (categoryId: number) => {
    setExpandedCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // Helper function to validate rich text content
  const isRichTextEmpty = (html: string) => {
    if (!html) return true;
    // Strip all HTML tags and check if the remaining text is empty
    const plainText = html.replace(/<[^>]*>?/gm, '').replace(/&nbsp;/g, '').trim();
    return plainText.length === 0;
  };

  // Validation function
  const validateForm = useCallback(() => {
    const errors: { [key: string]: string } = {};

    if (!title.trim()) {
      errors.title = 'Product title is required';
    }

    if (isRichTextEmpty(description)) {
      errors.description = 'Product description is required';
    }

    if (isRichTextEmpty(additionalInfo)) {
      errors.additionalInfo = 'Additional information is required';
    }

    if (selectedCategories.length === 0) {
      errors.categories = 'At least one category is required';
    }

    if (!price || price <= 0) {
      errors.price = 'Valid price is required';
    }

    if (!sku.trim()) {
      errors.sku = 'SKU is required';
    }

    const shortDescTextLen = shortDescription.replace(/<[^>]*>/g, '').trim().length;
    if (!shortDescription.trim()) {
      errors.shortDescription = 'Short description is required';
    } else if (shortDescTextLen > 500) {
      errors.shortDescription = `Short description cannot exceed 500 characters (currently ${shortDescTextLen} characters)`;
    }

    if (!partNumber.trim()) {
      errors.partNumber = 'Part number is required';
    }

    setValidationErrors(errors);
    
    // Scroll to the first error if there are any
    if (Object.keys(errors).length > 0) {
      const firstErrorField = Object.keys(errors)[0];
      const element = document.getElementById(firstErrorField);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        // Fallback for editor or categories if ID is missing
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    return Object.keys(errors).length === 0;
  }, [title, description, additionalInfo, selectedCategories, price, sku, shortDescription, partNumber]);

  // Reset form when creating new product
  useEffect(() => {
    if (!isClient) return;

    if (!isEditing) {
      setTitle('');
      setDescription('');
      setShortDescription('');
      setPostSlug('');
      setDate('');
      setIsEditingDate(false);
      setIsEditingSlug(false);
      setStatus('draft');
      setSelectedCategories([]);
      setSelectedFiles([]);
      setGalleryImages([]);
      setPrice(null);
      setOriginalPrice(null);
      setStockQuantity(null);
      setSku('');
      setPartNumber('');
      setValidationErrors({});
    }
  }, [isEditing, isClient]);

  // Determine content type from URL (always 'product' for this page)
  useEffect(() => {
    if (!isClient || contentLoading || !contentTypes) return;

    const contentTypeName = 'product';

    const matchedContentType = Array.isArray(contentTypes)
      ? contentTypes.find(
          (contentType: { model: string }) =>
            contentType.model === contentTypeName
        )
      : undefined;

    if (matchedContentType) {
      setContentTypeId(matchedContentType.id);
      setContentType(matchedContentType.model);
    } else {
      console.error('No matching content type found for:', contentTypeName);
      setError('Content type not found');
      setShowErrorModal(true);
    }
  }, [contentTypes, contentLoading, isClient]);

  // ExtendedProduct type for fetched product data
  type ExtendedProduct = ProductData & {
    original_price?: number;
    stock_quantity?: number;
    additional_info?: string;
    short_description?: string;
    specifications?: Array<{ name: string; value: string }>;
    highlights?: Array<{ title: string; description: string; icon?: string }>;
    sku?: string;
    part_number?: string;
    compatible_vehicles_detail?: any[];
    images: Image[];
    categories: Category[];
    date: string;
    status: string;
    slug: string;
    title: string;
    description: string;
  };

  // Load categories and product data
  useEffect(() => {
    if (!isClient || !contentTypeId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch categories
        const fetchedCategories = await fetchCategories(
          currentPage,
          pageSize,
          contentTypeId
        );
        setCategories(fetchedCategories);

        // Fetch base currency
        try {
          const siteSettingsData = await fetchSiteSettings();
          const currencyCode = siteSettingsData?.company_details?.currency || 'LKR';
          const formatter = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currencyCode,
          });
          const symbol = formatter.formatToParts(0).find((x) => x.type === 'currency')?.value || '$';
          setBaseCurrencySymbol(symbol);
        } catch (e) {
          console.error("Failed to fetch base currency", e);
        }

        // Fetch product data if editing
        if (isEditing && slug) {
          const fetchedProduct = (await fetchProductBySlug(
            slug,
            true // Always use authenticated endpoint in dashboard
          )) as unknown as ExtendedProduct;

          setTitle(fetchedProduct.title);
          setDescription(fetchedProduct.description);
          setPostSlug(fetchedProduct.slug);
          setDate(
            new Date(fetchedProduct.created_at).toISOString().slice(0, 16)
          );
          setStatus(fetchedProduct.status);
          setSelectedCategories(fetchedProduct.categories);
          setCompatibleVehicles(fetchedProduct.compatible_vehicles_detail || []);
          setGalleryImages(
            fetchedProduct.images
              .map((image) => ({
                id: image.id,
                alt: image.alt,
                image_path: image.image_path,
                object_id: image.object_id,
                order: image.order,
              }))
              .filter((image): image is Image => image.image_path !== undefined)
          );
          setAdditionalInfo(fetchedProduct.additional_info || '');
          setShortDescription(fetchedProduct.short_description || '');
          if (
            fetchedProduct.specifications &&
            Array.isArray(fetchedProduct.specifications) &&
            fetchedProduct.specifications.length > 0
          ) {
            setSpecifications(fetchedProduct.specifications);
          } else {
            setSpecifications([{ name: '', value: '' }]);
          }
          if (
            fetchedProduct.highlights &&
            Array.isArray(fetchedProduct.highlights) &&
            fetchedProduct.highlights.length > 0
          ) {
            setHighlights(fetchedProduct.highlights);
          } else {
            setHighlights([{ title: '', description: '', icon: 'shield' }]);
          }
          // If sale_price exists, that is the current price, and 'price' is the original price.
          if (fetchedProduct.sale_price && fetchedProduct.sale_price > 0) {
            setPrice(fetchedProduct.sale_price);
            setOriginalPrice(fetchedProduct.price);
          } else {
            setPrice(fetchedProduct.price || null);
            setOriginalPrice(null);
          }
          setStockQuantity(fetchedProduct.stock_quantity || null);
          setSku(fetchedProduct.sku || '');
          setPartNumber(fetchedProduct.part_number || '');
        }
      } catch (error: any) {
        if (isEditing && error?.response?.status === 404) {
          // If the product doesn't exist, gracefully fall back to "create" mode
          console.warn('Product not found, falling back to creation mode.');
          setIsEditing(false);
          if (slug) {
            setPostSlug(slug);
            // Optionally, pre-fill title based on slug
            const generatedTitle = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
            setTitle(generatedTitle);
          }
        } else {
          console.error('Error fetching data:', error);
          setError(
            isEditing
              ? 'Error fetching product data'
              : 'Error fetching categories'
          );
          setShowErrorModal(true);
        }
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentPage, pageSize, contentTypeId, isEditing, slug, role, isClient]);

  // Enhanced handleCategoryChange with hierarchy logic
  const handleCategoryChange = useCallback(
    (category: Category) => {
      setSelectedCategories((prevSelected) => {
        const isCurrentlySelected = prevSelected.some(
          (selected) => selected.id === category.id
        );

        let newSelected = [...prevSelected];

        if (isCurrentlySelected) {
          // Remove the category
          newSelected = newSelected.filter(
            (selected) => selected.id !== category.id
          );

          // If removing a parent, also remove its children
          if (category.children && category.children.length > 0) {
            const childIds = category.children.map((child) => child.id);
            newSelected = newSelected.filter(
              (selected) => !childIds.includes(selected.id)
            );
          }

          // If removing a child, check if we should remove parent
          if (category.parent) {
            const parentStillHasSelectedChildren = category.children?.some(
              (child) =>
                child.id !== category.id &&
                newSelected.some((selected) => selected.id === child.id)
            );

            // Remove parent if no other children are selected and parent was auto-selected
            if (!parentStillHasSelectedChildren) {
              newSelected = newSelected.filter(
                (selected) => selected.id !== category.id
              );
            }
          }
        } else {
          // Add the category
          newSelected.push(category);

          // Auto-select parent if selecting a child (optional)
          if (
            category.parent &&
            !newSelected.some((selected) => selected.id === category.id)
          ) {
            newSelected.push(category);
          }
        }

      // Real-time validation
      if (newSelected.length === 0) {
        setValidationErrors((prev) => ({ ...prev, categories: 'At least one category is required' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, categories: '' }));
      }
      
      return newSelected;
    });
  }, []);

  const handleDescriptionChange = useCallback(
    (value: string) => {
      setDescription(value);
      // Real-time validation
      if (isRichTextEmpty(value)) {
        setValidationErrors((prev) => ({ ...prev, description: 'Product description is required' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, description: '' }));
      }
    },
    []
  );

  const handleAdditionalInfoChange = useCallback(
    (value: string) => {
      setAdditionalInfo(value);
      // Real-time validation
      if (isRichTextEmpty(value)) {
        setValidationErrors((prev) => ({ ...prev, additionalInfo: 'Additional information is required' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, additionalInfo: '' }));
      }
    },
    []
  );

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setTitle(e.target.value);
      // Real-time validation
      if (!e.target.value.trim()) {
        setValidationErrors((prev) => ({ ...prev, title: 'Product title is required' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, title: '' }));
      }
    },
    []
  );

  const handlePriceChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value ? Number(e.target.value) : null;
      setPrice(value);
      // Real-time validation
      if (!value || value <= 0) {
        setValidationErrors((prev) => ({ ...prev, price: 'Valid price is required' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, price: '' }));
      }
    },
    []
  );

  const handleDateChange = createHandleDateChange(setDate);

  const handleClickOutside = useCallback((event: Event) => {
    const mouseEvent = event as MouseEvent;
    if (
      inputRef.current &&
      !inputRef.current.contains(mouseEvent.target as Node)
    ) {
      setIsEditingDate(false);
    }
  }, []);

  const generateNomenclatureTitle = () => {
    if (selectedCategories.length === 0) {
      setError('Please select at least one category to auto-generate the base title.');
      setShowErrorModal(true);
      return;
    }
    if (!partNumber.trim()) {
      setError('Please enter a Part Number first to generate nomenclature.');
      setShowErrorModal(true);
      return;
    }
    if (compatibleVehicles.length === 0) {
      setError('Please add at least one compatible vehicle first.');
      setShowErrorModal(true);
      return;
    }

    // Group vehicles by make and model
    const groupedVehicles = compatibleVehicles.reduce((acc, vehicle) => {
      const make = vehicle.grandparent_name || 'Unknown Make';
      const model = vehicle.parent_name || 'Unknown Model';
      const key = `${make} ${model}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(vehicle.name);
      return acc;
    }, {} as Record<string, string[]>);

    // Build the string: e.g., Honda Vezel RU3/RU4, Nissan Leaf ZE1
    const groupedEntries = Object.entries(groupedVehicles);
    let vehiclesString = '';

    const formatEntry = (makeModel: string, variants: string[]) => {
      // If a model has more than 2 variants, omit the variants in the title to keep it short
      if (variants.length > 2) {
        return makeModel;
      }
      return `${makeModel} ${variants.join('/')}`;
    };

    if (groupedEntries.length > 2) {
      // If there are more than 2 Make/Models, list the first two and summarize the rest
      const firstTwo = groupedEntries
        .slice(0, 2)
        .map(([makeModel, variants]) => formatEntry(makeModel, variants))
        .join(', ');
      vehiclesString = `${firstTwo} & ${groupedEntries.length - 2} more`;
    } else {
      // List all of them separated by ' & '
      vehiclesString = groupedEntries
        .map(([makeModel, variants]) => formatEntry(makeModel, variants))
        .join(' & ');
    }

    // Extract base product name from the most specific selected category
    const baseTitle = selectedCategories[selectedCategories.length - 1].name;

    const newTitle = `${baseTitle} - ${partNumber} for ${vehiclesString}`;
    setTitle(newTitle);
    
    // Auto-update slug
    setPostSlug(slugify(newTitle));
  };

  const handleDeleteProduct = async () => {
    const targetSlug = slug || postSlug;
    if (!targetSlug) return;
    try {
      await deletePost(targetSlug, contentType || 'product', { force: true });
      toast.success('Product permanently deleted.');
      router.push('/admin/products');
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.detail ||
        err?.message ||
        'Failed to delete product.';
      toast.error(msg);
      throw err;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSaving(true);
    setError(null);

    const slugToSave = postSlug || slugify(title);

    try {
      // Define the extended product data type inline
      type ExtendedProductData = ProductData & {
        original_price?: number | null;
        stock_quantity?: number | null;
        additional_info?: string;
        short_description?: string;
        specifications?: Array<{ name: string; value: string }>;
        highlights?: Array<{ title: string; description: string; icon?: string }>;
        sku?: string;
        part_number?: string;
        location?: number;
        sublocation?: number;
        categories_write?: number[];
        brand?: number | null;
        model?: number | null;
        compatible_vehicles?: number[];
        compatible_vehicles_write?: number[];
      };

      let response;

      // Delete images
      for (const image of deletedImages) {
        if (image.id) {
          await deleteImage(
            image.object_id,
            image.id,
            contentType,
            image.image_path
          );
        } else {
          console.error('Image ID is undefined:', image);
        }
      }

      setDeletedImages([]);

      // Prepare productData without using response before declaration
      const productData: ExtendedProductData = {
        id: 0, // Will be set after response
        title: title.trim(),
        description: DOMPurify.sanitize(description),
        slug: slugToSave,
        created_at: formatDateToISOString(date),
        status,
        categories: selectedCategories.map((category) => category.id),
        categories_write: selectedCategories.map((category) => category.id),
        user: user?.id ? String(user.id) : undefined,
        contentType: contentType,
        content_type_id: contentTypeId ?? 0,
        additional_info: DOMPurify.sanitize(additionalInfo),
        short_description: shortDescription.trim(),
        specifications: specifications.filter(
          (s) => s.name.trim() !== '' || s.value.trim() !== ''
        ),
        highlights: highlights.filter(
          (h) => h.title.trim() !== '' || h.description.trim() !== ''
        ),
        price: originalPrice && originalPrice > 0 ? originalPrice : (price ?? 0),
        sale_price: originalPrice && originalPrice > 0 ? price : null,
        stock_quantity: stockQuantity ?? 0,
        sku: sku.trim(),
        part_number: partNumber.trim(),
        location: 1,
        sublocation: 1,
        brand: undefined,
        model: undefined,
        compatible_vehicles: compatibleVehicles.map((v) => v.id),
        compatible_vehicles_write: compatibleVehicles.map((v) => v.id),
      };

      if (isEditing && slug) {
        // Create a copy without the extended properties for the API call
        response = await updateProduct(slug, productData);
      } else {
        // Create a copy without the extended properties for the API call
        response = await createProduct(productData);
      }

      // Now set productData.id if editing and response.id exists
      if (isEditing && response?.id) {
        productData.id = response.id;
      }

      const newProductId = response.id;

      // Upload new images
      if (selectedFiles.length > 0 && newProductId) {
        try {
          const uploadedResults = await Promise.all(
            selectedFiles.map(async (file) => {
              try {
                const uploadedImageData = await uploadImage(
                  file.file,
                  slugToSave,
                  contentType,
                  newProductId
                );
                return { ...file, uploadedImageData };
              } catch (err) {
                return err;
              }
            })
          );

          const successfulUploads = uploadedResults.filter(
            (
              item
            ): item is ImageFile & { uploadedImageData: UploadedImageData } =>
              item !== null &&
              item !== undefined &&
              typeof item === 'object' &&
              'uploadedImageData' in item
          );

          if (successfulUploads.length > 0) {
            // Save each image URL to Django
            await Promise.all(
              successfulUploads.map((item, idx) => {
                return saveImageUrlToDB(
                  item.uploadedImageData.url,
                  item.uploadedImageData.title,
                  item.uploadedImageData.contentId,
                  contentTypeId ?? 0,
                  idx + 1 // or uploadedImageData.order if available
                );
              })
            );
          }

          setSelectedFiles([]);
        } catch (err) {
          console.error('❌ Unexpected error during batch upload:', err);
          setError('Unexpected error during image upload');
          setShowErrorModal(true);
        }
      }

      // Update image orders
      if (galleryImages.length > 0) {
        try {
          for (const image of galleryImages) {
            if (image.id !== 0) {
              await updateImage(image.id, { order: image.order });
            }
          }
        } catch (error) {
          console.error('Error updating image orders:', error);
        }
      }

      if (newProductId) {
        setShowSuccessModal(true);
        if (!isEditing) {
          // Navigate to edit page after successful creation
          setTimeout(() => {
            router.push(`/admin/products/add-product?slug=${response.slug}`);
          }, 1500);
        }
      }
    } catch (error) {
      console.error(
        `Error ${isEditing ? 'updating' : 'creating'} ${contentType}:`,
        error
      );
      setError(
        `Error ${
          isEditing ? 'updating' : 'creating'
        } ${contentType}. Please try again.`
      );
      setShowErrorModal(true);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isEditing) {
      // If editing, go back to the product view
      router.push(`/${contentType}s/${slug}`);
    } else {
      // If creating new, go to products list
      router.push('/admin/products');
    }
  };

  useEventListener('mousedown', handleClickOutside, isEditingDate);

  // Loading skeleton for SSR compatibility
  if (!isClient) {
    return (
      <div className="min-h-screen bg-slate-50/50">
        <div className="mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              <div className="lg:col-span-3 space-y-4">
                <div className="h-10 bg-gray-200 rounded"></div>
                <div className="h-10 bg-gray-200 rounded"></div>
                <div className="h-64 bg-gray-200 rounded"></div>
              </div>
              <div className="lg:col-span-1 space-y-4">
                <div className="h-32 bg-gray-200 rounded"></div>
                <div className="h-48 bg-gray-200 rounded"></div>
                <div className="h-48 bg-gray-200 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading && contentLoading) {
    return (
      <div className="min-h-screen bg-slate-50/50">
        <div className="mx-auto">
          <div className="flex items-center justify-center min-h-[400px]">
            <LoadingSpinner />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <div className="mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{pageTitle}</h1>
              <p className="mt-1 text-sm text-gray-600">{pageDescription}</p>
              {isEditing && (
                <div className="mt-2 flex items-center gap-2 text-sm text-blue-600">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                  Editing: {slug}
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleCancel}
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-xl font-medium transition-all inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md focus:ring-2 focus:ring-gray-400 focus:outline-none"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                {isEditing ? 'Cancel' : 'Back to Products'}
              </button>

              {isEditing && status?.toLowerCase() !== 'draft' ? (
                <Link
                  href={`/shop/${slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#ff003eeb] hover:bg-orange-600 text-white px-4 py-2 rounded-xl font-medium transition-all inline-flex items-center justify-center gap-2 shadow-sm hover:shadow-md focus:ring-2 focus:ring-blue-400 focus:outline-none"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                  </svg>
                  View Product
                </Link>
              ) : isEditing ? (
                <span
                  className="bg-gray-100 text-gray-400 cursor-not-allowed px-4 py-2 rounded-xl font-medium inline-flex items-center justify-center gap-2 border border-gray-200 select-none opacity-70"
                  title="Draft products cannot be viewed on store"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                  </svg>
                  View Product
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && !showErrorModal && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-red-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{error}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Basic Information */}
              <div className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                <h2 className="text-lg font-semibold tracking-tight text-slate-800 mb-6">
                  Basic Information
                </h2>

                <div className="space-y-6">
                  {/* Title */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        className="block text-sm font-medium text-slate-600"
                        htmlFor="title"
                      >
                        Product Title <span className="text-red-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={generateNomenclatureTitle}
                        className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800 rounded-lg font-semibold transition-colors"
                        title="Generates title based on Category, Part Number and Compatible Vehicles"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                        </svg>
                        Auto-Generate Name
                      </button>
                    </div>
                    <input
                      id="title"
                      type="text"
                      value={title}
                      onChange={handleTitleChange}
                      className={`w-full px-3 py-2 border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 transition-all duration-300 ${
                        validationErrors.title
                          ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10'
                          : 'border-slate-200 focus:border-blue-500 focus:ring-[#FF003E]/10'
                      }`}
                      placeholder="Enter product title"
                      onBlur={() => {
                        if (!title.trim()) {
                          setValidationErrors((prev) => ({ ...prev, title: 'Product title is required' }));
                        }
                      }}
                    />
                    {validationErrors.title && (
                      <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        {validationErrors.title}
                      </p>
                    )}
                  </div>

                  {/* URL Slug */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2">
                      Product URL
                    </label>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-500">{baseURL}</span>
                      {isEditingSlug ? (
                        <div className="flex items-center space-x-2">
                          <input
                            id="slug"
                            type="text"
                            value={postSlug}
                            onChange={(e) => setPostSlug(e.target.value)}
                            className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#FF003E]/10 focus:border-blue-500 transition-all duration-300 focus:border-blue-500"
                            placeholder="product-slug"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!postSlug) {
                                setPostSlug(slugify(title));
                              }
                              setIsEditingSlug(false);
                            }}
                            className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            OK
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingSlug(false)}
                            className="px-2 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <span className="text-sm text-gray-900">
                            {postSlug ||
                              slugify(title) ||
                              'auto-generated-from-title'}
                          </span>
                          {/* Always show edit button - remove the !isEditing condition */}
                          <button
                            type="button"
                            onClick={() => setIsEditingSlug(true)}
                            className="text-blue-600 hover:text-blue-800 text-sm transition-colors"
                          >
                            Edit
                          </button>
                          {/* Add regenerate button for convenience */}
                          <button
                            type="button"
                            onClick={() => setPostSlug(slugify(title))}
                            className="text-green-600 hover:text-green-800 text-sm transition-colors"
                            title="Generate slug from title"
                          >
                            Regenerate
                          </button>
                        </div>
                      )}
                    </div>
                    {isEditing && (
                      <p className="mt-1 text-xs text-gray-500">
                        Changing the URL will break existing links to this
                        product
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Short Description */}
              <div id="shortDescription" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                  <StarBoundTextEditor
                    value={shortDescription}
                    onChange={(val) => {
                      setShortDescription(val);
                      const textLen = val.replace(/<[^>]*>/g, '').trim().length;
                      if (!val.trim()) {
                        setValidationErrors((prev) => ({ ...prev, shortDescription: 'Short description is required' }));
                      } else if (textLen > 500) {
                        setValidationErrors((prev) => ({
                          ...prev,
                          shortDescription: `Short description cannot exceed 500 characters (currently ${textLen} characters)`
                        }));
                      } else {
                        setValidationErrors((prev) => ({ ...prev, shortDescription: '' }));
                      }
                    }}
                    title="Short Description"
                    required={true}
                    hasError={!!validationErrors.shortDescription}
                  />

                  <div className="flex items-center justify-between mt-2.5">
                    <p className="text-xs text-gray-500">
                      Rich text and HTML supported. Max 500 characters.
                    </p>
                    {(() => {
                      const len = shortDescription.replace(/<[^>]*>/g, '').trim().length;
                      const remaining = 500 - len;
                      const isOver = len > 500;
                      const isWarning = len > 460 && len <= 500;
                      return (
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full transition-all duration-200 ${
                            isOver
                              ? 'bg-red-100 text-red-700 ring-1 ring-red-300'
                              : isWarning
                              ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {len} / 500 ({remaining >= 0 ? `${remaining} remaining` : `${Math.abs(remaining)} over limit`})
                        </span>
                      );
                    })()}
                  </div>

                {validationErrors.shortDescription && (
                  <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1 font-medium">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    {validationErrors.shortDescription}
                  </p>
                )}
              </div>

              {/* Pricing */}
              <div className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                <h2 className="text-lg font-semibold tracking-tight text-slate-800 mb-6">
                  Pricing & Inventory
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div>
                    <label
                      className="block text-sm font-medium text-slate-600 mb-2"
                      htmlFor="price"
                    >
                      Price <span className="text-red-500">*</span>
                    </label>
                    <div className={`flex items-center border rounded-xl bg-slate-50 overflow-hidden transition-all duration-300 focus-within:bg-white focus-within:ring-4 ${
                      validationErrors.price
                        ? 'border-red-300 focus-within:border-red-500 focus-within:ring-red-500/10'
                        : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-500/10'
                    }`}>
                      <span className="pl-3 pr-2 text-gray-500 whitespace-nowrap select-none">
                        {baseCurrencySymbol}
                      </span>
                      <FormattedNumberInput
                        id="price"
                        value={price}
                        onChange={handlePriceChange}
                        className="w-full py-2 pr-3 bg-transparent focus:outline-none"
                        placeholder="0.00"
                        onBlur={() => {
                          if (!price || price <= 0) {
                            setValidationErrors((prev) => ({ ...prev, price: 'Valid price is required' }));
                          }
                        }}
                      />
                    </div>
                    {validationErrors.price && (
                      <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        {validationErrors.price}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className="block text-sm font-medium text-slate-600 mb-2"
                      htmlFor="originalPrice"
                    >
                      Original Price
                    </label>
                    <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 overflow-hidden transition-all duration-300 focus-within:bg-white focus-within:ring-4 focus-within:border-blue-500 focus-within:ring-blue-500/10">
                      <span className="pl-3 pr-2 text-gray-500 whitespace-nowrap select-none">
                        {baseCurrencySymbol}
                      </span>
                      <FormattedNumberInput
                        id="originalPrice"
                        value={originalPrice}
                        onChange={(e) =>
                          setOriginalPrice(
                            e.target.value ? Number(e.target.value) : null
                          )
                        }
                        className="w-full py-2 pr-3 bg-transparent focus:outline-none"
                        placeholder="0.00"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      For showing discounts
                    </p>
                  </div>

                  <div>
                    <label
                      className="block text-sm font-medium text-slate-600 mb-2"
                      htmlFor="stockQuantity"
                    >
                      Stock Quantity
                    </label>
                    <FormattedNumberInput
                      id="stockQuantity"
                      isInteger={true}
                      value={stockQuantity}
                      onChange={(e) =>
                        setStockQuantity(
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#FF003E]/10 focus:border-blue-500 transition-all duration-300"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label
                      className="block text-sm font-medium text-slate-600 mb-2"
                      htmlFor="sku"
                    >
                      SKU <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="sku"
                      type="text"
                      value={sku}
                      onChange={(e) => {
                        setSku(e.target.value);
                        if (e.target.value.trim()) {
                          setValidationErrors((prev) => ({ ...prev, sku: '' }));
                        }
                      }}
                      className={`w-full px-3 py-2 border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#FF003E]/10 transition-all duration-300 ${
                        validationErrors.sku
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 focus:border-blue-500'
                      }`}
                      placeholder="Product SKU"
                    />
                    {validationErrors.sku && (
                      <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        {validationErrors.sku}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className="block text-sm font-medium text-slate-600 mb-2"
                      htmlFor="partNumber"
                    >
                      Part Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="partNumber"
                      type="text"
                      value={partNumber}
                      onChange={(e) => {
                        setPartNumber(e.target.value);
                        if (e.target.value.trim()) {
                          setValidationErrors((prev) => ({ ...prev, partNumber: '' }));
                        }
                      }}
                      className={`w-full px-3 py-2 border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 transition-all duration-300 ${
                        validationErrors.partNumber
                          ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10'
                          : 'border-slate-200 focus:border-blue-500 focus:ring-[#FF003E]/10'
                      }`}
                      placeholder="e.g., 15400-RTA-003"
                    />
                    {validationErrors.partNumber && (
                      <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        {validationErrors.partNumber}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Compatible Vehicles */}
              <div className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                <h2 className="text-lg font-semibold tracking-tight text-slate-800 mb-6">
                  Compatible Vehicles (Variants)
                </h2>
                
                <div className="border-gray-100 pt-2">
                  <CompatibleVehicleSelector 
                    selectedVehicles={compatibleVehicles}
                    onChange={setCompatibleVehicles}
                  />
                </div>
              </div>

              {/* Technical Specifications Section */}
              <div id="specifications" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-slate-800 flex items-center gap-2">
                      <svg className="w-5 h-5 text-[#C2002F]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                      </svg>
                      Technical Specifications & Parameters (Table Arrangement)
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                      Structured technical specifications display as a table in the product details page. Keep the Product Description below purely for product overviews and descriptive copy.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddSpecification()}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff003eeb] text-white text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#C2002F] transition-all shadow-sm shrink-0"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    Add Specification Row
                  </button>
                </div>

                {/* Quick-add suggestions */}
                <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
                    Quick-Add Suggested Parameters:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Manufacturer',
                      'Brand',
                      'Item Model / Part Number',
                      'Product Dimensions',
                      'Item Weight',
                      'Thread Size',
                      'Outer Diameter',
                      'Height',
                      'Micron Rating',
                      'Gasket Material',
                      'Anti-Drainback Valve',
                      'Bypass Valve Setting',
                      'Warranty Coverage',
                    ].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const last = specifications[specifications.length - 1];
                          if (last && !last.name && !last.value) {
                            handleSpecificationChange(specifications.length - 1, 'name', tag);
                          } else {
                            handleAddSpecification(tag, '');
                          }
                        }}
                        className="text-xs px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#ff003eeb] hover:text-[#C2002F] hover:shadow-sm font-medium transition-all"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Structured Table UI for Specifications */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
                  <table className="w-full text-left divide-y divide-slate-200">
                    <thead className="bg-slate-900 text-white text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4 font-bold w-12 text-center">#</th>
                        <th className="py-3.5 px-4 font-bold w-2/5">Technical Parameter / Field</th>
                        <th className="py-3.5 px-4 font-bold">Standard Value / Detail</th>
                        <th className="py-3.5 px-4 font-bold w-16 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {specifications.map((spec, index) => (
                        <tr key={index} className={`${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'} hover:bg-orange-50/20 transition-colors`}>
                          <td className="py-3 px-4 text-center text-xs font-bold text-slate-400">
                            {index + 1}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={spec.name}
                              onChange={(e) => handleSpecificationChange(index, 'name', e.target.value)}
                              placeholder="e.g. Thread Size, Dimensions"
                              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] font-semibold text-slate-800 transition-all placeholder:font-normal placeholder:text-slate-400"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={spec.value}
                              onChange={(e) => handleSpecificationChange(index, 'value', e.target.value)}
                              placeholder="e.g. M20 x 1.5, 295 g, 20 Microns"
                              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] text-slate-700 transition-all placeholder:text-slate-400"
                            />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveSpecification(index)}
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors inline-flex items-center justify-center"
                              title="Delete row"
                              aria-label="Delete row"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex justify-between items-center">
                  <span className="text-xs text-slate-500">
                    Total Specifications: <strong className="text-slate-800">{specifications.filter(s => s.name || s.value).length}</strong> parameter(s) configured
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddSpecification()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    Add Another Row
                  </button>
                </div>
              </div>

              {/* Product Key Highlights (Description Cards) */}
              <div id="highlights" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-slate-800 flex items-center gap-2">
                      <svg className="w-5 h-5 text-[#C2002F]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      Product Key Highlights (Description Cards)
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                      Customize the 4 visual feature cards displayed at the top of the product Description tab.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddHighlight()}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff003eeb] text-white text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-[#C2002F] transition-all shadow-sm shrink-0"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                    </svg>
                    Add Highlight Card
                  </button>
                </div>

                {/* Quick-add presets */}
                <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
                    Quick-Add Suggested Presets:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { title: 'OEM Precision Fit', desc: 'Direct replacement designed to exact manufacturer engineering specifications.', icon: 'shield' },
                      { title: 'High-Efficiency Media', desc: 'Synthetic micro-glass blend traps microscopic abrasives down to 20 microns.', icon: 'bolt' },
                      { title: 'Instant Startup Flow', desc: 'Silicone anti-drainback valve ensures immediate pressurized oil circulation.', icon: 'clock' },
                      { title: 'Quality Certified', desc: 'Manufactured to ISO 9001 and SAE standards with 12-month coverage.', icon: 'badge' },
                      { title: 'Heavy-Duty Casing', desc: 'High-strength cold-rolled steel shell resists burst pressure > 280 PSI.', icon: 'lock' },
                      { title: 'Eco-Friendly Filtration', desc: 'Extended service life reduces waste and promotes optimal fuel economy.', icon: 'leaf' },
                    ].map((preset, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => {
                          const last = highlights[highlights.length - 1];
                          if (last && !last.title && !last.description) {
                            handleHighlightChange(highlights.length - 1, 'title', preset.title);
                            handleHighlightChange(highlights.length - 1, 'description', preset.desc);
                            handleHighlightChange(highlights.length - 1, 'icon', preset.icon);
                          } else {
                            handleAddHighlight(preset.title, preset.desc, preset.icon);
                          }
                        }}
                        className="text-xs px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#ff003eeb] hover:text-[#C2002F] hover:shadow-sm font-medium transition-all"
                      >
                        + {preset.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dynamic Highlights List */}
                <div className="space-y-4">
                  {highlights.map((item, index) => (
                    <div
                      key={index}
                      className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl hover:border-slate-300 transition-all flex flex-col md:flex-row items-stretch md:items-center gap-3"
                    >
                      <div className="w-full md:w-36 shrink-0">
                        <label className="block text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1">
                          Card Icon
                        </label>
                        <select
                          value={item.icon || 'shield'}
                          onChange={(e) => handleHighlightChange(index, 'icon', e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] text-slate-800 font-medium transition-all"
                        >
                          <option value="shield">🛡️ Shield / OEM</option>
                          <option value="bolt">⚡ Bolt / Efficiency</option>
                          <option value="clock">⏱️ Clock / Speed</option>
                          <option value="badge">📜 Badge / Certified</option>
                          <option value="wrench">🔧 Wrench / Fitment</option>
                          <option value="lock">🔒 Lock / Pressure</option>
                          <option value="star">⭐ Star / Premium</option>
                          <option value="leaf">🍃 Leaf / Eco</option>
                        </select>
                      </div>

                      <div className="flex-1">
                        <label className="block text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1">
                          Card Title
                        </label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => handleHighlightChange(index, 'title', e.target.value)}
                          placeholder="e.g. OEM Precision Fit"
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] font-bold text-slate-900 transition-all placeholder:font-normal placeholder:text-slate-400"
                        />
                      </div>

                      <div className="flex-1 md:flex-[1.5]">
                        <label className="block text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1">
                          Card Description / Summary
                        </label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleHighlightChange(index, 'description', e.target.value)}
                          placeholder="e.g. Direct replacement designed to exact engineering specifications."
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] text-slate-700 transition-all placeholder:text-slate-400"
                        />
                      </div>

                      <div className="flex items-end md:items-center pt-2 md:pt-5 justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveHighlight(index)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors inline-flex items-center justify-center"
                          title="Delete card"
                          aria-label="Delete card"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div id="description" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                  <StarBoundTextEditor
                    value={description}
                    onChange={handleDescriptionChange}
                    title="Product Description"
                    required={true}
                    hasError={!!validationErrors.description}
                  />
                {validationErrors.description && (
                  <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    {validationErrors.description}
                  </p>
                )}
              </div>

              {/* Additional Information */}
              <div id="additionalInfo" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
                  <StarBoundTextEditor
                    value={additionalInfo}
                    onChange={handleAdditionalInfoChange}
                    title="Additional Information"
                    required={true}
                    hasError={!!validationErrors.additionalInfo}
                  />
                {validationErrors.additionalInfo && (
                  <p className="mt-1.5 text-sm text-red-500 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    {validationErrors.additionalInfo}
                  </p>
                )}
              </div>
            </form>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Publish */}
            <div className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6 space-y-5">
              <h3 className="text-lg font-semibold tracking-tight text-slate-800">Publish</h3>

              <div className="space-y-5">
                {/* Date */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    {isEditing ? 'Last Modified' : 'Posted On'}
                  </label>

                  {isEditingDate ? (
                    <input
                      id="date"
                      type="datetime-local"
                      value={date}
                      ref={inputRef}
                      onChange={handleDateChange}
                      onBlur={() => setIsEditingDate(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setIsEditingDate(false);
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#FF003E]/10 focus:border-blue-500 transition-all duration-300"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingDate(true)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm text-left hover:bg-gray-100 transition"
                    >
                      {date
                        ? new Date(date).toLocaleString()
                        : new Date().toLocaleString()}
                    </button>
                  )}
                </div>

                {/* Status */}
                <div className="space-y-2">
                  <label
                    htmlFor="status-button"
                    className="text-sm font-medium text-gray-700"
                  >
                    Status
                  </label>
                  <div ref={statusMenuRef} className="relative">
                    <button
                      type="button"
                      id="status-button"
                      onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)}
                      className="relative w-full cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-left shadow-sm transition-all duration-300 ease-in-out hover:border-gray-400 hover:shadow-md focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-[#FF003E]/10"
                    >
                      <span className="block truncate capitalize">
                        {status}
                      </span>
                      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                        <svg
                          className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${isStatusMenuOpen ? 'rotate-180' : ''}`}
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            fillRule="evenodd"
                            d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </span>
                    </button>

                    <div
                      className={`absolute z-10 mt-1 w-full origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none transition ease-out duration-100 ${isStatusMenuOpen ? 'transform opacity-100 scale-100' : 'transform opacity-0 scale-95 pointer-events-none'}`}
                      role="menu"
                      aria-orientation="vertical"
                      aria-labelledby="status-button"
                    >
                      <div className="py-1" role="none">
                        <button
                          type="button"
                          onClick={() => {
                            setStatus('draft');
                            setIsStatusMenuOpen(false);
                          }}
                          className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                          role="menuitem"
                        >
                          Draft
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStatus('published');
                            setIsStatusMenuOpen(false);
                          }}
                          className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                          role="menuitem"
                        >
                          Published
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-4 pt-4 mt-2">
                {/* Primary Button */}
                <button
                  type="submit"
                  onClick={handleSubmit}
                  disabled={saving || loading}
                  className={`w-full bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-orange-600 hover:to-[#FF003E] disabled:from-blue-400 disabled:to-indigo-400 text-white font-medium text-[12px] xs:text-base py-2.5 md:py-3.5 rounded-xl flex items-center justify-center transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-0.5 ring-1 ring-inset ring-white/10`}
                >
                  {saving ? (
                    <>
                      <InlineLoaderIcon className="mr-2 w-4 h-4 md:w-5 md:h-5" />
                      {isEditing ? 'Updating...' : 'Saving...'}
                    </>
                  ) : (
                    <>
                      <svg
                        className="mr-2 w-3 h-3 md:w-4 md:h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {submitButtonText}
                    </>
                  )}
                </button>

                {/* Secondary Buttons */}
                <div className="flex gap-3 flex-wrap w-full">
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={saving}
                    className="flex-1 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white font-medium text-[12px] xs:text-base py-2.5 md:py-3 rounded-xl flex items-center justify-center transition shadow-sm hover:shadow-md"
                  >
                    Cancel
                  </button>

                  {isEditing && (
                    <Link
                      href={`/shop/${slug}`}
                      target="_blank"
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium text-[12px] xs:text-base py-2.5 md:py-3 rounded-xl flex items-center justify-center transition shadow-sm hover:shadow-md"
                    >
                      <svg
                        className="w-3 h-3 md:w-3 md:h-3 mr-1"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                      View
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Categories */}
            <div id="categories" className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
              <h3 className="text-lg font-semibold tracking-tight text-slate-800 mb-4">
                Categories <span className="text-red-500">*</span>
              </h3>

              {categories.length > 0 ? (
                <div className="max-h-64 overflow-y-auto space-y-1">
                  {categories.map((category: Category) => {
                    const hasChildren =
                      category.children && category.children.length > 0;
                    const isParentChecked = selectedCategories.some(
                      (selectedCategory) => selectedCategory.id === category.id
                    );
                    const isExpanded = expandedCategories.has(category.id);

                    // Count selected subcategories
                    const selectedSubcategoriesCount = hasChildren
                      ? category.children.filter((child) =>
                          selectedCategories.some(
                            (selected) => selected.id === child.id
                          )
                        ).length
                      : 0;

                    return (
                      <div key={category.id} className="space-y-1">
                        {/* Parent Category */}
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => toggleCategoryExpansion(category.id)}
                            className="p-1 hover:bg-gray-100 rounded transition-colors"
                          >
                            {hasChildren ? (
                              <svg
                                className={`w-3 h-3 text-gray-400 transition-transform ${
                                  isExpanded ? 'rotate-90' : ''
                                }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 5l7 7-7 7"
                                />
                              </svg>
                            ) : (
                              // Spacer div to preserve layout
                              <div className="w-3 h-3" />
                            )}
                          </button>

                          <label className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 p-2 rounded transition-colors flex-1">
                            <input
                              type="checkbox"
                              checked={isParentChecked}
                              onChange={() => handleCategoryChange(category)}
                              className="h-4 w-4 text-blue-600 focus:ring-[#ff003eeb] border-gray-300 rounded"
                            />
                            <span className="text-sm font-medium text-gray-800">
                              {category.name}
                            </span>
                            {hasChildren && (
                              <span className="text-xs text-gray-500 ml-auto">
                                ({category.children.length})
                                {selectedSubcategoriesCount > 0 && (
                                  <span className="bg-blue-100 text-blue-800 ml-1 px-2 py-1 rounded-full mr-2">
                                    {selectedSubcategoriesCount} +
                                  </span>
                                )}
                              </span>
                            )}
                          </label>
                        </div>

                        {/* Subcategories */}
                        {hasChildren && isExpanded && (
                          <div className="ml-4 space-y-1 border-l-2 border-gray-100 pl-3">
                            {category.children.map((subcategory: Category) => {
                              const isSubcategoryChecked =
                                selectedCategories.some(
                                  (selectedCategory) =>
                                    selectedCategory.id === subcategory.id
                                );

                              return (
                                <label
                                  key={subcategory.id}
                                  className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 p-2 rounded transition-colors group"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSubcategoryChecked}
                                    onChange={() =>
                                      handleCategoryChange(subcategory)
                                    }
                                    className="h-3 w-3 text-blue-600 focus:ring-[#ff003eeb] border-gray-300 rounded"
                                  />
                                  <span className="text-xs text-gray-600 group-hover:text-gray-800">
                                    {subcategory.name}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No categories available</p>
              )}

              {validationErrors.categories && (
                <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  {validationErrors.categories}
                </p>
              )}
            </div>

            {/* Images */}
            <div className="bg-white/80 backdrop-blur-xl shadow-sm ring-1 ring-gray-900/5 rounded-2xl p-6">
              <h3 className="text-lg font-semibold tracking-tight text-slate-800 mb-4">
                Product Images
              </h3>
              <GalleryImageUpload
                setSelectedFiles={setSelectedFiles}
                galleryImages={galleryImages}
                setGalleryImages={setGalleryImages}
                setDeletedImages={setDeletedImages}
                contentType={contentType}
              />
            </div>

            {/* Danger Zone (only when editing an existing product) */}
            {isEditing && (slug || postSlug) && (
              <DangerZone
                entityLabel="Product"
                itemTitle={title}
                onDelete={handleDeleteProduct}
                disabled={saving}
              />
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <ModalAlert
        isOpen={showErrorModal}
        title="Error"
        message={error || 'An unexpected error occurred.'}
        onClose={() => {
          setShowErrorModal(false);
          setError(null);
        }}
        onConfirm={() => {
          setShowErrorModal(false);
          setError(null);
        }}
        confirmText="OK"
        cancelText=""
      />

      <ModalAlert
        isOpen={showSuccessModal}
        title="Success"
        message={`${capitalizeFirstLetter(contentType)} ${
          isEditing ? 'updated' : 'created'
        } successfully`}
        onClose={() => {
          setShowSuccessModal(false);
        }}
        onConfirm={() => {
          setShowSuccessModal(false);
        }}
        confirmText="OK"
        cancelText=""
        extraText={status?.toLowerCase() !== 'draft' ? "View Product" : undefined}
        onExtraAction={status?.toLowerCase() !== 'draft' ? () => {
          setShowSuccessModal(false);
          if (postSlug) {
            window.open(`/shop/${postSlug}`, '_blank');
          }
        } : undefined}
      />
    </div>
  );
}


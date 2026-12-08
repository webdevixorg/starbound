import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetchSubCategories } from '@/services/api';
import { fetchSubLocations } from '@/services/apiProducts';
import {
  Category,
  SubCategory,
  Location,
  SubLocation,
  Filter,
} from '@/types/types';

interface UseFiltersProps {
  categories: Category[];
  subCategories: SubCategory[];
  locations: Location[];
  subLocations: SubLocation[];
  setSubCategories: (value: SubCategory[]) => void;
  setSubLocations: (value: SubLocation[]) => void;
}

const useFilters = ({
  categories,
  subCategories,
  locations,
  subLocations,
  setSubCategories,
  setSubLocations,
}: UseFiltersProps) => {
  const [filters, setFilters] = useState<Filter[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();

  // Use refs to store current values and avoid stale closures
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const categoriesRef = useRef(categories);
  const locationsRef = useRef(locations);
  const subCategoriesRef = useRef(subCategories);
  const subLocationsRef = useRef(subLocations);
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  // Helper function to update URL with current filters
  const updateURL = useCallback(
    (updatedFilters: Filter[]) => {
      const params = new URLSearchParams(
        searchParamsRef.current?.toString() || ''
      );

      // Clear existing category, location, and pagination params (filter changes reset to page 1)
      params.delete('category');
      params.delete('subcategory');
      params.delete('location');
      params.delete('sublocation');
      params.delete('page');

      // Add current filters to URL
      updatedFilters.forEach((filter) => {
        if (filter.type === 'categories') {
          const category = categoriesRef.current.find(
            (cat) => cat.id === filter.id
          );
          if (category?.slug) {
            params.set('category', category.slug.trim());
          }
        } else if (filter.type === 'subcategories') {
          const subcategory = subCategoriesRef.current.find(
            (sub) => sub.id === filter.id
          );
          const slug =
            subcategory?.slug?.trim() ||
            subcategory?.name?.toLowerCase().replace(/\s+/g, '-');
          if (slug) {
            params.set('subcategory', slug);
          }
        } else if (filter.type === 'locations') {
          const location = locationsRef.current.find(
            (loc) => loc.id === filter.id
          );
          if (location?.name) {
            const slug = location.name.toLowerCase().replace(/\s+/g, '-');
            params.set('location', slug);
          }
        } else if (filter.type === 'sublocations') {
          const sublocation = subLocationsRef.current.find(
            (sub) => sub.id === filter.id
          );
          if (sublocation?.name) {
            const slug = sublocation.name.toLowerCase().replace(/\s+/g, '-');
            params.set('sublocation', slug);
          }
        }
      });

      const nextQuery = params.toString();
      const newUrl = `/shop${nextQuery ? '?' + nextQuery : ''}`;
      const currentQuery = searchParamsRef.current?.toString() || '';
      const currentUrl = `/shop${currentQuery ? '?' + currentQuery : ''}`;
      if (newUrl !== currentUrl) {
        if (typeof window !== 'undefined') {
          // Use History API so Next.js updates searchParams on the client without triggering
          // an RSC navigation or re-suspending the shop page/sidebar.
          window.history.pushState(null, '', newUrl);
        } else {
          router.push(newUrl, { scroll: false });
        }
      }
    },
    [router]
  );

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  useEffect(() => {
    locationsRef.current = locations;
  }, [locations]);

  useEffect(() => {
    subCategoriesRef.current = subCategories;
  }, [subCategories]);

  useEffect(() => {
    subLocationsRef.current = subLocations;
  }, [subLocations]);

  // Helper function to get filter name by type and id - MOVED TO TOP
  const getFilterName = useCallback(
    (type: string, id: number): string => {
      switch (type) {
        case 'categories':
          return (
            categoriesRef.current.find((item) => item.id === id)?.name ||
            `Category ${id}`
          );
        case 'subcategories':
          return (
            subCategoriesRef.current.find((item) => item.id === id)?.name ||
            `Subcategory ${id}`
          );
        case 'locations':
          return (
            locationsRef.current.find((item) => item.id === id)?.name ||
            `Location ${id}`
          );
        case 'sublocations':
          return (
            subLocationsRef.current.find((item) => item.id === id)?.name ||
            `Sublocation ${id}`
          );
        default:
          return `Filter ${id}`;
      }
    },
    [] // No dependencies since we use refs
  );

  const handleFilterChange = useCallback(
    async (
      type: 'locations' | 'sublocations' | 'categories' | 'subcategories',
      id: number
    ) => {
      const prevFilters = filtersRef.current;
      const isFilterSelected = prevFilters.some(
        (filter) => filter.id === id && filter.type === type
      );
      let updatedFilters: Filter[] = [...prevFilters];

      if (type === 'categories') {
        if (isFilterSelected) {
          // If a subcategory is active under this parent, step back to the parent's subcategory list
          const hasSubCategory = prevFilters.some(
            (f) => f.type === 'subcategories'
          );
          if (hasSubCategory) {
            updatedFilters = prevFilters.filter(
              (f) => f.type !== 'subcategories'
            );
          } else {
            updatedFilters = prevFilters.filter(
              (f) => f.type !== 'categories' && f.type !== 'subcategories'
            );
            setSubCategories([]);
          }
        } else {
          // Replace any previously selected parent category & clear subcategories
          const filterName = getFilterName(type, id);
          updatedFilters = [
            ...prevFilters.filter(
              (f) => f.type !== 'categories' && f.type !== 'subcategories'
            ),
            { type, id, name: filterName },
          ];
        }
      } else if (type === 'subcategories') {
        updatedFilters = prevFilters.filter(
          (f) => f.type !== 'subcategories'
        );
        if (!isFilterSelected) {
          const filterName = getFilterName(type, id);
          updatedFilters.push({ type, id, name: filterName });
        }
      } else if (type === 'locations') {
        if (isFilterSelected) {
          const hasSubLocation = prevFilters.some(
            (f) => f.type === 'sublocations'
          );
          if (hasSubLocation) {
            updatedFilters = prevFilters.filter(
              (f) => f.type !== 'sublocations'
            );
          } else {
            updatedFilters = prevFilters.filter(
              (f) => f.type !== 'locations' && f.type !== 'sublocations'
            );
            setSubLocations([]);
          }
        } else {
          const filterName = getFilterName(type, id);
          updatedFilters = [
            ...prevFilters.filter(
              (f) => f.type !== 'locations' && f.type !== 'sublocations'
            ),
            { type, id, name: filterName },
          ];
        }
      } else if (type === 'sublocations') {
        updatedFilters = prevFilters.filter(
          (f) => f.type !== 'sublocations'
        );
        if (!isFilterSelected) {
          const filterName = getFilterName(type, id);
          updatedFilters.push({ type, id, name: filterName });
        }
      }

      setFilters(updatedFilters);
      updateURL(updatedFilters);

      // Populate subcategories when a parent category is selected
      if (
        type === 'categories' &&
        updatedFilters.some((f) => f.type === 'categories' && f.id === id)
      ) {
        const selectedCat = categoriesRef.current.find((cat) => cat.id === id);
        if (selectedCat) {
          if (Array.isArray(selectedCat.children) && selectedCat.children.length > 0) {
            setSubCategories(
              selectedCat.children.map((ch) => ({
                id: ch.id,
                name: ch.name,
                slug: ch.slug,
                parent_id: id,
              }))
            );
          } else {
            try {
              const subCategoriesData = await fetchSubCategories(id);
              setSubCategories(subCategoriesData || []);
            } catch (error) {
              console.error('Error fetching subcategories:', error);
            }
          }
        }
      }

      // Fetch sublocations when a location is selected
      if (
        type === 'locations' &&
        updatedFilters.some((f) => f.type === 'locations' && f.id === id)
      ) {
        const selectedLoc = locationsRef.current.find((loc) => loc.id === id);
        if (selectedLoc) {
          try {
            const subLocationsData = await fetchSubLocations(id);
            setSubLocations(subLocationsData || []);
          } catch (error) {
            console.error('Error fetching sublocations:', error);
          }
        }
      }
    },
    [getFilterName, setSubCategories, setSubLocations, updateURL]
  );

  const handleBack = useCallback(
    (type: 'locations' | 'categories') => {
      const prevFilters = filtersRef.current;

      if (type === 'categories') {
        const hasSubCategory = prevFilters.some(
          (filter) => filter.type === 'subcategories'
        );

        if (hasSubCategory) {
          // Step back one level: keep parent category & subcategory list, clear only the active subcategory
          const updatedFilters = prevFilters.filter(
            (filter) => filter.type !== 'subcategories'
          );
          setFilters(updatedFilters);
          updateURL(updatedFilters);
          return;
        }

        // Already at parent category level: step back to All Categories
        const updatedFilters = prevFilters.filter(
          (filter) =>
            filter.type !== 'categories' && filter.type !== 'subcategories'
        );
        setFilters(updatedFilters);
        setSubCategories([]);
        updateURL(updatedFilters);
        return;
      }

      if (type === 'locations') {
        const hasSubLocation = prevFilters.some(
          (filter) => filter.type === 'sublocations'
        );

        if (hasSubLocation) {
          const updatedFilters = prevFilters.filter(
            (filter) => filter.type !== 'sublocations'
          );
          setFilters(updatedFilters);
          updateURL(updatedFilters);
          return;
        }

        const updatedFilters = prevFilters.filter(
          (filter) =>
            filter.type !== 'locations' && filter.type !== 'sublocations'
        );
        setFilters(updatedFilters);
        setSubLocations([]);
        updateURL(updatedFilters);
      }
    },
    [setSubCategories, setSubLocations, updateURL]
  );

  const handleClearAllFilters = useCallback(() => {
    setFilters([]);
    setSubCategories([]);
    setSubLocations([]);
    updateURL([]);
  }, [setSubCategories, setSubLocations, updateURL]);

  const removeFilter = useCallback(
    (filterId: number, filterType?: string) => {
      const prevFilters = filtersRef.current;
      const filterToRemove = prevFilters.find(
        (f) => f.id === filterId && (!filterType || f.type === filterType)
      );

      let updatedFilters: Filter[];
      if (filterToRemove?.type === 'categories') {
        updatedFilters = prevFilters.filter(
          (f) => f.type !== 'categories' && f.type !== 'subcategories'
        );
        setSubCategories([]);
      } else if (filterToRemove?.type === 'locations') {
        updatedFilters = prevFilters.filter(
          (f) => f.type !== 'locations' && f.type !== 'sublocations'
        );
        setSubLocations([]);
      } else {
        updatedFilters = prevFilters.filter(
          (f) => !(f.id === filterId && (!filterType || f.type === filterType))
        );
      }

      setFilters(updatedFilters);
      updateURL(updatedFilters);
    },
    [setSubCategories, setSubLocations, updateURL]
  );

  // Return filter data instead of JSX elements
  const filterList = useMemo(() => {
    return filters.map((filter) => ({
      id: filter.id,
      name: filter.name,
      type: filter.type,
      onClick: () => removeFilter(filter.id, filter.type),
    }));
  }, [filters, removeFilter]);

  // Return filter data with enriched information
  const filterData = useMemo(() => {
    return filters.map((filter) => ({
      id: filter.id,
      name: filter.name,
      type: filter.type,
      canRemove: true,
    }));
  }, [filters]);

  return {
    filters,
    setFilters,
    handleFilterChange,
    handleBack,
    handleClearAllFilters,
    removeFilter,
    filterList,
    filterData,
  };
};

export default useFilters;

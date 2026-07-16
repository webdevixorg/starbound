'use client';

import React from 'react';
import CollapsibleSection from '@/components/PageComponents/Sidebar/ProfileSidebar/CollapsibleSection';
import { Location, SubLocation, Filter } from '@/types/types';

interface LocationFilterProps {
  locations: Location[];
  subLocations: SubLocation[];
  filters: Filter[];
  isOpen: boolean;
  onToggle: React.Dispatch<React.SetStateAction<boolean>>;
  onFilterChange: (type: string, id: number) => void;
  onBack: (type: 'locations') => void;
}

const LocationFilter = ({
  locations,
  subLocations,
  filters,
  isOpen,
  onFilterChange,
  onBack,
}: LocationFilterProps) => {
  return (
    <div className="mb-6">
      <h4 className="text-[14px] font-bold text-gray-900 uppercase tracking-wider mb-4">Location</h4>
      <div className="max-h-64 overflow-y-auto scrollbar-thin scrollbar-track-gray-50 scrollbar-thumb-gray-200 pr-2">
        <ul className="space-y-3">
          {filters.some((filter) => filter.type === 'locations') ? (
            <>
              <li>
                <button
                  onClick={() => onBack('locations')}
                  className="text-[13px] text-gray-500 hover:text-orange-600 transition-colors cursor-pointer flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                  Back to Locations
                </button>
              </li>
              {filters
                .filter((filter) => filter.type === 'locations')
                .map((filterLocation) => (
                  <li key={filterLocation.id}>
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input type="checkbox" readOnly checked className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500" />
                      <span
                        className="text-[13px] font-bold text-gray-900 group-hover:text-orange-600 transition-colors"
                        onClick={() =>
                          onFilterChange('locations', filterLocation.id)
                        }
                      >
                        {
                          locations.find((loc) => loc.id === filterLocation.id)
                            ?.name
                        }
                      </span>
                    </label>
                  </li>
                ))}

              {filters.some((filter) => filter.type === 'sublocations') ? (
                <>
                  {filters
                    .filter((filter) => filter.type === 'sublocations')
                    .map((filterSubLocation) => (
                      <li key={filterSubLocation.id} className="ml-6">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input type="checkbox" readOnly checked className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500" />
                          <span className="text-[13px] text-gray-900 group-hover:text-orange-600 transition-colors">
                            {
                              subLocations.find(
                                (subloc) => subloc.id === filterSubLocation.id
                              )?.name
                            }
                          </span>
                        </label>
                      </li>
                    ))}
                </>
              ) : (
                subLocations.map((subLocation) => (
                  <li
                    key={subLocation.id}
                    className="ml-6"
                    onClick={() =>
                      onFilterChange('sublocations', subLocation.id)
                    }
                  >
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input type="checkbox" readOnly checked={false} className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500" />
                      <span className="text-[13px] text-gray-600 group-hover:text-orange-600 transition-colors">
                        {subLocation.name}
                      </span>
                    </label>
                  </li>
                ))
              )}
            </>
          ) : (
            locations.map((location) => (
              <li
                key={location.id}
                onClick={() => onFilterChange('locations', location.id)}
              >
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input type="checkbox" readOnly checked={false} className="w-4 h-4 text-orange-600 rounded border-gray-300 focus:ring-orange-500" />
                  <span className="text-[13px] text-gray-600 group-hover:text-orange-600 transition-colors">
                    {location.name}
                  </span>
                </label>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
};

export default LocationFilter;

'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';

export interface SelectedVehicle {
  brand: string;
  model: string;
  engine?: string;
  year?: string;
  chassisCode?: string;
}

interface VehicleContextType {
  selectedVehicle: SelectedVehicle | null;
  setSelectedVehicle: (vehicle: SelectedVehicle | null) => void;
  clearSelectedVehicle: () => void;
  isVehicleLoaded: boolean;
}

const STORAGE_KEY = 'starbound_selected_vehicle';

const VehicleContext = createContext<VehicleContextType | undefined>(undefined);

export const VehicleProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [selectedVehicle, setSelectedVehicleState] = useState<SelectedVehicle | null>(null);
  const [isVehicleLoaded, setIsVehicleLoaded] = useState(false);

  // Initialize from localStorage/sessionStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object' && parsed.brand) {
            setSelectedVehicleState(parsed);
          }
        }
      } catch (err) {
        console.error('Failed to load selected vehicle from storage:', err);
      } finally {
        setIsVehicleLoaded(true);
      }

      // Synchronize across tabs or custom dispatch
      const handleStorageChange = (e: StorageEvent) => {
        if (e.key === STORAGE_KEY) {
          try {
            if (e.newValue) {
              setSelectedVehicleState(JSON.parse(e.newValue));
            } else {
              setSelectedVehicleState(null);
            }
          } catch {
            setSelectedVehicleState(null);
          }
        }
      };

      const handleCustomVehicleChange = (e: Event) => {
        const customEvent = e as CustomEvent<SelectedVehicle | null>;
        setSelectedVehicleState(customEvent.detail || null);
      };

      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('starbound:vehicleChange', handleCustomVehicleChange);

      return () => {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('starbound:vehicleChange', handleCustomVehicleChange);
      };
    }
  }, []);

  const setSelectedVehicle = useCallback((vehicle: SelectedVehicle | null) => {
    setSelectedVehicleState(vehicle);
    if (typeof window !== 'undefined') {
      try {
        if (vehicle) {
          const serialized = JSON.stringify(vehicle);
          localStorage.setItem(STORAGE_KEY, serialized);
          sessionStorage.setItem(STORAGE_KEY, serialized);
        } else {
          localStorage.removeItem(STORAGE_KEY);
          sessionStorage.removeItem(STORAGE_KEY);
        }
        // Dispatch custom event for same-tab reactive components
        window.dispatchEvent(
          new CustomEvent('starbound:vehicleChange', { detail: vehicle })
        );
      } catch (err) {
        console.error('Failed to save selected vehicle to storage:', err);
      }
    }
  }, []);

  const clearSelectedVehicle = useCallback(() => {
    setSelectedVehicle(null);
  }, [setSelectedVehicle]);

  return (
    <VehicleContext.Provider
      value={{
        selectedVehicle,
        setSelectedVehicle,
        clearSelectedVehicle,
        isVehicleLoaded,
      }}
    >
      {children}
    </VehicleContext.Provider>
  );
};

export const useSelectedVehicle = (): VehicleContextType => {
  const context = useContext(VehicleContext);
  if (!context) {
    throw new Error('useSelectedVehicle must be used within a VehicleProvider');
  }
  return context;
};

import React, { useState, useEffect } from 'react';
import {
  PreferenceSettings,
  fetchPreferenceSettings,
  updatePreferenceSettings,
} from '@/services/api';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

interface Props {
  onSettingsChange?: (hasChanges: boolean) => void;
}

const PreferencesTab: React.FC<Props> = ({ onSettingsChange }) => {
  const [formData, setFormData] = useState<PreferenceSettings>({
    language: 'en',
    theme: 'light',
    timezone: 'UTC',
    dateFormat: 'MM/DD/YYYY',
    currency: 'LKR',
  });

  const [initialData, setInitialData] = useState<PreferenceSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPreferences();
  }, []);

  useEffect(() => {
    if (initialData && onSettingsChange) {
      const hasChanges =
        JSON.stringify(formData) !== JSON.stringify(initialData);
      onSettingsChange(hasChanges);
    }
  }, [formData, initialData, onSettingsChange]);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      const preferences = await fetchPreferenceSettings();
      setFormData(preferences);
      setInitialData(preferences);
    } catch (err) {
      setError('Failed to load preferences');
      console.error('Error loading preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError(null);

      await updatePreferenceSettings(formData);
      setInitialData(formData);

      // Show success message or handle success
      console.log('Preferences updated successfully');
    } catch (err) {
      setError('Failed to update preferences');
      console.error('Error updating preferences:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Skeleton height={32} width="33%" className="mb-6" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i}>
              <Skeleton height={16} width="25%" className="mb-2" />
              <Skeleton height={40} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center mb-6">
          <div className="p-3 bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl mr-4 shadow-lg shadow-gray-900/20 text-[#C2002F]">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-gray-900 tracking-tight">
              Preferences
            </h3>
            <p className="text-sm font-medium text-gray-500 mt-1">
              Customize your experience with language, theme, and display preferences.
            </p>
          </div>
        </div>
      </div>

      {error && (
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
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            className="block text-gray-700 font-semibold mb-2"
            htmlFor="language"
          >
            Preferred Language
          </label>
          <select
            id="language"
            name="language"
            value={formData.language}
            onChange={handleChange}
            className="form-select mt-1 block w-full pl-4 pr-10 py-3 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] hover:border-gray-300 transition-all bg-gray-50/50 focus:bg-white text-gray-700 font-medium"
          >
            <option value="en">English</option>
            <option value="es">Español</option>
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
            <option value="it">Italiano</option>
            <option value="pt">Português</option>
            <option value="zh">中文</option>
            <option value="ja">日本語</option>
          </select>
        </div>

        <div>
          <label
            className="block text-gray-700 font-semibold mb-2"
            htmlFor="theme"
          >
            Theme
          </label>
          <select
            id="theme"
            name="theme"
            value={formData.theme}
            onChange={handleChange}
            className="form-select mt-1 block w-full pl-4 pr-10 py-3 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] hover:border-gray-300 transition-all bg-gray-50/50 focus:bg-white text-gray-700 font-medium"
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div>
          <label
            className="block text-gray-700 font-semibold mb-2"
            htmlFor="timezone"
          >
            Timezone
          </label>
          <select
            id="timezone"
            name="timezone"
            value={formData.timezone}
            onChange={handleChange}
            className="form-select mt-1 block w-full pl-4 pr-10 py-3 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] hover:border-gray-300 transition-all bg-gray-50/50 focus:bg-white text-gray-700 font-medium"
          >
            <option value="UTC">UTC</option>
            <option value="America/New_York">Eastern Time (ET)</option>
            <option value="America/Chicago">Central Time (CT)</option>
            <option value="America/Denver">Mountain Time (MT)</option>
            <option value="America/Los_Angeles">Pacific Time (PT)</option>
            <option value="Europe/London">London (GMT)</option>
            <option value="Europe/Paris">Paris (CET)</option>
            <option value="Europe/Berlin">Berlin (CET)</option>
            <option value="Asia/Tokyo">Tokyo (JST)</option>
            <option value="Asia/Shanghai">Shanghai (CST)</option>
            <option value="Asia/Kolkata">India (IST)</option>
            <option value="Australia/Sydney">Sydney (AEST)</option>
          </select>
        </div>

        <div>
          <label
            className="block text-gray-700 font-semibold mb-2"
            htmlFor="dateFormat"
          >
            Date Format
          </label>
          <select
            id="dateFormat"
            name="dateFormat"
            value={formData.dateFormat}
            onChange={handleChange}
            className="form-select mt-1 block w-full pl-4 pr-10 py-3 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] hover:border-gray-300 transition-all bg-gray-50/50 focus:bg-white text-gray-700 font-medium"
          >
            <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2023)</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2023)</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD (2023-12-31)</option>
            <option value="DD MMM YYYY">DD MMM YYYY (31 Dec 2023)</option>
          </select>
        </div>

        <div>
          <label
            className="block text-gray-700 font-semibold mb-2"
            htmlFor="currency"
          >
            Currency
          </label>
          <select
            id="currency"
            name="currency"
            value={formData.currency}
            onChange={handleChange}
            className="form-select mt-1 block w-full border border-gray-300 rounded-md p-3 hover:border-gray-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="JPY">JPY (¥)</option>
            <option value="CAD">CAD (C$)</option>
            <option value="AUD">AUD (A$)</option>
            <option value="CNY">CNY (¥)</option>
            <option value="INR">INR (₹)</option>
          </select>
        </div>

        <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200 mt-8">
          <button
            type="button"
            className="px-6 py-3 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors shadow-sm"
            onClick={() => setFormData(initialData || formData)}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="group inline-flex items-center px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-orange-600 hover:to-[#FF003E] border border-transparent rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#ff003eeb] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-lg shadow-orange-500/25 hover:shadow-xl hover:shadow-orange-500/30 transform hover:-translate-y-0.5 backdrop-blur-sm"
          >
            {saving ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <span className="animate-pulse">Saving...</span>
              </>
            ) : (
              <>
                <svg
                  className="w-5 h-5 mr-2 transition-transform duration-300 group-hover:scale-110"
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
                Save Preferences
              </>
            )}
          </button>
        </div>
      </form>
    </>
  );
};

export default PreferencesTab;

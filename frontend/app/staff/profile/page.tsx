'use client';

import React, { useEffect, useState } from 'react';
import {
  User,
  Shield,
  Save,
  Loader2,
  Camera,
  CheckCircle2,
  AlertCircle,
  Truck,
  BadgeCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  fetchProfile,
  fetchStaffProfile,
  updateAccountSettings,
  updateProfile,
  updateStaffProfile,
} from '@/services/api';
import { saveUserImageUrlToDB, uploadImage } from '@/services/images';
import { getPublicImageUrl } from '@/helpers/media';
import { extractApiError } from '@/services/apiUtils';
import SafeImage from '@/components/UI/SafeImage';
import ChangePasswordTab from '@/components/PageComponents/AccountTabs/ChangePassword';

interface StaffProfileForm {
  username: string;
  full_name: string;
  email: string;
  phone: string;
  vehicle_number: string;
  bio: string;
  active_status: boolean;
}

export default function StaffProfilePage() {
  const { user, staffType, role, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [hasStaffRecord, setHasStaffRecord] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState<StaffProfileForm>({
    username: '',
    full_name: '',
    email: '',
    phone: '',
    vehicle_number: '',
    bio: '',
    active_status: true,
  });

  const [passwordForm, setPasswordForm] = useState({
    email: '',
    username: '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authLoading || role !== 'staff') return;
    let active = true;

    const loadStaffDetails = async () => {
      try {
        setLoading(true);
        const [staffRes, baseRes] = await Promise.allSettled([
          fetchStaffProfile(),
          fetchProfile(),
        ]);
        if (!active) return;

        const staffData = staffRes.status === 'fulfilled' ? staffRes.value : null;
        const baseData = baseRes.status === 'fulfilled' ? baseRes.value : null;

        setHasStaffRecord(Boolean(staffData));
        setProfileId(baseData?.id ?? null);

        const fallbackName = `${baseData?.user?.first_name || ''} ${baseData?.user?.last_name || ''}`.trim();
        setFormData({
          username: staffData?.username || baseData?.user?.username || user?.username || '',
          full_name: staffData?.full_name || fallbackName || '',
          email: baseData?.user?.email || user?.email || '',
          phone: staffData?.phone || baseData?.phone || '',
          vehicle_number: staffData?.vehicle_number || '',
          bio: baseData?.bio || '',
          active_status: staffData?.active_status ?? true,
        });

        setPasswordForm((prev) => ({
          ...prev,
          email: baseData?.user?.email || user?.email || '',
          username: staffData?.username || baseData?.user?.username || user?.username || '',
        }));

        if (baseData?.image_path && (baseData?.user?.id || user?.id)) {
          setAvatarUrl(
            getPublicImageUrl('profiles', baseData?.user?.id || user?.id || 0, baseData.image_path),
          );
        }
      } catch (err) {
        if (active) {
          setFeedback({
            type: 'error',
            text: extractApiError(err, 'Failed to load staff profile details.'),
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadStaffDetails();
    return () => {
      active = false;
    };
  }, [authLoading, role, user?.email, user?.id, user?.username]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (feedback) setFeedback(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      let uploadedImageId: number | undefined;
      if (selectedFile) {
        setUploadingImage(true);
        try {
          const uploaded = await uploadImage(
            selectedFile,
            'staff-profile-image',
            'profile',
            user?.id || 0,
          );
          if (uploaded?.url) {
            const savedImg = await saveUserImageUrlToDB(
              uploaded.url,
              uploaded.title || 'staff-profile-image',
              profileId || user?.id || 0,
              11,
              1,
            );
            uploadedImageId = savedImg?.id;
            setAvatarUrl(uploaded.url);
          }
        } finally {
          setUploadingImage(false);
        }
      }

      const trimmedFullName = formData.full_name.trim();
      const nameParts = trimmedFullName.split(/\s+/).filter(Boolean);
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ');

      const requests: Promise<unknown>[] = [];

      if (hasStaffRecord) {
        requests.push(
          updateStaffProfile({
            full_name: trimmedFullName,
            phone: formData.phone.trim(),
            vehicle_number: formData.vehicle_number.trim(),
          }),
        );
      }

      const basePayload: Record<string, unknown> = {
        user: {
          first_name: firstName,
          last_name: lastName,
          email: formData.email.trim(),
        },
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
      };
      if (uploadedImageId) {
        basePayload.image_id = uploadedImageId;
      }
      requests.push(updateProfile(basePayload));

      await Promise.all(requests);
      setSelectedFile(null);
      setFeedback({ type: 'success', text: 'Staff profile updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Failed to update staff profile.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    setPasswordErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    if (feedback) setFeedback(null);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const nextErrors: Record<string, string> = {};
    if (!passwordForm.current_password) {
      nextErrors.current_password = 'Enter your current password.';
    }
    if (!passwordForm.new_password || passwordForm.new_password.length < 8) {
      nextErrors.new_password = 'New password must be at least 8 characters.';
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      nextErrors.confirm_password = 'New passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setChangingPassword(true);
    try {
      await updateAccountSettings({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
        confirm_password: passwordForm.confirm_password,
      });
      setPasswordForm((prev) => ({
        ...prev,
        current_password: '',
        new_password: '',
        confirm_password: '',
      }));
      setPasswordErrors({});
      setFeedback({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Failed to update password. Please verify your current password.'),
      });
    } finally {
      setChangingPassword(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C2002F]" />
      </div>
    );
  }

  const formattedStaffRole = staffType
    ? staffType.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
    : 'Staff Member';
  const displayName = formData.full_name || formData.username || 'Staff Member';
  const initial = displayName.charAt(0).toUpperCase();
  const activeAvatar = previewUrl || avatarUrl;

  return (
    <div className="space-y-6 pb-10">
      {/* Staff Identity Header */}
      <div className="p-6 rounded-2xl bg-white border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-tr from-orange-600 to-orange-400 flex items-center justify-center text-white font-bold text-xl shadow-md">
              {activeAvatar ? (
                <SafeImage
                  alt={displayName}
                  className="w-full h-full object-cover"
                  images={[{ image_path: activeAvatar }]}
                  fallback="/images/placeholder.jpg"
                  width={64}
                  height={64}
                />
              ) : (
                <span>{initial}</span>
              )}
            </div>
            <label
              htmlFor="staff-avatar-upload"
              title="Change staff photo"
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center cursor-pointer hover:bg-orange-600 transition-colors shadow"
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                id="staff-avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{displayName}</h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                <BadgeCheck className="w-3.5 h-3.5" />
                {formattedStaffRole}
              </span>
              {formData.active_status && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Active Duty
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              @{formData.username || user?.username} · {formData.email || 'No email set'}
            </p>
          </div>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-500" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-gray-200 space-x-8">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setFeedback(null);
          }}
          className={`pb-3.5 text-sm font-semibold transition-all relative ${
            activeTab === 'profile' ? 'text-[#C2002F]' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Staff Profile Details
          </div>
          {activeTab === 'profile' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff003eeb] rounded-t-full" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('security');
            setFeedback(null);
          }}
          className={`pb-3.5 text-sm font-semibold transition-all relative ${
            activeTab === 'security' ? 'text-[#C2002F]' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Security &amp; Password
          </div>
          {activeTab === 'security' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff003eeb] rounded-t-full" />
          )}
        </button>
      </div>

      {activeTab === 'profile' ? (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
          <div className="p-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Staff Account Information</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Dedicated staff profile separate from customer storefront accounts.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-orange-600 hover:to-orange-600 text-white rounded-xl text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
            >
              {saving || uploadingImage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {uploadingImage ? 'Uploading photo...' : saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Username</label>
                <input
                  type="text"
                  disabled
                  value={formData.username}
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Assigned Staff Role</label>
                <input
                  type="text"
                  disabled
                  value={formattedStaffRole}
                  className="w-full px-4 py-2.5 text-sm bg-orange-50 border border-orange-100 rounded-xl text-orange-700 font-bold cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="staff-full-name" className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  id="staff-full-name"
                  name="full_name"
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={handleFieldChange}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <label htmlFor="staff-email" className="block text-xs font-semibold text-gray-700 mb-1">
                  Work Email
                </label>
                <input
                  id="staff-email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleFieldChange}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="staff@logivis.com"
                />
              </div>

              <div>
                <label htmlFor="staff-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="staff-phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleFieldChange}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="+94 77 000 0000"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-vehicle-number"
                  className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1"
                >
                  <Truck className="w-3.5 h-3.5 text-gray-400" />
                  Vehicle Number {staffType === 'delivery_agent' ? '' : '(Optional)'}
                </label>
                <input
                  id="staff-vehicle-number"
                  name="vehicle_number"
                  type="text"
                  value={formData.vehicle_number}
                  onChange={handleFieldChange}
                  className="w-full px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="e.g. WP CAB-1234"
                />
              </div>
            </div>

            <div>
              <label htmlFor="staff-bio" className="block text-xs font-semibold text-gray-700 mb-1">
                Department Notes / Bio
              </label>
              <textarea
                id="staff-bio"
                name="bio"
                rows={3}
                value={formData.bio}
                onChange={handleFieldChange}
                className="w-full px-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                placeholder="Shift schedule, coverage zone, or contact notes"
              />
            </div>
          </div>
        </form>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <ChangePasswordTab
            formData={passwordForm}
            handleChange={handlePasswordChange}
            handleSubmit={handlePasswordSubmit}
            isLoading={changingPassword}
            errors={passwordErrors}
          />
        </div>
      )}
    </div>
  );
}

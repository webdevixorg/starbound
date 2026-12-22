'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  User,
  Lock,
  Save,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Users,
  Building2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  fetchProfile,
  updateProfile,
  updateAccountSettings,
} from '@/services/api';
import { saveUserImageUrlToDB, uploadImage } from '@/services/images';
import { getPublicImageUrl } from '@/helpers/media';
import { extractApiError } from '@/services/apiUtils';
import SafeImage from '@/components/UI/SafeImage';
import ChangePasswordTab from '@/components/PageComponents/AccountTabs/ChangePassword';

interface AdminProfileForm {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  bio: string;
  address: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
}

export default function AdminProfilePage() {
  const { user, role, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState<AdminProfileForm>({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    bio: '',
    address: '',
    city: '',
    region: '',
    postal_code: '',
    country: 'Sri Lanka',
  });

  const [passwordData, setPasswordData] = useState({
    email: '',
    username: '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  // Strictly separate Admin profile from Staff profile
  useEffect(() => {
    if (!authLoading && role === 'staff') {
      router.replace('/staff/profile');
    }
  }, [authLoading, role, router]);

  useEffect(() => {
    if (authLoading || role !== 'admin') return;
    let active = true;

    const loadAdminProfile = async () => {
      try {
        setLoading(true);
        const data = await fetchProfile();
        if (!active) return;

        setProfileId(data.id ?? null);
        setFormData({
          first_name: data.user?.first_name || '',
          last_name: data.user?.last_name || '',
          email: data.user?.email || '',
          phone: data.phone || '',
          bio: data.bio || '',
          address: data.address || '',
          city: data.city || '',
          region: data.region || '',
          postal_code: data.postal_code || '',
          country: data.country || 'Sri Lanka',
        });
        setPasswordData((prev) => ({
          ...prev,
          email: data.user?.email || user?.email || '',
          username: data.user?.username || user?.username || '',
        }));
        if (data.image_path && (data.user?.id || user?.id)) {
          setAvatarUrl(getPublicImageUrl('profiles', data.user?.id || user?.id || 0, data.image_path));
        }
      } catch (err) {
        if (active) {
          setFeedback({
            type: 'error',
            text: extractApiError(err, 'Failed to load administrator profile.'),
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAdminProfile();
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

  const handleProfileSave = async (e: React.FormEvent) => {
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
            'admin-profile-image',
            'profile',
            user?.id || 0,
          );
          if (uploaded?.url) {
            const savedImg = await saveUserImageUrlToDB(
              uploaded.url,
              uploaded.title || 'admin-profile-image',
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

      const payload: Record<string, unknown> = {
        user: {
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          email: formData.email.trim(),
        },
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        region: formData.region.trim(),
        postal_code: formData.postal_code.trim(),
        country: formData.country.trim(),
      };
      if (uploadedImageId) {
        payload.image_id = uploadedImageId;
      }

      await updateProfile(payload);
      setSelectedFile(null);
      setFeedback({ type: 'success', text: 'Administrator profile saved successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Failed to save administrator profile.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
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
    if (!passwordData.current_password) {
      nextErrors.current_password = 'Enter your current password.';
    }
    if (!passwordData.new_password || passwordData.new_password.length < 8) {
      nextErrors.new_password = 'New password must be at least 8 characters.';
    }
    if (passwordData.new_password !== passwordData.confirm_password) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setChangingPassword(true);
    try {
      await updateAccountSettings({
        current_password: passwordData.current_password,
        new_password: passwordData.new_password,
        confirm_password: passwordData.confirm_password,
      });
      setPasswordData((prev) => ({
        ...prev,
        current_password: '',
        new_password: '',
        confirm_password: '',
      }));
      setPasswordErrors({});
      setFeedback({ type: 'success', text: 'Administrator password updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiError(err, 'Failed to update password. Check your current password and try again.'),
      });
    } finally {
      setChangingPassword(false);
    }
  };

  if (authLoading || loading || role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C2002F]" />
      </div>
    );
  }

  const displayName =
    `${formData.first_name} ${formData.last_name}`.trim() ||
    user?.username ||
    'Administrator';
  const initial = displayName.charAt(0).toUpperCase();
  const activeAvatar = previewUrl || avatarUrl;

  return (
    <div className="space-y-6 pb-12">
      {/* Admin Profile Header Card */}
      <div className="p-6 rounded-2xl bg-white/90 backdrop-blur-xl border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-[#FF003E]/10 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-tr from-[#FF003E] to-orange-500 flex items-center justify-center text-white font-bold text-xl shadow-md">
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
                htmlFor="admin-avatar-upload"
                title="Change profile photo"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-gray-900 text-white flex items-center justify-center cursor-pointer hover:bg-[#C2002F] transition-colors shadow"
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  id="admin-avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C2002F] border border-[#FF003E]/20">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Administrator
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                @{user?.username} · {formData.email || user?.email || 'No email set'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/staff"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
            >
              <Users className="w-3.5 h-3.5 text-gray-500" />
              Platform Staff
            </Link>
            <Link
              href="/admin/integrations"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
            >
              <KeyRound className="w-3.5 h-3.5 text-teal-600" />
              Integrations &amp; Keys
            </Link>
            <Link
              href="/admin/company-details"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              Company Details
            </Link>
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
      <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-gray-100 shadow-sm w-fit">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'profile'
              ? 'bg-gray-900 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <User className="w-4 h-4" />
          Admin Details
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('security');
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'security'
              ? 'bg-gray-900 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Lock className="w-4 h-4" />
          Security &amp; Password
        </button>
      </div>

      {activeTab === 'profile' ? (
        <form
          onSubmit={handleProfileSave}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
        >
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">Administrator Profile</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Dedicated admin account details separate from customer storefront profiles.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 hover:bg-[#C2002F] text-white text-xs font-semibold transition disabled:opacity-50"
            >
              {saving || uploadingImage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {uploadingImage ? 'Uploading photo...' : saving ? 'Saving...' : 'Save Admin Profile'}
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Username</label>
                <input
                  type="text"
                  disabled
                  value={user?.username || ''}
                  className="w-full px-3.5 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Account Role</label>
                <input
                  type="text"
                  disabled
                  value="Platform Administrator"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF0F3] border border-[#FF003E]/20 rounded-xl text-[#C2002F] font-semibold cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="admin-first-name" className="block text-xs font-semibold text-gray-700 mb-1">
                  First Name
                </label>
                <input
                  id="admin-first-name"
                  name="first_name"
                  type="text"
                  value={formData.first_name}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="First name"
                />
              </div>
              <div>
                <label htmlFor="admin-last-name" className="block text-xs font-semibold text-gray-700 mb-1">
                  Last Name
                </label>
                <input
                  id="admin-last-name"
                  name="last_name"
                  type="text"
                  value={formData.last_name}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="Last name"
                />
              </div>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-gray-700 mb-1">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="admin@logivis.com"
                />
              </div>
              <div>
                <label htmlFor="admin-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                  Contact Phone
                </label>
                <input
                  id="admin-phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                  placeholder="+94 77 000 0000"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-bio" className="block text-xs font-semibold text-gray-700 mb-1">
                Role Title / Bio
              </label>
              <textarea
                id="admin-bio"
                name="bio"
                rows={3}
                value={formData.bio}
                onChange={handleFieldChange}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                placeholder="Operations Director, Platform Owner, etc."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="admin-address" className="block text-xs font-semibold text-gray-700 mb-1">
                  Office Address
                </label>
                <input
                  id="admin-address"
                  name="address"
                  type="text"
                  value={formData.address}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                />
              </div>
              <div>
                <label htmlFor="admin-city" className="block text-xs font-semibold text-gray-700 mb-1">
                  City
                </label>
                <input
                  id="admin-city"
                  name="city"
                  type="text"
                  value={formData.city}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                />
              </div>
              <div>
                <label htmlFor="admin-country" className="block text-xs font-semibold text-gray-700 mb-1">
                  Country
                </label>
                <input
                  id="admin-country"
                  name="country"
                  type="text"
                  value={formData.country}
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-[#FF003E]"
                />
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <ChangePasswordTab
            formData={passwordData}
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

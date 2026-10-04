'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import NextImage from 'next/image'; // Add this import
import { toast } from 'react-toastify';

import { useRouter, useSearchParams } from 'next/navigation';
import { signin as signinApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import UserIcon from '@/components/UI/Icons/User';
import EyeIcon from '@/components/UI/Icons/Eye';
import EyeClosedIcon from '@/components/UI/Icons/EyeClosed';
import GoogleIcon from '@/components/UI/Icons/Google';
import FaceBookIcon from '@/components/UI/Icons/FaceBook';
import AppleIcon from '@/components/UI/Icons/Apple';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';
import { useSiteSettings } from '@/context/SiteSettingsContext';

const SignInContent: React.FC = () => {
  const { companyName } = useSiteSettings();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useRouter();
  const searchParams = useSearchParams();
  const { signin, isAuthenticated, loading, role, staffType } = useAuth();

  // Get return URL from query parameters
  const returnUrl = searchParams.get('returnUrl');

  // Redirect to admin or profile dashboard if signed in
  useEffect(() => {
    if (!loading && isAuthenticated && role !== null) {
      if (role === 'admin') {
        navigate.push('/admin');
      } else if (role === 'supplier') {
        navigate.push('/portal/supplier');
      } else if (role === 'service_center') {
        navigate.push('/portal/service-center');
      } else if (role === 'staff') {
        if (staffType === 'operations_manager') navigate.push('/portal/staff/ops');
        else if (staffType === 'customer_support') navigate.push('/portal/staff/support');
        else if (staffType === 'warehouse_staff') navigate.push('/portal/staff/warehouse');
        else if (staffType === 'admin_staff') navigate.push('/portal/staff/admin');
        else navigate.push('/portal/staff'); // delivery agent
      } else {
        const destination = returnUrl
          ? decodeURIComponent(returnUrl)
          : '/profile/dashboard';
        navigate.push(destination);
      }
    }
  }, [isAuthenticated, loading, role, staffType, navigate, returnUrl]);

  // Load saved credentials
  useEffect(() => {
    const savedUsername = localStorage.getItem('rememberedUsername');
    const savedRememberMe = localStorage.getItem('rememberMe') === 'true';
    if (savedUsername && savedRememberMe) {
      setUsername(savedUsername);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await signinApi({ username, password });

      if (response.data?.access && response.data?.refresh) {
        if (rememberMe) {
          localStorage.setItem('rememberedUsername', username);
          localStorage.setItem('rememberMe', 'true');
        } else {
          localStorage.removeItem('rememberedUsername');
          localStorage.removeItem('rememberMe');
        }

        signin({
          access: response.data.access,
          refresh: response.data.refresh,
        });

        // Let the useEffect handle the redirect after authentication state updates
        // navigate.push('/profile/dashboard');
      } else {
        toast.error('Login failed: Missing token.');
      }
    } catch (error: unknown) {
      const err = error as { response?: { status?: number } };
      if (err.response?.status === 401) {
        toast.error('Invalid username or password.');
      } else if (err.response?.status && err.response.status >= 500) {
        toast.error('Server error. Try again later.');
      } else {
        toast.error('Unexpected error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="font-[sans-serif]">
      <div className="min-h-screen flex fle-col items-center justify-center py-6 px-4">
        <div className="grid md:grid-cols-2 items-center gap-10 max-w-6xl w-full">
          {/* Left content */}
          <div>
            <h2 className="lg:text-5xl text-4xl font-extrabold lg:leading-[55px] text-gray-800">
              Effortless Sign In for Exclusive Access
            </h2>
            <p className="text-sm mt-6 text-gray-800">
              Access your {companyName} dashboard instantly and manage your smart
              automotive solutions with ease.
            </p>
            <p className="text-sm mt-12 text-gray-800">
              Don’t have an account?
              <Link
                href="/signup"
                className="text-blue-600 font-semibold hover:underline ml-1"
              >
                Sign Up here
              </Link>
            </p>
          </div>

          {/* Form */}
          <div className="max-w-md w-full">
            <Link href="/" className="flex items-center justify-center mb-6">
              <NextImage
                src="/logo.png"
                alt={companyName}
                className="h-10 sm:h-16 w-auto"
                width={64}
                height={40}
              />
            </Link>

            <div className="p-8 rounded-2xl bg-white shadow">
              <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4">
                <h3 className="text-3xl font-extrabold text-gray-800">
                  Sign in
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button type="button" onClick={() => { setUsername('admin'); setPassword('admin123'); }} className="px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded border border-gray-300 transition-colors">Admin</button>
                  <button type="button" onClick={() => { setUsername('supplier'); setPassword('supplier123'); }} className="px-2 py-1 bg-orange-100 text-orange-800 hover:bg-orange-200 rounded border border-orange-300 transition-colors">Supplier</button>
                  <button type="button" onClick={() => { setUsername('service'); setPassword('service123'); }} className="px-2 py-1 bg-blue-100 text-blue-800 hover:bg-blue-200 rounded border border-blue-300 transition-colors">Center</button>
                  <button type="button" onClick={() => { setUsername('Ops'); setPassword('ops123'); }} className="px-2 py-1 bg-indigo-100 text-indigo-800 hover:bg-indigo-200 rounded border border-indigo-300 transition-colors">Ops Staff</button>
                  <button type="button" onClick={() => { setUsername('Agent'); setPassword('agent123'); }} className="px-2 py-1 bg-green-100 text-green-800 hover:bg-green-200 rounded border border-green-300 transition-colors">Agent</button>
                  <button type="button" onClick={() => { setUsername('Support'); setPassword('support123'); }} className="px-2 py-1 bg-purple-100 text-purple-800 hover:bg-purple-200 rounded border border-purple-300 transition-colors">Support</button>
                  <button type="button" onClick={() => { setUsername('Warehouse'); setPassword('warehouse123'); }} className="px-2 py-1 bg-yellow-100 text-yellow-800 hover:bg-yellow-200 rounded border border-yellow-300 transition-colors">Warehouse</button>
                </div>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Username */}
                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    User name
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      disabled={isLoading}
                      className="w-full text-sm text-gray-800 border border-gray-300 px-4 py-2 rounded-md outline-blue-600"
                      placeholder="Enter user name"
                    />
                    <UserIcon className="w-4 h-4 absolute right-4 text-gray-400" />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    Password{' '}
                    {rememberMe && (
                      <span className="text-xs text-blue-600 ml-2">
                        (remembered for 30 days)
                      </span>
                    )}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={passwordVisible ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={isLoading}
                      className="w-full text-sm text-gray-800 border border-gray-300 px-4 py-2 rounded-md outline-blue-600"
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      aria-label={passwordVisible ? "Hide password" : "Show password"}
                      onClick={() => setPasswordVisible((prev) => !prev)}
                      className="absolute right-4 focus:outline-none"
                      disabled={isLoading}
                    >
                      {passwordVisible ? (
                        <EyeClosedIcon className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                      ) : (
                        <EyeIcon className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Remember me + Forgot password */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <label className="flex items-center text-sm text-gray-800">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                      disabled={isLoading}
                    />
                    <span className="ml-2">Remember me for 30 days</span>
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-blue-600 font-semibold hover:underline text-sm"
                  >
                    Forgot your password?
                  </Link>
                </div>

                {/* Submit */}
                <div className="!mt-8">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2 px-4 text-sm font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center transition duration-200 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <InlineLoaderIcon className="mr-2" />
                        Signing in...
                      </>
                    ) : (
                      'Sign in'
                    )}
                  </button>
                </div>
              </form>

              {/* Divider */}
              <div className="my-4 flex items-center gap-4">
                <hr className="w-full border-gray-300" />
                <span className="text-sm text-gray-800">or</span>
                <hr className="w-full border-gray-300" />
              </div>

              {/* Social login buttons */}
              <div className="flex gap-4 flex-wrap">
                <button
                  type="button"
                  aria-label="Sign in with Google"
                  onClick={() => toast.info('Google login coming soon!')}
                  className="flex-1 flex items-center justify-center px-4 h-12 bg-blue-100 hover:bg-blue-200 text-blue-500 rounded-md"
                  disabled={isLoading}
                >
                  <GoogleIcon className="mr-2" />
                  Sign in with Google
                </button>

                <button
                  type="button"
                  aria-label="Sign in with Facebook"
                  onClick={() => toast.info('Facebook login coming soon!')}
                  className="flex items-center justify-center h-12 w-12 bg-blue-100 hover:bg-blue-200 text-blue-500 rounded-md"
                  disabled={isLoading}
                >
                  <FaceBookIcon />
                </button>

                <button
                  type="button"
                  aria-label="Sign in with Apple"
                  onClick={() => toast.info('Apple login coming soon!')}
                  className="flex items-center justify-center h-12 w-12 bg-blue-100 hover:bg-blue-200 text-blue-500 rounded-md"
                  disabled={isLoading}
                >
                  <AppleIcon />
                </button>
              </div>

              {/* Sign up CTA */}
              <div className="mt-6 text-sm text-center text-gray-800">
                Don’t have an account?
                <Link
                  href="/signup"
                  className="text-blue-600 font-semibold hover:underline ml-1"
                >
                  Sign Up here
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Loading component for Suspense fallback
const SignInLoading = () => (
  <div className="min-h-screen bg-gray-50 flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
  </div>
);

// Main SignIn component with Suspense wrapper
const SignIn: React.FC = () => {
  return (
    <Suspense fallback={<SignInLoading />}>
      <SignInContent />
    </Suspense>
  );
};

export default SignIn;

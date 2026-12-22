'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import NextImage from 'next/image'; // Add this import
import { AlertCircle } from 'lucide-react';
import { toast } from 'react-toastify';

import { useRouter, useSearchParams } from 'next/navigation';
import { signin as signinApi, devQuickLogin } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import UserIcon from '@/components/UI/Icons/User';
import EyeIcon from '@/components/UI/Icons/Eye';
import EyeClosedIcon from '@/components/UI/Icons/EyeClosed';
import GoogleSignInButton from '@/components/Auth/GoogleSignInButton';
import FaceBookIcon from '@/components/UI/Icons/FaceBook';
import AppleIcon from '@/components/UI/Icons/Apple';
import InlineLoaderIcon from '@/components/UI/Icons/InlineLoader';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import DevQuickLogin from '@/components/Auth/DevQuickLogin';
import type { DemoUser } from '@/services/api';

const SignInContent: React.FC = () => {
  const { companyName } = useSiteSettings();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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

  const performSignin = async (user: string, pass: string | null) => {
    setIsLoading(true);
    setFormError(null);

    try {
      const response =
        pass === null
          ? await devQuickLogin(user)
          : await signinApi({ username: user, password: pass });

      if (response.data?.access && response.data?.refresh) {
        if (rememberMe) {
          localStorage.setItem('rememberedUsername', user);
          localStorage.setItem('rememberMe', 'true');
        } else {
          localStorage.removeItem('rememberedUsername');
          localStorage.removeItem('rememberMe');
        }

        signin({
          access: response.data.access,
          refresh: response.data.refresh,
        });
      } else {
        setFormError('Unable to complete sign in. Please try again.');
      }
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { detail?: string } } };
      const status = err.response?.status;
      if (status === 401 || status === 400) {
        setFormError('Incorrect username or password. Please check your credentials and try again.');
      } else if (status === 429) {
        setFormError('Too many sign-in attempts. Please wait a moment and try again.');
      } else if (status && status >= 500) {
        setFormError('Something went wrong on our end. Please try again later.');
      } else {
        setFormError('Unable to reach the server. Please check your connection and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    performSignin(username, password);
  };

  // Dev quick access: one-click login via the DEBUG-only token endpoint.
  const handleQuickSelect = (user: DemoUser) => {
    setUsername(user.username);
    setPassword('');
    setFormError(null);
    performSignin(user.username, null);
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
                className="h-14 sm:h-20 w-auto object-contain"
                width={220}
                height={145}
              />
            </Link>

            <div className="p-8 rounded-2xl bg-white shadow">
              <div className="mb-6">
                <h3 className="text-3xl font-extrabold text-gray-800">
                  Sign in
                </h3>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Inline Error Banner (standard modern auth UX, no popup alert) */}
                {formError && (
                  <div
                    id="signin-error"
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-500" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Username */}
                <div>
                  <label htmlFor="signin-username" className="text-gray-800 text-sm mb-2 block">
                    User name
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="signin-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      required
                      disabled={isLoading}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={formError ? 'signin-error' : undefined}
                      className={`w-full text-sm text-gray-800 border px-4 py-2 rounded-md transition-colors ${
                        formError
                          ? 'border-red-400 bg-red-50/30 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100'
                          : 'border-gray-300 outline-blue-600'
                      }`}
                      placeholder="Enter user name"
                    />
                    <UserIcon className="w-4 h-4 absolute right-4 text-gray-400" />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label htmlFor="signin-password" className="text-gray-800 text-sm mb-2 block">
                    Password{' '}
                    {rememberMe && (
                      <span className="text-xs text-blue-600 ml-2">
                        (remembered for 30 days)
                      </span>
                    )}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="signin-password"
                      type={passwordVisible ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      required
                      disabled={isLoading}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={formError ? 'signin-error' : undefined}
                      className={`w-full text-sm text-gray-800 border px-4 py-2 rounded-md transition-colors ${
                        formError
                          ? 'border-red-400 bg-red-50/30 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100'
                          : 'border-gray-300 outline-blue-600'
                      }`}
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
                    className="w-full py-2 px-4 text-sm font-semibold rounded-lg text-white bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] flex items-center justify-center transition duration-200 disabled:opacity-50"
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
              <div className="flex gap-4 flex-wrap items-center">
                <GoogleSignInButton disabled={isLoading} />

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

            <DevQuickLogin onSelect={handleQuickSelect} disabled={isLoading} />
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

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signup } from '@/services/api';
import { toast } from 'react-toastify';
import UserIcon from '@/components/UI/Icons/User';
import EyeIcon from '@/components/UI/Icons/Eye';
import EyeClosedIcon from '@/components/UI/Icons/EyeClosed';
import GoogleIcon from '@/components/UI/Icons/Google';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import Button from '@/components/UI/Button';

const signupSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  username: z.string().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type SignUpFormData = z.infer<typeof signupSchema>;

const SignUp: React.FC = () => {
  const { companyName } = useSiteSettings();
  const [passwordVisible, setPasswordVisible] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const navigate = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormData>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignUpFormData) => {
    setIsLoading(true);

    try {
      await signup({
        username: data.username,
        email: data.email,
        first_name: '',
        last_name: '',
        password: data.password,
        groups: [2],
        role: '',
      });

      toast.success('Account created successfully! Redirecting to sign in...');

      // Redirect to signin after 5 seconds
      setTimeout(() => {
        navigate.push('/signin');
      }, 5000);
    } catch (err) {
      console.error('Registration failed:', err);
      toast.error('Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const togglePasswordVisibility = () => {
    setPasswordVisible(!passwordVisible);
  };

  return (
    <div className="font-[sans-serif]">
      <div className="min-h-screen flex fle-col items-center justify-center py-6 px-4">
        <div className="grid md:grid-cols-2 items-center gap-10 max-w-6xl w-full">
          <div>
            <h2 className="lg:text-5xl text-4xl font-extrabold lg:leading-[55px] text-gray-800">
              Join Us for a Seamless Experience
            </h2>
            <p className="text-sm mt-6 text-gray-800">
              Join the {companyName} community and streamline your access to smart
              automotive services, diagnostics, and digital solutions. Creating
              your account is quick and effortless.
            </p>
            <p className="text-sm mt-12 text-gray-800">
              Already have an account?
              <Link
                href="/signin"
                className="text-blue-600 font-semibold hover:underline ml-1"
              >
                Log In here
              </Link>
            </p>
          </div>
          <div className="max-w-md w-full">
            {/* Logo */}
            <Link href="/" className="flex items-center justify-center mb-6">
              <Image
                src="/logo.png"
                alt={companyName || "Logo"}
                className="h-10 sm:h-16 w-auto"
                width={64}
                height={40}
              />
            </Link>

            <div className="p-8 rounded-2xl bg-white shadow">
              <div className="mb-8">
                <h3 className="text-3xl font-extrabold text-gray-800">
                  Sign up
                </h3>
              </div>
              <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)}>
                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <input
                      {...register('email')}
                      type="email"
                      className={`w-full text-gray-800 text-sm border ${errors.email ? 'border-red-500' : 'border-gray-300'} px-4 py-2 rounded-md outline-blue-600`}
                      placeholder="Enter your email"
                      disabled={isLoading}
                    />
                    <UserIcon className="w-4 h-4 absolute right-4 text-gray-400" />
                  </div>
                  {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                </div>

                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    User name
                  </label>
                  <div className="relative flex items-center">
                    <input
                      {...register('username')}
                      type="text"
                      className={`w-full text-gray-800 text-sm border ${errors.username ? 'border-red-500' : 'border-gray-300'} px-4 py-2 rounded-md outline-blue-600`}
                      placeholder="Enter your user name"
                      disabled={isLoading}
                    />
                    <UserIcon className="w-4 h-4 absolute right-4 text-gray-400" />
                  </div>
                  {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username.message}</p>}
                </div>

                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      {...register('password')}
                      type={passwordVisible ? 'text' : 'password'}
                      className={`w-full text-gray-800 text-sm border ${errors.password ? 'border-red-500' : 'border-gray-300'} px-4 py-2 rounded-md outline-blue-600`}
                      placeholder="Enter your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={togglePasswordVisibility}
                      className="absolute right-4 focus:outline-none"
                      disabled={isLoading}
                      aria-label={passwordVisible ? "Hide password" : "Show password"}
                    >
                      {passwordVisible ? (
                        <EyeClosedIcon className="w-4 h-4 cursor-pointer text-gray-400" />
                      ) : (
                        <EyeIcon className="w-4 h-4 cursor-pointer text-gray-400" />
                      )}
                    </button>
                  </div>
                  {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
                </div>

                <div>
                  <label className="text-gray-800 text-sm mb-2 block">
                    Confirm Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      {...register('confirmPassword')}
                      type={passwordVisible ? 'text' : 'password'}
                      className={`w-full text-gray-800 text-sm border ${errors.confirmPassword ? 'border-red-500' : 'border-gray-300'} px-4 py-2 rounded-md outline-blue-600`}
                      placeholder="Confirm your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={togglePasswordVisibility}
                      className="absolute right-4 focus:outline-none"
                      disabled={isLoading}
                      aria-label={passwordVisible ? "Hide password" : "Show password"}
                    >
                      {passwordVisible ? (
                        <EyeClosedIcon className="w-4 h-4 cursor-pointer text-gray-400" />
                      ) : (
                        <EyeIcon className="w-4 h-4 cursor-pointer text-gray-400" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
                </div>

                <div className="!mt-8">
                  <Button
                    type="submit"
                    isLoading={isLoading}
                    className="w-full py-3"
                  >
                    Sign up
                  </Button>
                </div>
              </form>
              <div className="my-3 flex items-center gap-4">
                <hr className="w-full border-gray-300" />
                <p className="text-sm text-gray-800 text-center">or</p>
                <hr className="w-full border-gray-300" />
              </div>
              <div className="sm:flex sm:items-start space-x-4 max-sm:space-y-4 mb-8">
                <button
                  type="button"
                  className="flex items-center justify-center h-12 px-4 text-sm font-semibold rounded-md text-blue-500 bg-blue-100 hover:bg-blue-200 focus:outline-none"
                >
                  <GoogleIcon className="mr-2" />
                  <span>Sign in with Google</span>
                </button>

              </div>
              <div className="flex items-center gap-4">
                <p className="text-gray-800 text-sm text-center">
                  Already have an account?
                  <Link
                    href="/signin"
                    className="text-blue-600 font-semibold hover:underline ml-1"
                  >
                    Log In here
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUp;

'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { jwtDecode } from 'jwt-decode';
import { User, AuthContextType, Profile } from '@/types/types';
import { biDirectionalSyncVisits, fetchProfile } from '@/services/api';
import SignOutModal from '@/components/Modals/SignOutModal';
import AuthStatusNotice from '@/components/Modals/AuthStatusNotice';

export const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [staffType, setStaffType] = useState<string | null>(null);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [authNotice, setAuthNotice] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isInitialCheckDone, setIsInitialCheckDone] = useState(false);

  const isTokenExpired = (token: string) => {
    try {
      const decoded: any = jwtDecode(token);
      const currentTime = Date.now() / 1000;
      return decoded.exp < currentTime;
    } catch (error) {
      console.error('Error decoding token:', error);
      return true;
    }
  };

  const fetchUserDetails = useCallback(async () => {
    try {
      const profileData = await fetchProfile();
      const userData = profileData.user;
      setUser(userData ?? null);
      setProfile(profileData);

      // Read role directly from the access token where we placed it in tokens.py
      const token = localStorage.getItem('access_token');
      if (token) {
        try {
          const decoded: any = jwtDecode(token);
          setRole(decoded.role || 'client');
          setStaffType(decoded.staff_type || null);
        } catch (e) {
          setRole('client');
          setStaffType(null);
        }
      } else {
        setRole(null);
        setStaffType(null);
      }
    } catch (error: any) {
      // Network error (backend unreachable) — no error.response exists
      if (!error?.response) {
        // Silently fail: backend may be temporarily down. Keep user state as-is.
        setLoading(false);
        return;
      }

      if (error?.response?.status !== 401 && error?.response?.status !== 403) {
        console.error('Error fetching user details:', error);
      }

      // If it's an authentication error (401/403), sign out the user
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        setIsAuthenticated(false);
        setUser(null);
        setRole(null);
        setStaffType(null);
        setProfile(null);
      } else {
        // For other errors, just clear user data but keep authentication state
        setUser(null);
        setRole(null);
        setStaffType(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // On mount, check token and update isAuthenticated
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      if (isTokenExpired(token)) {
        // Clear expired token without triggering confirmSignOut to avoid redirect loop
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        setIsAuthenticated(false);
        setUser(null);
        setRole(null);
        setStaffType(null);
      } else {
        setIsAuthenticated(true);
        // Do not set loading to false here; the second useEffect will handle fetching details
      }
    }
    setIsInitialCheckDone(true);
  }, []);

  // Fetch user details when authentication status changes to true
  useEffect(() => {
    if (!isInitialCheckDone) return;

    if (isAuthenticated) {
      setLoading(true);
      fetchUserDetails();
    } else {
      setUser(null);
      setProfile(null);
      setRole(null);
      setStaffType(null);
      setLoading(false);
    }
  }, [isAuthenticated, fetchUserDetails, isInitialCheckDone]);

  // NEW: Sync visits from backend whenever user is authenticated and user data is loaded
  useEffect(() => {
    if (isAuthenticated && user) {
      biDirectionalSyncVisits(true).catch((err) => {
        console.error('Failed to sync visits on login:', err);
      });
    }
  }, [isAuthenticated, user]);

  const dismissAuthNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setAuthNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (signingOut && pathname?.startsWith('/signin')) {
      setSigningOut(false);
    }
  }, [signingOut, pathname]);

  const signin = (
    tokens: { access: string; refresh: string },
    options?: { noticeTitle?: string; noticeSubtitle?: string }
  ) => {
    setSigningOut(false);
    localStorage.setItem('access_token', tokens.access);
    localStorage.setItem('refresh_token', tokens.refresh);
    setLoading(true);
    setIsAuthenticated(true);

    if (options?.noticeTitle) {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setAuthNotice({
        title: options.noticeTitle,
        subtitle: options.noticeSubtitle,
      });
      noticeTimerRef.current = setTimeout(() => {
        setAuthNotice(null);
        noticeTimerRef.current = null;
      }, 2200);
    }
  };

  const signout = () => {
    setShowSignOutModal(true);
  };

  const confirmSignOut = () => {
    setSigningOut(true);
    dismissAuthNotice();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setIsAuthenticated(false);
    setUser(null);
    setRole(null);
    setStaffType(null);
    router.replace('/signin');
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        signingOut,
        user,
        profile,
        role,
        staffType,
        signin,
        signout,
      }}
    >
      {children}
      {authNotice && (
        <AuthStatusNotice
          title={authNotice.title}
          subtitle={authNotice.subtitle}
          onDismiss={dismissAuthNotice}
        />
      )}
      <SignOutModal
        showModal={showSignOutModal}
        setShowModal={setShowSignOutModal}
        onConfirm={confirmSignOut}
        onCancel={() => setShowSignOutModal(false)}
        userName={
          user
            ? [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
              user.username
            : null
        }
        userEmail={user?.email || null}
      />
    </AuthContext.Provider>
  );
};

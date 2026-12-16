import React, { createContext, useState, useContext, ReactNode, useEffect } from 'react';
import apiService from '../services/apiService';
import { auth } from '../config/firebase';
import { getRedirectResult, onAuthStateChanged, signOut } from 'firebase/auth';
import { authService } from '../services/authService';

// Types
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'patient' | 'doctor' | 'admin';
  country?: string;
  phone?: string;
  avatar?: string;
  hasUsedFreeConsultation?: boolean;
  hasUsedFreeChat?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, role?: string) => Promise<boolean>;
  logout: () => void;
  register: (userData: any) => Promise<boolean>;
  reloadSession: () => void;
  updateUser: (userData: Partial<User>) => void;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => false,
  logout: () => {},
  register: async () => false,
  reloadSession: () => {},
  updateUser: () => {},
});

// Debug logging helper that survives page redirects
const debugLog = (key: string, value: any) => {
  console.log(`🔵 [AUTH] ${key}:`, value);
  try {
    const logs = JSON.parse(sessionStorage.getItem('nephro_debug_logs') || '[]');
    logs.push({ time: new Date().toISOString(), key, value });
    sessionStorage.setItem('nephro_debug_logs', JSON.stringify(logs.slice(-20))); // Keep last 20 logs
  } catch {}
};

const getDebugLogs = () => {
  try {
    return JSON.parse(sessionStorage.getItem('nephro_debug_logs') || '[]');
  } catch {
    return [];
  }
};

// Cookie utility functions
const LOGOUT_FLAG_KEY = 'nephro_explicit_logout';

const setLogoutFlag = () => {
  try {
    localStorage.setItem(LOGOUT_FLAG_KEY, Date.now().toString());
  } catch {}
};

export const clearLogoutFlag = () => {
  try {
    localStorage.removeItem(LOGOUT_FLAG_KEY);
  } catch {}
};

const hasLogoutFlag = () => {
  try {
    return localStorage.getItem(LOGOUT_FLAG_KEY) !== null;
  } catch {
    return false;
  }
};

const setCookie = (name: string, value: string, days: number = 7) => {
  const expires = new Date();
  expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
  // Add SameSite and Secure attributes for better cookie handling
  document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
  console.log(`Cookie set: ${name} (expires in ${days} days)`);
};

const getCookie = (name: string): string | null => {
  const nameEQ = name + "=";
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
  }
  return null;
};

const deleteCookie = (name: string) => {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
};

// Utility function to detect user's country
const getUserCountry = (): string => {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timezone.includes('Kolkata') || timezone.includes('Mumbai')) return 'IN';
  if (timezone.includes('New_York') || timezone.includes('Chicago')) return 'US';
  if (timezone.includes('London')) return 'GB';
  if (timezone.includes('Sydney')) return 'AU';
  if (timezone.includes('Toronto')) return 'CA';
  return 'default';
};

// Synchronously read valid user cookie so returning users render in 0ms without a blocking spinner
const getInitialCookieUser = (): User | null => {
  try {
    if (typeof document === 'undefined' || hasLogoutFlag()) return null;
    const saved = getCookie('nephro_user');
    if (!saved) return null;
    const parsed = JSON.parse(decodeURIComponent(saved));
    if (parsed && parsed.email && parsed.name) {
      return parsed as User;
    }
  } catch {}
  return null;
};

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(() => getInitialCookieUser());
  // Only block UI on boot if we are returning from a pending Google signInWithRedirect
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      return getInitialCookieUser() === null && sessionStorage.getItem('nephro_firebase_redirect_pending') === '1';
    } catch {
      return false;
    }
  });
  const isRedirectProcessing = React.useRef(false);

  // Listen to Firebase auth state changes - this works even when getRedirectResult fails
  useEffect(() => {
    if (!auth) {
      debugLog('onAuthStateChanged', 'no auth object');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      debugLog('onAuthStateChanged', { hasUser: !!firebaseUser, email: firebaseUser?.email });
      
      // Bug 7 fix: If getRedirectResult is currently handling the user sync, skip to avoid race condition
      if (isRedirectProcessing.current) {
        debugLog('onAuthStateChanged', 'skipped because redirect processing is in progress');
        return;
      }

      debugLog('firebase_auth_state_changed', { 
        hasUser: !!firebaseUser, 
        email: firebaseUser?.email,
        uid: firebaseUser?.uid 
      });

      if (firebaseUser) {
        // If user explicitly logged out, do NOT automatically log back in on page refresh!
        if (hasLogoutFlag()) {
          debugLog('onAuthStateChanged_ignored', 'logout flag present, signing out Firebase');
          if (auth) {
            signOut(auth).catch(() => {});
          }
          setUser(null);
          deleteCookie('nephro_user');
          setLoading(false);
          return;
        }

        // User is signed in via Firebase and did not explicitly log out
        clearLogoutFlag();
        
        try {
          const idToken = await firebaseUser.getIdToken();
          debugLog('firebase_user_id_token', { tokenLength: idToken?.length });

          const response = await fetch('/api/auth/firebase-login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              idToken,
              user: {
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                displayName: firebaseUser.displayName,
                photoURL: firebaseUser.photoURL
              }
            })
          });

          debugLog('firebase_api_response', { status: response.status, ok: response.ok });

          if (response.ok) {
            const data = await response.json().catch(() => null);
            debugLog('firebase_api_success', data);
            
            if (data && data.user) {
              const backendUser = {
                id: data.user.id,
                name: data.user.name || firebaseUser.displayName || 'User',
                email: data.user.email || firebaseUser.email || '',
                role: data.user.role || 'patient',
                avatar: data.user.photoURL || firebaseUser.photoURL || '',
                country: getUserCountry(),
                hasUsedFreeConsultation: !!data.user.hasUsedFreeConsultation,
                hasUsedFreeChat: !!data.user.hasUsedFreeChat
              };
              setUser(backendUser);
              setCookie('nephro_user', encodeURIComponent(JSON.stringify(backendUser)), 7);
              debugLog('firebase_user_set_from_backend', backendUser);
            }
          } else {
            // Fallback to client-only user
            const fallbackUser = {
              id: firebaseUser.uid,
              name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
              email: firebaseUser.email || '',
              role: 'patient' as const,
              avatar: firebaseUser.photoURL || '',
              country: getUserCountry()
            };
            setUser(fallbackUser);
            setCookie('nephro_user', encodeURIComponent(JSON.stringify(fallbackUser)), 7);
            debugLog('firebase_fallback_user', fallbackUser);
          }
        } catch (err) {
          debugLog('firebase_auth_state_error', err);
        }
        
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Load user from cookie immediately, then sync with backend
  useEffect(() => {
    const loadUser = async () => {
      debugLog('loadUser_start', { hasAuth: !!auth });
      
      // If user explicitly logged out, clear any stored cookies/tokens immediately
      if (hasLogoutFlag()) {
        deleteCookie('nephro_user');
        if (auth?.currentUser) {
          signOut(auth).catch(() => {});
        }
        setUser(null);
        debugLog('logout_flag_detected', 'skipping auto login');
        setLoading(false);
        return;
      }

      try {
        let hasPendingRedirect = false;
        try {
          hasPendingRedirect = sessionStorage.getItem('nephro_firebase_redirect_pending') === '1';
        } catch {}

        // Only block initial load for Firebase redirect result if a redirect was actually initiated
        if (auth && hasPendingRedirect) {
          try {
            debugLog('checking_redirect_result', 'calling getRedirectResult');
            const redirectResult = await Promise.race([
              getRedirectResult(auth),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500))
            ]);
            try { sessionStorage.removeItem('nephro_firebase_redirect_pending'); } catch {}
            debugLog('redirect_result', { 
              hasResult: !!redirectResult, 
              hasUser: !!redirectResult?.user,
              email: redirectResult?.user?.email 
            });
            
            if (redirectResult && redirectResult.user) {
              isRedirectProcessing.current = true;
              clearLogoutFlag();
              debugLog('redirect_user_found', redirectResult.user.email);

              try {
                const idToken = await redirectResult.user.getIdToken();
                debugLog('got_id_token', { tokenLength: idToken?.length });
                
                const response = await fetch('/api/auth/firebase-login', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                  body: JSON.stringify({
                    idToken,
                    user: {
                      uid: redirectResult.user.uid,
                      email: redirectResult.user.email,
                      displayName: redirectResult.user.displayName,
                      photoURL: redirectResult.user.photoURL
                    }
                  })
                });

                debugLog('api_response', { status: response.status, ok: response.ok });

                if (!response.ok) {
                  const errText = await response.text().catch(() => '');
                  debugLog('api_error', { status: response.status, error: errText });
                  // Fallback to client-only user
                  const fallbackUser = {
                    id: redirectResult.user.uid,
                    name: redirectResult.user.displayName || redirectResult.user.email?.split('@')[0] || 'User',
                    email: redirectResult.user.email || '',
                    role: 'patient' as const,
                    avatar: redirectResult.user.photoURL || '',
                    country: getUserCountry()
                  };
                  setUser(fallbackUser);
                  setCookie('nephro_user', encodeURIComponent(JSON.stringify(fallbackUser)), 7);
                  debugLog('set_fallback_user', fallbackUser);
                } else {
                  const data = await response.json().catch(() => null);
                  debugLog('api_success', data);
                  // Use backend response for correct role
                  if (data && data.user) {
                    const backendUser = {
                      id: data.user.id,
                      name: data.user.name || redirectResult.user.displayName || 'User',
                      email: data.user.email || redirectResult.user.email || '',
                      role: data.user.role || 'patient',
                      avatar: data.user.photoURL || redirectResult.user.photoURL || '',
                      country: getUserCountry(),
                      hasUsedFreeConsultation: !!data.user.hasUsedFreeConsultation,
                hasUsedFreeChat: !!data.user.hasUsedFreeChat
                    };
                    setUser(backendUser);
                    setCookie('nephro_user', encodeURIComponent(JSON.stringify(backendUser)), 7);
                    debugLog('set_backend_user', backendUser);
                  } else {
                    // Fallback if no data
                    const fallbackUser = {
                      id: redirectResult.user.uid,
                      name: redirectResult.user.displayName || redirectResult.user.email?.split('@')[0] || 'User',
                      email: redirectResult.user.email || '',
                      role: 'patient' as const,
                      avatar: redirectResult.user.photoURL || '',
                      country: getUserCountry()
                    };
                    setUser(fallbackUser);
                    setCookie('nephro_user', encodeURIComponent(JSON.stringify(fallbackUser)), 7);
                    debugLog('set_fallback_user_no_data', fallbackUser);
                  }
                }
              } catch (syncErr) {
                debugLog('sync_error', syncErr);
                // Fallback to client-only user on error
                const fallbackUser = {
                  id: redirectResult.user.uid,
                  name: redirectResult.user.displayName || redirectResult.user.email?.split('@')[0] || 'User',
                  email: redirectResult.user.email || '',
                  role: 'patient' as const,
                  avatar: redirectResult.user.photoURL || '',
                  country: getUserCountry()
                };
                setUser(fallbackUser);
                setCookie('nephro_user', encodeURIComponent(JSON.stringify(fallbackUser)), 7);
              }

              setLoading(false);
              debugLog('redirect_flow_complete', 'returning early');
              return;
            }
            
            // getRedirectResult returned null - check onAuthStateChanged as fallback
            debugLog('redirect_result_null', 'checking onAuthStateChanged fallback');
          } catch (error) {
            debugLog('redirect_error', error);
          }
        }

        // Try to load from cookie immediately for faster UX
        const savedUser = getCookie('nephro_user');
        
        if (savedUser) {
          try {
            const userData = JSON.parse(decodeURIComponent(savedUser));
            
            // Validate that we have essential user data
            if (userData && userData.email && userData.name) {
              setUser(userData);
              setLoading(false); // Unblock UI immediately while verifying session in background
              
              // Verify session with backend in background
              try {
                const response = await apiService.makeRequest<{user: User}>('/auth/me', {});
                if (response.success && response.data?.user) {
                  const backendUser = response.data.user;
                  if (
                    backendUser?.email &&
                    userData?.email &&
                    backendUser.email !== userData.email
                  ) {
                    console.warn('Session email mismatch. Keeping cookie user and ignoring backend session user.');
                  } else if (JSON.stringify(userData) !== JSON.stringify(backendUser)) {
                    setUser(backendUser);
                    setCookie('nephro_user', encodeURIComponent(JSON.stringify(backendUser)), 7);
                  }
                }
              } catch (error) {
                console.warn('Background session verification failed:', error);
              }
            }
          } catch (error) {
            console.error('Error parsing user cookie:', error);
            deleteCookie('nephro_user');
          }
        } else {
          // Unblock public/guest views immediately if no session cookie, while still checking backend in background with short timeout
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3500);
          try {
            const response = await apiService.makeRequest<{user: User}>('/auth/me', {
              signal: controller.signal
            });
            clearTimeout(timer);
            if (response.success && response.data?.user) {
              setUser(response.data.user);
              setCookie('nephro_user', encodeURIComponent(JSON.stringify(response.data.user)), 7);
            }
          } catch (error) {
            clearTimeout(timer);
          }
        }

        setLoading(false);
      } catch (error) {
        console.error('Error loading user:', error);
        setLoading(false);
      }
    };
    
    loadUser();
  }, []);

  const login = async (email: string, password: string, role?: string): Promise<boolean> => {
    try {
      const response = await apiService.login(email, password);

      if (response.success && response.data?.user) {
        const userData = response.data.user as User;
        clearLogoutFlag();
        setUser(userData);
        // Save to cookie as backup
        setCookie('nephro_user', encodeURIComponent(JSON.stringify(userData)), 7);
        console.log('User logged in successfully:', userData);
        return true;
      } else {
        console.error('Login failed:', response.error);
        return false;
      }
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const logout = async () => {
    // Set logout flag immediately to prevent background listeners from re-authenticating
    setLogoutFlag();
    setUser(null);
    deleteCookie('nephro_user');

    try {
      await apiService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    // Sign out from Firebase Auth
    if (auth) {
      try {
        await signOut(auth);
        console.log('Firebase Auth signed out');
      } catch (firebaseError) {
        console.error('Firebase sign out error:', firebaseError);
      }
    }
    
    console.log('User logged out, Firebase cleared, cookie removed');
  };

  const register = async (userData: any): Promise<boolean> => {
    try {
      const response = await apiService.register(userData);

      if (response.success && response.data?.user) {
        const newUser = response.data.user as User;
        setUser(newUser);
        // Save to cookie for persistent session
        setCookie('nephro_user', encodeURIComponent(JSON.stringify(newUser)), 7);
        clearLogoutFlag();
        console.log('User registered and saved to cookie:', newUser);
        return true;
      } else {
        console.error('Registration failed:', response.error);
        return false;
      }
    } catch (error) {
      console.error('Registration error:', error);
      return false;
    }
  };

  const reloadSession = () => {
    // In a real app, this would reload user session from server
    // For now, just trigger a re-render
    if (user) {
      setUser({ ...user });
    }
  };

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      // Update cookie with new user data
      setCookie('nephro_user', encodeURIComponent(JSON.stringify(updatedUser)), 7);
      console.log('User updated and saved to cookie:', updatedUser);
    } else {
      // If no current user, set as new user
      const newUser: User = {
        id: userData.id || '',
        name: userData.name || '',
        email: userData.email || '',
        role: userData.role || 'patient',
        country: userData.country,
        avatar: userData.avatar,
        phone: userData.phone
      };
      setUser(newUser);
      setCookie('nephro_user', encodeURIComponent(JSON.stringify(newUser)), 7);
      console.log('New user set from Firebase login:', newUser);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register, reloadSession, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
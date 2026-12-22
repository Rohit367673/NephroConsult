import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  X,
  LogOut,
  User,
  TrendingUp,
  Calendar,
  Bot
} from 'lucide-react';

interface NavigationProps {
  onLoginOpen?: () => void;
  onSignupOpen?: () => void;
}

export function Navigation({ onLoginOpen, onSignupOpen }: NavigationProps) {
  const { user, loading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const triggerLogin = () => {
    setIsMenuOpen(false);
    if (onLoginOpen) {
      onLoginOpen();
    } else {
      navigate('/?action=login', { state: { showLogin: true } });
    }
  };

  const triggerSignup = () => {
    setIsMenuOpen(false);
    if (onSignupOpen) {
      onSignupOpen();
    } else {
      navigate('/?action=signup');
    }
  };

  const handleNavigation = (path: string) => {
    // Allow navigation while auth settles
    if (loading) {
      navigate(path);
      setIsMenuOpen(false);
      return;
    }

    const hasValidSession = user && user.email;

    // Booking plans should be browsable without forcing login upfront
    if (!hasValidSession && (path === '/profile' || path === '/ai-doctor' || path.includes('dashboard'))) {
      try {
        sessionStorage.setItem('redirect_after_login', path);
      } catch {}
      triggerLogin();
      return;
    }

    navigate(path);
    setIsMenuOpen(false);
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-50 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo */}
          <div
            className="flex items-center gap-2.5 cursor-pointer shrink-0 group"
            onClick={() => navigate('/')}
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden shadow-xs group-hover:scale-105 transition-transform">
              <img src="/logo.svg" alt="NephroConsult Logo" className="w-full h-full object-cover" />
            </div>
            <div className="leading-tight">
              <span className="block text-base sm:text-lg font-bold text-slate-900 tracking-tight">NephroConsult</span>
              <span className="block text-[11px] font-medium text-[#006f6f] whitespace-nowrap">International Kidney Care</span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/')}
              className={`px-2.5 lg:px-3 text-sm font-medium ${isActive('/') ? 'text-[#006f6f] bg-teal-50/70' : 'text-slate-700 hover:text-[#006f6f]'}`}
            >
              Home
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/about')}
              className={`px-2.5 lg:px-3 text-sm font-medium ${isActive('/about') ? 'text-[#006f6f] bg-teal-50/70' : 'text-slate-700 hover:text-[#006f6f]'}`}
            >
              About
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/booking')}
              className={`px-2.5 lg:px-3 text-sm font-semibold whitespace-nowrap ${isActive('/booking') ? 'text-[#006f6f] bg-teal-50/70' : 'text-[#006f6f] hover:bg-teal-50/60'}`}
            >
              <Calendar className="w-4 h-4 mr-1.5 shrink-0" />
              <span className="hidden lg:inline">Book Appointment</span>
              <span className="lg:hidden">Book</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/contact')}
              className={`px-2.5 lg:px-3 text-sm font-medium ${isActive('/contact') ? 'text-[#006f6f] bg-teal-50/70' : 'text-slate-700 hover:text-[#006f6f]'}`}
            >
              Contact
            </Button>

            {/* AI Doctor Link */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/ai-doctor')}
              className={`px-2.5 lg:px-3 text-sm font-medium whitespace-nowrap flex items-center gap-1.5 ${
                isActive('/ai-doctor') ? 'text-[#006f6f] bg-teal-50/70' : 'text-[#006f6f] hover:bg-teal-50/60'
              }`}
            >
              <Bot className="w-4 h-4 shrink-0" />
              <span>AI Doctor</span>
              <span className="hidden xl:inline-block text-[10px] font-semibold bg-[#006f6f]/10 text-[#006f6f] px-1.5 py-0.5 rounded-full">
                New
              </span>
            </Button>

            <div className="h-5 w-px bg-slate-200 mx-1.5 hidden lg:block" />

            {user ? (
              <div className="flex items-center gap-1.5 lg:gap-2">
                {user.role === 'admin' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleNavigation('/admin')}
                    className={`px-2.5 lg:px-3 text-sm font-medium whitespace-nowrap ${isActive('/admin') ? 'text-[#006f6f] bg-teal-50/70' : 'text-slate-700 hover:text-[#006f6f]'}`}
                  >
                    <TrendingUp className="w-4 h-4 mr-1.5 shrink-0" />
                    Admin
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleNavigation('/profile')}
                  className={`px-2.5 lg:px-3 text-sm font-medium whitespace-nowrap ${isActive('/profile') ? 'text-[#006f6f] bg-teal-50/70' : 'text-slate-700 hover:text-[#006f6f]'}`}
                >
                  <User className="w-4 h-4 mr-1.5 shrink-0" />
                  Profile
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={logout}
                  className="px-3 text-sm font-medium border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 mr-1.5 shrink-0" />
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={triggerLogin}
                  className="px-3.5 text-sm font-medium border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Login
                </Button>
                <Button
                  size="sm"
                  onClick={triggerSignup}
                  className="px-3.5 text-sm font-semibold bg-[#006f6f] hover:bg-[#005555] text-white"
                >
                  Sign Up
                </Button>
              </div>
            )}
          </nav>

          {/* Mobile menu and profile */}
          <div className="flex items-center gap-2.5 md:hidden">
            {user && (
              <button
                type="button"
                onClick={() => handleNavigation('/profile')}
                className="w-9 h-9 rounded-full overflow-hidden border-2 border-teal-600/20 shadow-xs shrink-0"
                aria-label="Open profile"
              >
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const currentSrc = e.currentTarget.src;
                      if (currentSrc.includes('googleusercontent.com') && !currentSrc.includes('proxy')) {
                        e.currentTarget.src = `https://images.weserv.nl/?url=${encodeURIComponent(currentSrc)}&w=200&h=200&fit=cover&mask=circle`;
                        return;
                      }
                      e.currentTarget.style.display = 'none';
                      const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                      if (fallback) fallback.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div
                  className="w-full h-full bg-gradient-to-br from-[#006f6f] to-[#004f4f] flex items-center justify-center"
                  style={{ display: user.avatar ? 'none' : 'flex' }}
                >
                  <span className="text-white text-xs font-semibold">
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                </div>
              </button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="h-9 w-9 p-0"
              aria-label="Toggle navigation menu"
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden border-t border-slate-200 py-3 space-y-1.5 overflow-hidden bg-white"
            >
              <Button
                variant="ghost"
                className={`w-full justify-start ${isActive('/') ? 'text-[#006f6f] bg-teal-50/70 font-semibold' : ''}`}
                onClick={() => handleNavigation('/')}
              >
                Home
              </Button>
              <Button
                variant="ghost"
                className={`w-full justify-start ${isActive('/about') ? 'text-[#006f6f] bg-teal-50/70 font-semibold' : ''}`}
                onClick={() => handleNavigation('/about')}
              >
                About Dr. Ilango
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start text-[#006f6f] font-semibold"
                onClick={() => handleNavigation('/booking')}
              >
                <Calendar className="w-4 h-4 mr-2 shrink-0" />
                Book Appointment
              </Button>
              <Button
                variant="ghost"
                className={`w-full justify-start ${isActive('/contact') ? 'text-[#006f6f] bg-teal-50/70 font-semibold' : ''}`}
                onClick={() => handleNavigation('/contact')}
              >
                Contact
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start text-[#006f6f] font-medium flex items-center gap-2"
                onClick={() => handleNavigation('/ai-doctor')}
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>AI Doctor</span>
                <span className="text-xs bg-[#006f6f]/10 text-[#006f6f] px-2 py-0.5 rounded-full">New</span>
              </Button>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {user ? (
                  <>
                    {user.role === 'admin' && (
                      <Button
                        variant="ghost"
                        className="w-full justify-start"
                        onClick={() => handleNavigation('/admin')}
                      >
                        <TrendingUp className="w-4 h-4 mr-2 shrink-0" />
                        Admin Panel
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => handleNavigation('/profile')}
                    >
                      <User className="w-4 h-4 mr-2 shrink-0" />
                      Profile
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={logout}>
                      <LogOut className="w-4 h-4 mr-2 shrink-0" />
                      Logout
                    </Button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button variant="outline" className="w-full" onClick={triggerLogin}>
                      Login
                    </Button>
                    <Button className="w-full bg-[#006f6f] hover:bg-[#005555] text-white" onClick={triggerSignup}>
                      Sign Up
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { GoogleLoginButton } from './GoogleLoginButton';
import { hasFirebaseCredentials } from '../config/firebase';

const ADMIN_EMAILS = ['rohit367673@gmail.com', 'suyambu54321@gmail.com', 'drs.ilangos@gmail.com'];

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignupOpen: () => void;
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
}

export function LoginModal({
  isOpen,
  onClose,
  onSignupOpen,
  onSuccess,
  title = 'Welcome Back',
  subtitle = 'Sign in to your NephroConsult account',
}: LoginModalProps) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const cleanEmail = formData.email.trim().toLowerCase();
    const success = await login(cleanEmail, formData.password);

    if (success) {
      onClose();
      toast.success('Welcome back!');
      if (onSuccess) {
        onSuccess();
      } else {
        const target = sessionStorage.getItem('redirect_after_login');
        if (target) {
          sessionStorage.removeItem('redirect_after_login');
          navigate(target);
        } else if (ADMIN_EMAILS.includes(cleanEmail)) {
          navigate('/admin');
        } else {
          navigate('/profile');
        }
      }
    } else {
      toast.error('Invalid credentials. Please try again.');
    }

    setIsLoading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="sr-only">Login to NephroConsult</DialogTitle>
          <DialogDescription className="sr-only">
            Sign in to your NephroConsult account to continue your consultation or access your dashboard
          </DialogDescription>
        </DialogHeader>
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
        >
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-gradient-to-br from-[#006f6f] to-[#004f4f] rounded-xl flex items-center justify-center mx-auto mb-3.5 shadow-sm">
              <span className="text-white text-2xl font-bold">N</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
            <p className="text-sm text-gray-600 mt-1.5">{subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>Email Address</Label>
              <Input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Enter your email"
                className="h-11 mt-1"
              />
            </div>

            <div>
              <Label>Password</Label>
              <Input
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Enter your password"
                className="h-11 mt-1"
              />
            </div>

            <Button
              type="submit"
              className="w-full h-11 bg-[#006f6f] hover:bg-[#005555] font-semibold"
              disabled={isLoading}
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {hasFirebaseCredentials && (
            <div className="mt-4">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">Or continue with</span>
                </div>
              </div>
              <div className="mt-4">
                <GoogleLoginButton
                  onSuccess={() => {
                    onClose();
                    if (onSuccess) {
                      onSuccess();
                    } else {
                      const target = sessionStorage.getItem('redirect_after_login');
                      if (target) {
                        sessionStorage.removeItem('redirect_after_login');
                        navigate(target);
                      }
                    }
                  }}
                  className="w-full"
                />
              </div>
            </div>
          )}

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  onClose();
                  onSignupOpen();
                }}
                className="text-[#006f6f] hover:underline p-0 font-semibold"
              >
                Sign up here
              </Button>
            </p>
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}

export default LoginModal;

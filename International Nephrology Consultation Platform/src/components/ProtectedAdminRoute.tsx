import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'sonner';
import { Lock, Mail, ShieldCheck, ArrowLeft } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';

interface ProtectedAdminRouteProps {
  children: React.ReactNode;
}

// Admin email addresses
const ADMIN_EMAILS = [
  'rohit367673@gmail.com',
  'suyambu54321@gmail.com',
  'drs.ilangos@gmail.com'
];

const isAllowedAdmin = (email?: string | null) =>
  ADMIN_EMAILS.includes((email || '').toLowerCase().trim());

export function ProtectedAdminRoute({ children }: ProtectedAdminRouteProps) {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Only show unauthorized toast if a non-admin signed-in user tries to access /admin
    if (!loading && user && !isAllowedAdmin(user.email)) {
      toast.error('Unauthorized access to admin panel');
    }
  }, [user, loading]);

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-[#006f6f]/5">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#006f6f] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  // If signed in as a non-admin patient, redirect to home
  if (user && !isAllowedAdmin(user.email)) {
    return <Navigate to="/" replace />;
  }

  // If not signed in yet, show direct Doctor Admin Sign-In form (works without Google sign-in)
  if (!user) {
    const handleAdminLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      const cleanEmail = email.trim().toLowerCase();
      if (!isAllowedAdmin(cleanEmail)) {
        toast.error('This portal is restricted to authorized doctor admin accounts.');
        return;
      }
      setSubmitting(true);
      const ok = await login(cleanEmail, password);
      if (ok) {
        toast.success('Signed in to Doctor Admin Panel');
      } else {
        toast.error('Invalid email or password. Please check your credentials.');
      }
      setSubmitting(false);
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-[#006f6f]/10 p-4">
        <Card className="w-full max-w-md border-slate-200 shadow-xl">
          <CardHeader className="text-center space-y-3 pb-4">
            <div className="w-14 h-14 bg-gradient-to-br from-[#006f6f] to-[#004f4f] rounded-xl flex items-center justify-center mx-auto shadow-sm">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-slate-900">
              Doctor Admin Portal
            </CardTitle>
            <CardDescription className="text-slate-600">
              Sign in directly with your doctor admin email and password
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email">Admin Email</Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter doctor admin email"
                    className="h-11 pl-10"
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Password</Label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-11 pl-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full h-11 bg-[#006f6f] hover:bg-[#005555] text-white font-semibold"
              >
                {submitting ? 'Signing in...' : 'Sign In to Admin Panel'}
              </Button>
            </form>

            <div className="pt-2 border-t border-slate-100 text-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate('/')}
                className="text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to NephroConsult Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render admin dashboard if authorized
  return <>{children}</>;
}

export default ProtectedAdminRoute;

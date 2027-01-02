import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Button } from './components/ui/button';
import { Badge } from './components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Textarea } from './components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './components/ui/dialog';
import { Toaster, toast } from 'sonner';
import {
  Heart, Shield, Calendar, Clock, Video, Phone, FileText, User,
  Mail, MapPin, Star, Award, Stethoscope, Globe,
  Eye, EyeOff, LogOut, Linkedin, Twitter, ChevronDown,
  CheckCircle2, Users, TrendingUp, ArrowRight, PlayCircle,
  MessageCircle, Upload, Bot, ChevronLeft, ChevronRight
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { GoogleLoginButton } from './components/GoogleLoginButton';
import { OTPSignupModal } from './components/OTPSignupModal';
import { LoginModal } from './components/LoginModal';
import { ConsultationGuideSection } from './components/ConsultationGuideSection';
import { Navigation } from './components/Navigation';
import Footer from './components/Footer';
import ProtectedAdminRoute from './components/ProtectedAdminRoute';
import SEOHead from './components/SEOHead';
import { seoConfigs } from './utils/seoConfigs';
import { SEO_TOPICS } from './data/seoTopics';
// Images
import DoctorPhoto from './asset/PHOTO-2025-09-26-17-36-15.jpg';
import KidneyAnatomyImage from './asset/images.jpeg';
import { hasFirebaseCredentials } from './config/firebase';

// Lazy-loaded heavy routes for fast initial HomePage paint
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const PaymentPage = lazy(() => import('./pages/PaymentPage').then(m => ({ default: m.PaymentPage })));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'));
const BookingPage = lazy(() => import('./pages/BookingPage'));
const AIDoctorPage = lazy(() => import('./pages/AIDoctorPage'));
const DoctorChatPage = lazy(() => import('./pages/DoctorChatPage'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const TermsPage = lazy(() => import('./pages/public/TermsPage'));
const CookiesPolicyPage = lazy(() => import('./pages/public/CookiesPolicyPage'));
const DebugPage = lazy(() => import('./pages/DebugPage'));
const SpecialtyGuidePage = lazy(() => import('./pages/SpecialtyGuidePage'));
const SimpleChatbot = lazy(() => import('./components/SimpleChatbot').then(m => ({ default: m.SimpleChatbot })));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-[#006f6f]/5">
    <div className="text-center">
      <div className="w-10 h-10 border-4 border-[#006f6f] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
      <p className="text-sm font-medium text-slate-600">Loading NephroConsult...</p>
    </div>
  </div>
);

// Regional pricing (aligned with timezoneUtils.ts)
const regionalPricing: Record<string, { consultation: number; currency: string; symbol: string }> = {
  'IN': { consultation: 2500, currency: 'INR', symbol: '₹' },
  'US': { consultation: 30, currency: 'USD', symbol: '$' },
  'GB': { consultation: 25, currency: 'GBP', symbol: '£' },
  'AU': { consultation: 45, currency: 'AUD', symbol: 'A$' },
  'CA': { consultation: 40, currency: 'CAD', symbol: 'C$' },
  'default': { consultation: 30, currency: 'USD', symbol: '$' }
};

const getUserCountry = (): string => {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timezone.includes('Kolkata') || timezone.includes('Mumbai')) return 'IN';
  if (timezone.includes('New_York') || timezone.includes('Chicago')) return 'US';
  if (timezone.includes('London')) return 'GB';
  if (timezone.includes('Sydney')) return 'AU';
  if (timezone.includes('Toronto')) return 'CA';
  return 'default';
};

// Shared LoginModal imported from ./components/LoginModal.tsx

// Enhanced Home Page Component
function HomePage() {
  const { user } = useAuth();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  // Use user's country if logged in, otherwise detect from timezone
  const userCountry = user?.country || getUserCountry();

  const hasUsedFree = Boolean(
    (user?.hasUsedFreeConsultation && user?.hasUsedFreeChat) ||
    (user?.email && (() => {
      try {
        const usedApt = localStorage.getItem(`nephro_free_used_${user.email.toLowerCase()}`) === 'true';
        const usedChat = localStorage.getItem(`nephro_free_chat_used_${user.email.toLowerCase()}`) === 'true';
        return usedApt && usedChat;
      } catch {
        return false;
      }
    })())
  );
  const showFreeOffer = !hasUsedFree;

  const handleBookConsultationClick = (plan?: 'initial' | 'doctor_chat') => {
    navigate(plan ? `/booking?plan=${plan}` : '/booking');
  };

  const scrollToVideoGuide = () => {
    const el = document.getElementById('how-it-works-video');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isIndiaUser = userCountry === 'IN';
  const videoRegularLabel = isIndiaUser ? '₹499' : '$29';
  const chatRegularLabel = isIndiaUser ? '₹100' : '$1';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'login' || (location.state as any)?.showLogin) {
      setIsLoginOpen(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get('action') === 'signup') {
      setIsSignupOpen(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [location.state]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-white overflow-x-clip"
    >
      <Navigation 
        onLoginOpen={() => setIsLoginOpen(true)}
        onSignupOpen={() => setIsSignupOpen(true)}
      />
      
      {/* Modern Split Clinical Hero Section */}
      <section className="relative py-10 sm:py-16 lg:py-20 bg-gradient-to-b from-[#f4fbfa] via-white to-white border-b border-slate-100 overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(0,111,111,0.08), transparent 45%), radial-gradient(circle at 85% 30%, rgba(16,185,129,0.08), transparent 40%)'
          }}
        />

        <div className="container-medical relative z-10">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Value Proposition */}
            <motion.div
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="lg:col-span-7 text-center lg:text-left"
            >
              {showFreeOffer ? (
                <button
                  type="button"
                  onClick={() => handleBookConsultationClick()}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold mb-5 hover:bg-emerald-100/70 transition-colors cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span>1st Video Consultation &amp; 1st Doctor Chat FREE</span>
                </button>
              ) : (
                <Badge className="mb-5 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/20 text-xs font-semibold">
                  International Tele-Nephrology Clinic
                </Badge>
              )}

              <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-[52px] font-extrabold text-slate-900 tracking-tight leading-[1.12] mb-5">
                Specialized Kidney Care,{' '}
                <span className="text-[#006f6f]">Online &amp; Direct</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto lg:mx-0 mb-7">
                Consult Senior Nephrologist{' '}
                <strong className="text-slate-900 font-semibold">Dr. Ilango S. Prakasam</strong>{' '}
                via 1-on-1 Google Meet video call or upload blood &amp; urine reports for clinical review and digital prescriptions worldwide.
              </p>

              {/* Focused CTA Cluster */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 mb-8">
                <Button
                  size="lg"
                  onClick={() => handleBookConsultationClick()}
                  className="h-12 px-7 bg-[#006f6f] hover:bg-[#005555] text-white font-semibold rounded-xl shadow-lg shadow-[#006f6f]/20 text-sm sm:text-base"
                >
                  <Calendar className="w-4 h-4 mr-2 shrink-0" />
                  <span>{showFreeOffer ? 'See Plans & Book Free' : 'See Consultation Plans'}</span>
                  <ArrowRight className="w-4 h-4 ml-2 shrink-0" />
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  onClick={scrollToVideoGuide}
                  className="h-12 px-6 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl text-sm sm:text-base"
                >
                  <PlayCircle className="w-4 h-4 mr-2 text-[#006f6f] shrink-0" />
                  <span>Watch 1-Min Flow Guide</span>
                </Button>
              </div>

              {/* Clean Minimalist Trust Metrics */}
              <div className="pt-6 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center lg:text-left max-w-xl mx-auto lg:mx-0">
                <div>
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900">5,000+</div>
                  <div className="text-xs text-slate-500">Patients Helped</div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900">15+ Yrs</div>
                  <div className="text-xs text-slate-500">Renal Experience</div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900">4.9 / 5</div>
                  <div className="text-xs text-slate-500">Patient Rating</div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900">100%</div>
                  <div className="text-xs text-slate-500">Private &amp; Secure</div>
                </div>
              </div>
            </motion.div>

            {/* Right Doctor Authority & Quick Plan Card */}
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.4, ease: 'easeOut' }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/5 p-5 sm:p-6">
                {/* Doctor Identity Row */}
                <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
                  <div className="w-20 aspect-[2/3] rounded-xl overflow-hidden border-2 border-[#006f6f]/20 shrink-0 bg-slate-100 shadow-sm">
                    <img
                      src={DoctorPhoto}
                      alt="Dr. Ilango S. Prakasam"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-[#006f6f] text-[11px] font-bold border border-teal-200/70 mb-1">
                      <Award className="w-3 h-3 shrink-0" />
                      Senior Nephrologist
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 truncate">
                      Dr. Ilango S. Prakasam
                    </h2>
                    <p className="text-xs text-slate-500">
                      MBBS, MD, DM Nephrology • Worldwide Telehealth
                    </p>
                  </div>
                </div>

                {/* Quick Option Selector Inside Hero */}
                <div className="py-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Quick Start (No Login to Browse Plans)
                  </p>

                  <button
                    type="button"
                    onClick={() => handleBookConsultationClick('initial')}
                    className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#006f6f] hover:bg-teal-50/40 transition-all flex items-center justify-between gap-3 group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#006f6f]/10 text-[#006f6f] flex items-center justify-center shrink-0">
                        <Video className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">1-on-1 Video Call</div>
                        <div className="text-xs text-slate-500">45-min Meet + Rx</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {showFreeOffer ? '1st FREE' : videoRegularLabel}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#006f6f] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBookConsultationClick('doctor_chat')}
                    className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#006f6f] hover:bg-emerald-50/40 transition-all flex items-center justify-between gap-3 group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">Doctor Chat</div>
                        <div className="text-xs text-slate-500">Report Review + Reply</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {showFreeOffer ? '1st FREE' : chatRegularLabel}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#006f6f] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                </div>

                {/* Footer row inside card */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('/about')}
                    className="font-semibold text-[#006f6f] hover:underline cursor-pointer"
                  >
                    Meet Dr. Ilango →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        try { sessionStorage.setItem('redirect_after_login', '/ai-doctor'); } catch {}
                        setIsLoginOpen(true);
                      } else {
                        navigate('/ai-doctor');
                      }
                    }}
                    className="font-medium text-slate-600 hover:text-[#006f6f] flex items-center gap-1 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#006f6f]" />
                    <span>Ask AI Assistant</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Direct Consultation Plan Comparison (No Login Wall to Browse) */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="container-medical">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-10">
              <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/20 text-xs font-semibold">
                Transparent Plans &amp; Pricing
              </Badge>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight mb-2.5">
                Choose How You Want to Consult <span className="text-[#006f6f]">Dr. Ilango</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
                Compare both consultation options freely below. Sign-in is requested only after you pick a plan and move forward.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
              {/* Plan 1: Live Video Call */}
              <div
                onClick={() => handleBookConsultationClick('initial')}
                className="group cursor-pointer rounded-2xl border-2 border-slate-200 hover:border-[#006f6f] bg-gradient-to-br from-white to-teal-50/35 p-6 sm:p-7 shadow-xs hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#006f6f] text-white flex items-center justify-center shrink-0">
                        <Video className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900">1-on-1 Live Video Call</h3>
                        <p className="text-xs sm:text-sm text-slate-500">45 min via Google Meet</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {showFreeOffer ? (
                        <>
                          <span className="text-xs text-slate-400 line-through block">{videoRegularLabel}</span>
                          <span className="text-xl sm:text-2xl font-extrabold text-emerald-600">FREE</span>
                        </>
                      ) : (
                        <span className="text-xl sm:text-2xl font-extrabold text-[#006f6f]">{videoRegularLabel}</span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                    Talk face-to-face with Dr. Ilango S. Prakasam for comprehensive kidney evaluation, medication planning, and treatment guidance.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 mb-6">
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#006f6f] shrink-0" />Instant confirmation email &amp; Google Meet link</li>
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#006f6f] shrink-0" />Optional lab PDFs reviewed during the call</li>
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#006f6f] shrink-0" />Official digital prescription saved in Profile</li>
                  </ul>
                </div>
                <Button className="w-full h-11 bg-[#006f6f] hover:bg-[#005555] text-white font-semibold rounded-xl">
                  {showFreeOffer ? 'Choose Video Consultation (1st Free)' : 'Select Video Consultation'}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>

              {/* Plan 2: Upload Reports & Doctor Chat */}
              <div
                onClick={() => handleBookConsultationClick('doctor_chat')}
                className="group cursor-pointer rounded-2xl border-2 border-slate-200 hover:border-[#006f6f] bg-gradient-to-br from-white to-emerald-50/35 p-6 sm:p-7 shadow-xs hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900">Upload Reports &amp; Doctor Chat</h3>
                        <p className="text-xs sm:text-sm text-slate-500">Doctor reply within 12–24 hrs</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {showFreeOffer ? (
                        <>
                          <span className="text-xs text-slate-400 line-through block">{chatRegularLabel}</span>
                          <span className="text-xl sm:text-2xl font-extrabold text-emerald-600">FREE</span>
                        </>
                      ) : (
                        <span className="text-xl sm:text-2xl font-extrabold text-[#006f6f]">{chatRegularLabel}</span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                    No call scheduling needed. Upload blood, urine, or creatinine PDFs anytime and receive Dr. Ilango&apos;s written opinion and direct chat.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 mb-6">
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />Upload multiple lab PDFs &amp; report photos</li>
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />Two-way Doctor Chat + email alert per reply</li>
                    <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />Digital prescription &amp; summary in Profile</li>
                  </ul>
                </div>
                <Button className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl">
                  {showFreeOffer ? 'Upload Reports & Chat (1st Free)' : 'Start Report Review & Chat'}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </div>

            {/* Clean 4-Step Flow Strip */}
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5">
              {[
                { num: '1', label: 'Pick Plan First', desc: 'View pricing freely' },
                { num: '2', label: 'Quick Sign-In', desc: 'Google or email' },
                { num: '3', label: 'Meet or Upload', desc: 'Slot or PDF reports' },
                { num: '4', label: 'Care & Rx', desc: 'Email + Profile access' },
              ].map((s) => (
                <div key={s.num} className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#006f6f] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {s.num}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">{s.label}</div>
                    <div className="text-[11px] text-slate-500 truncate">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Patient Walkthrough Video Section */}
      <ConsultationGuideSection />

      {/* AI Doctor Dark Architectural Showcase */}
      <section className="py-14 sm:py-20 bg-gradient-to-br from-slate-900 via-slate-900 to-[#003f3f] text-white">
        <div className="container-medical">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <Badge className="mb-3 px-3.5 py-1 bg-teal-500/15 text-teal-300 border-teal-400/30 text-xs font-semibold">
                  <Bot className="w-3.5 h-3.5 mr-1.5 inline" />
                  24/7 AI Kidney Companion
                </Badge>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mb-2.5">
                  Have Questions Right Now? Meet Your AI Assistant
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Explore kidney health explanations, diet questions, and preparation checklists anytime before your consultation with Dr. Ilango.
                </p>
              </div>
              <Button
                size="lg"
                onClick={() => {
                  if (!user) {
                    try { sessionStorage.setItem('redirect_after_login', '/ai-doctor'); } catch {}
                    setIsLoginOpen(true);
                    toast.info('Please sign in to consult with the AI Doctor');
                  } else {
                    navigate('/ai-doctor');
                  }
                }}
                className="h-12 px-7 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl shrink-0"
              >
                <Bot className="w-4 h-4 mr-2" />
                Launch AI Doctor
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {[
                { icon: Bot, title: '24/7 Availability', description: 'Instant kidney health explanations anytime, anywhere.' },
                { icon: MessageCircle, title: 'Voice & Text Chat', description: 'Ask questions naturally and get clear, structured answers.' },
                { icon: Clock, title: 'Prepares Your Visit', description: 'Organizes symptoms and lab questions ahead of your booking.' },
                { icon: Shield, title: 'Encrypted Privacy', description: 'HIPAA-grade protection so your medical details stay confidential.' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/5 border border-white/10 p-5 hover:bg-white/10 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/25 flex items-center justify-center mb-4">
                    <item.icon className="w-5 h-5 text-teal-300" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1.5">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Capabilities & Conditions Bento Section */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="container-medical">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
              <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/20 text-xs font-semibold">
                Complete Clinical Workflow
              </Badge>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight mb-2.5">
                Everything Needed for Kidney Care
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Built around clear communication, verified prescriptions, and effortless follow-up.
              </p>
            </div>

            {/* 3 Capability Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 mb-12">
              {[
                {
                  icon: Video,
                  title: 'HD Video Consultations',
                  description: 'Direct 45-minute face-to-face call with Dr. Ilango via encrypted Google Meet links sent right to your inbox.',
                },
                {
                  icon: Upload,
                  title: 'Lab Report Review & Chat',
                  description: 'Upload blood creatinine, eGFR, or urine PDFs anytime for detailed written evaluation and chat follow-up.',
                },
                {
                  icon: FileText,
                  title: 'Digital Prescriptions',
                  description: 'Receive clear medication schedules, dosage instructions, and next-review timelines saved inside My Profile.',
                },
              ].map((feature) => (
                <div
                  key={feature.title}
                  onClick={() => handleBookConsultationClick()}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-[#006f6f] p-6 transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#006f6f] text-white flex items-center justify-center mb-4">
                      <feature.icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">{feature.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-5">{feature.description}</p>
                  </div>
                  <div className="inline-flex items-center text-xs font-bold text-[#006f6f]">
                    <span>Explore Consultation</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              ))}
            </div>

            {/* Modern 2-Col Education + Conditions Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-8">
              <div className="lg:col-span-5">
                <div className="rounded-xl overflow-hidden aspect-[4/3] border border-slate-200 shadow-sm bg-white">
                  <img
                    src={KidneyAnatomyImage}
                    alt="Kidney anatomy and nephrology care"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
                    Conditions &amp; Kidney Health Managed by Dr. Ilango
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Your kidneys filter waste, balance fluids and electrolytes, and regulate blood pressure. Early specialist review helps preserve long-term kidney function.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Chronic Kidney Disease (CKD)', to: '/conditions/chronic-kidney-disease' },
                    { label: 'High Creatinine / Low eGFR', to: '/symptoms' },
                    { label: 'Diabetic Nephropathy', to: '/conditions/diabetic-nephropathy' },
                    { label: 'Protein in Urine (Proteinuria)', to: '/conditions/proteinuria' },
                    { label: 'Glomerulonephritis', to: '/conditions/glomerulonephritis' },
                    { label: 'Kidney Stones Prevention', to: '/conditions/kidney-stones' },
                    { label: 'Dialysis Planning', to: '/services/dialysis' },
                    { label: 'Transplant Guidance', to: '/services/kidney-transplant' },
                    { label: 'Acute Kidney Injury', to: '/conditions/acute-kidney-injury' },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#006f6f] hover:text-[#006f6f] text-xs font-semibold text-slate-800 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#006f6f] shrink-0" />
                      {item.label}
                    </Link>
                  ))}
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <Button
                    onClick={() => handleBookConsultationClick()}
                    className="bg-[#006f6f] hover:bg-[#005555] text-white font-semibold rounded-xl"
                  >
                    {showFreeOffer ? 'Start 1st Consultation Free' : 'Book Consultation'}
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate('/about')}
                    className="border-slate-300 text-slate-700 hover:bg-white rounded-xl"
                  >
                    Dr. Ilango&apos;s Credentials
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Closing Conversion Banner */}
      <section className="py-12 sm:py-16 bg-slate-50 border-t border-slate-200/70">
        <div className="container-medical">
          <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-r from-[#006f6f] to-[#004f4f] text-white p-7 sm:p-10 lg:p-12 text-center shadow-xl">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight mb-3">
              Ready to Speak With a Senior Nephrologist?
            </h2>
            <p className="text-sm sm:text-base text-teal-100 max-w-2xl mx-auto mb-7 leading-relaxed">
              Browse plans and pricing freely — sign in only when you confirm your consultation slot or upload your reports.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                size="lg"
                onClick={() => handleBookConsultationClick()}
                className="w-full sm:w-auto h-12 px-8 bg-white text-[#006f6f] hover:bg-teal-50 font-bold rounded-xl shadow-md"
              >
                <Calendar className="w-4 h-4 mr-2" />
                {showFreeOffer ? 'Book Your 1st Consultation Free' : 'Book Your Consultation'}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => navigate('/contact')}
                className="w-full sm:w-auto h-12 px-7 border-white/35 bg-transparent text-white hover:bg-white/10 font-semibold rounded-xl"
              >
                <Phone className="w-4 h-4 mr-2" />
                Contact Team
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Patient FAQ Section (Synced with FAQPage JSON-LD) */}
      <section id="faq" className="py-12 sm:py-16 bg-white border-t border-slate-100">
        <div className="container-medical">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 sm:mb-10">
              <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/25 text-xs font-semibold">
                Common Questions
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  q: 'Is my 1st consultation or Doctor Chat really free?',
                  a: 'Yes. New patients receive both their 1st 45-minute Live Video Consultation and their 1st Doctor Chat lab evaluation completely free, with local pricing shown upfront.',
                },
                {
                  q: 'Can I compare plans before signing in?',
                  a: 'Yes. Browse Video Consultation and Doctor Chat plans freely without any login popup. Sign-in is requested only when you confirm a slot or upload reports.',
                },
                {
                  q: 'How do I share creatinine or urine lab PDFs?',
                  a: 'Choose Doctor Chat, describe your symptoms, and attach your blood/urine PDFs or photos. Dr. Ilango reviews them in 12–24 hours with email alerts on every reply.',
                },
                {
                  q: 'Where do I join Google Meet & get prescriptions?',
                  a: 'Every confirmed booking sends an instant email with a one-click Join Google Meet button, and all upcoming visits, reports, and prescriptions stay inside My Profile.',
                },
              ].map((item) => (
                <div
                  key={item.q}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60"
                >
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-1.5">
                    {item.q}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />

      <LoginModal 
        isOpen={isLoginOpen} 
        onClose={() => setIsLoginOpen(false)}
        onSignupOpen={() => {
          setIsLoginOpen(false);
          setIsSignupOpen(true);
        }}
      />
      <OTPSignupModal 
        isOpen={isSignupOpen} 
        onClose={() => setIsSignupOpen(false)}
      />
    </motion.div>
  );
}



// Contact Page Component
function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
    urgency: 'normal'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (!formData.name.trim() || !formData.email.trim() || !formData.subject.trim() || !formData.message.trim()) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);
    
    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Here you would typically send the data to your backend
      console.log('Contact form submitted:', formData);
      
      toast.success('Message sent successfully! We\'ll get back to you within 24 hours.');
      
      // Reset form
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: '',
        urgency: 'normal'
      });
    } catch (error) {
      toast.error('Failed to send message. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-white"
    >
      <Navigation 
        onLoginOpen={() => setIsLoginOpen(true)}
        onSignupOpen={() => setIsSignupOpen(true)}
      />
      
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#006f6f]/5 to-[#006f6f]/10 py-14 sm:py-20">
        <div className="container-medical">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center max-w-4xl mx-auto"
          >
            <motion.h1 variants={itemVariants} className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
              Contact NephroConsult
            </motion.h1>
            <motion.p variants={itemVariants} className="text-base sm:text-xl text-gray-600 mb-6 sm:mb-8">
              Get in touch with Dr. Ilango S. Prakasam's team for expert nephrology consultation and support
            </motion.p>
            <motion.div variants={itemVariants} className="flex flex-wrap justify-center gap-4 sm:gap-8 text-sm text-gray-600">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-[#006f6f] shrink-0" />
                <span>24/7 Support</span>
              </div>
              <div className="flex items-center space-x-2">
                <Globe className="w-5 h-5 text-[#006f6f] shrink-0" />
                <span>Global Access</span>
              </div>
              <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-[#006f6f] shrink-0" />
                <span>Secure Communication</span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Contact Methods & Form */}
      <section className="py-16 sm:py-20 bg-white overflow-hidden">
        <div className="container-medical">
          <div className="max-w-7xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-10 lg:gap-12">
              {/* Contact Information */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                className="space-y-8"
              >
                <div>
                  <h2 className="text-3xl font-bold text-gray-900 mb-6">Get in Touch</h2>
                  <p className="text-gray-600 mb-8">
                    Multiple ways to reach our team for consultation, support, or emergency assistance.
                  </p>
                </div>

                <div className="space-y-6">
                  {[
                    {
                      icon: MessageCircle,
                      title: "Email Support", 
                      primary: "contact@nephroconsult.com",
                      secondary: "Response within 24 hours",
                      description: "For non-urgent inquiries and appointment requests"
                    },
                    {
                      icon: Video,
                      title: "Emergency Consultation",
                      primary: "Book Urgent Appointment",
                      secondary: "Same-day availability",
                      description: "For urgent kidney health concerns"
                    }
                  ].map((contact, index) => (
                    <motion.div
                      key={contact.title}
                      initial={{ y: 20, opacity: 0 }}
                      whileInView={{ y: 0, opacity: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-start space-x-4 p-4 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="w-12 h-12 bg-[#006f6f]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                        <contact.icon className="w-6 h-6 text-[#006f6f]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-1">{contact.title}</h3>
                        <p className="text-[#006f6f] font-medium mb-1">{contact.primary}</p>
                        <p className="text-sm text-gray-600 mb-1">{contact.secondary}</p>
                        <p className="text-sm text-gray-500">{contact.description}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>

              </motion.div>

              {/* Contact Form */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
              >
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle>Send us a Message</CardTitle>
                    <p className="text-gray-600">
                      Fill out the form below and we'll get back to you as soon as possible.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <Label>Full Name</Label>
                          <Input
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Enter your name"
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label>Email Address</Label>
                          <Input
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="Enter your email"
                            className="mt-1"
                          />
                        </div>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <Label>Phone Number</Label>
                          <Input
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            placeholder="Enter your phone"
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label>Urgency Level</Label>
                          <Select value={formData.urgency} onValueChange={(value) => setFormData({ ...formData, urgency: value })}>
                            <SelectTrigger className="mt-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="normal">Normal Inquiry</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                              <SelectItem value="emergency">Emergency</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label>Subject</Label>
                        <Input
                          required
                          value={formData.subject}
                          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                          placeholder="What can we help you with?"
                          className="mt-1"
                        />
                      </div>

                      <div>
                        <Label>Message</Label>
                        <Textarea
                          required
                          value={formData.message}
                          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                          placeholder="Describe your inquiry or concern in detail..."
                          className="mt-1 min-h-32"
                        />
                      </div>

                      <Button 
                        type="submit" 
                        className="w-full bg-[#006f6f] hover:bg-[#005555]"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              className="w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"
                            />
                            Sending...
                          </>
                        ) : (
                          <>
                            <ArrowRight className="w-4 h-4 mr-2" />
                            Send Message
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-20 bg-[#006f6f]/5">
        <div className="container-medical">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="max-w-6xl mx-auto"
          >
            <motion.div variants={itemVariants} className="text-center mb-16">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Our Services</h2>
              <p className="text-gray-600 max-w-2xl mx-auto">
                Comprehensive nephrology care delivered through advanced telemedicine technology
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                {
                  icon: Video,
                  title: "Video Consultations",
                  description: "HD video calls with screen sharing, recording, and secure communication",
                  features: ["End-to-end encryption", "Multi-device support", "Session recording"]
                },
                {
                  icon: FileText,
                  title: "Digital Prescriptions",
                  description: "Electronic prescriptions with pharmacy integration and medication tracking",
                  features: ["Instant delivery", "Refill reminders", "Drug interaction alerts"]
                },
                {
                  icon: Upload,
                  title: "Lab Report Analysis",
                  description: "Secure upload and expert analysis of laboratory results and imaging",
                  features: ["AI-assisted review", "Trend analysis", "Report archiving"]
                },
                {
                  icon: Calendar,
                  title: "Appointment Scheduling",
                  description: "Flexible scheduling with automated reminders and calendar integration",
                  features: ["Google Calendar sync", "SMS reminders", "Easy rescheduling"]
                },
                {
                  icon: Clock,
                  title: "24/7 Support",
                  description: "Round-the-clock medical support for urgent consultations and queries",
                  features: ["Emergency hotline", "Nurse helpline", "Technical support"]
                },
                {
                  icon: Globe,
                  title: "Global Access",
                  description: "International consultations with region-specific pricing and timing",
                  features: ["Multi-timezone support", "Local currency", "Regional compliance"]
                }
              ].map((service, index) => (
                <motion.div
                  key={service.title}
                  variants={itemVariants}
                  whileHover={{ y: -5 }}
                  className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-all"
                >
                  <service.icon className="w-12 h-12 text-[#006f6f] mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">{service.title}</h3>
                  <p className="text-gray-600 mb-4">{service.description}</p>
                  <ul className="space-y-1">
                    {service.features.map((feature, featureIndex) => (
                      <li key={featureIndex} className="text-sm text-gray-500 flex items-center">
                        <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Compact Patient FAQ Section (Synced with FAQPage JSON-LD) */}
      <section id="faq" className="py-12 sm:py-16 bg-white border-t border-slate-100">
        <div className="container-medical">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 sm:mb-10">
              <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/25 text-xs font-semibold">
                Common Questions
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  q: 'Is my 1st consultation or Doctor Chat really free?',
                  a: 'Yes. New patients receive both their 1st 45-minute Live Video Consultation and their 1st Doctor Chat lab evaluation completely free, with local pricing shown upfront.',
                },
                {
                  q: 'Can I compare plans before signing in?',
                  a: 'Yes. Browse Video Consultation and Doctor Chat plans freely without any login popup. Sign-in is requested only when you confirm a slot or upload reports.',
                },
                {
                  q: 'How do I share creatinine or urine lab PDFs?',
                  a: 'Choose Doctor Chat, describe your symptoms, and attach your blood/urine PDFs or photos. Dr. Ilango reviews them in 12–24 hours with email alerts on every reply.',
                },
                {
                  q: 'Where do I join Google Meet & get prescriptions?',
                  a: 'Every confirmed booking sends an instant email with a one-click Join Google Meet button, and all upcoming visits, reports, and prescriptions stay inside My Profile.',
                },
              ].map((item) => (
                <div
                  key={item.q}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60"
                >
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-1.5">
                    {item.q}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <LoginModal 
        isOpen={isLoginOpen} 
        onClose={() => setIsLoginOpen(false)}
        onSignupOpen={() => {
          setIsLoginOpen(false);
          setIsSignupOpen(true);
        }}
      />
      <OTPSignupModal 
        isOpen={isSignupOpen} 
        onClose={() => setIsSignupOpen(false)}
      />
    </motion.div>
  );
}



// Protected Route Component
function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) {
  const { user, loading } = useAuth();
  
  console.log('ProtectedRoute check:', { user: !!user, loading, hasEmail: !!user?.email, role: user?.role });
  
  // Show loading while checking authentication
  if (loading) {
    console.log('ProtectedRoute: Still loading, showing spinner');
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#006f6f] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }
  
  // Check for valid session (user with email)
  if (!user || !user.email) {
    console.log('ProtectedRoute: No valid user session, redirecting to home with login modal');
    try {
      sessionStorage.setItem('redirect_after_login', window.location.pathname);
    } catch {}
    return <Navigate to="/?action=login" replace state={{ showLogin: true }} />;
  }
  
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}

// About Page Component
function AboutPage() {
  const navigate = useNavigate();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-white"
    >
      <Navigation 
        onLoginOpen={() => setIsLoginOpen(true)}
        onSignupOpen={() => setIsSignupOpen(true)}
      />
      
      {/* About Section */}
      <section className="py-12 sm:py-20 bg-gradient-to-br from-[#006f6f]/5 to-[#006f6f]/10">
        <div className="container-medical">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10 sm:mb-16">
              <Badge className="mb-4 sm:mb-6 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/20">
                Leading Nephrologist
              </Badge>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
                Meet Dr. Ilango S. Prakasam
              </h1>
              <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto">
                Senior Nephrologist with over 15 years of experience in kidney care, 
                specializing in advanced treatments and patient-centered healthcare.
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
              <motion.div
                initial={{ x: -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="flex justify-center"
              >
                <div className="w-72 sm:w-80 md:w-96 aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl border-2 border-white bg-white">
                  <img 
                    src={DoctorPhoto}
                    alt="Dr. Ilango S. Prakasam"
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ x: 50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
              >
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-semibold text-gray-900 mb-3">Education & Qualifications</h3>
                    <ul className="space-y-2 text-gray-600">
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        MBBS 1983
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        MD (Medicine) 1991
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        DM (Nephrology) 2010
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        Cert. Diabetology 2006
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-2xl font-semibold text-gray-900 mb-3">Specializations</h3>
                    <ul className="space-y-2 text-gray-600">
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        Chronic Kidney Disease Management
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        Hypertension & Diabetes Related Kidney Disease
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        Dialysis & Kidney Transplant Consultation
                      </li>
                      <li className="flex items-center">
                        <CheckCircle2 className="w-5 h-5 text-[#006f6f] mr-2" />
                        Glomerulonephritis & Electrolyte Disorders
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 pt-4">
                    <Button
                      size="lg"
                      className="bg-[#006f6f] hover:bg-[#005555]"
                      onClick={() => navigate('/booking')}
                    >
                      <Calendar className="w-5 h-5 mr-2" />
                      Book Consultation
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-[#006f6f] text-[#006f6f] hover:bg-[#006f6f] hover:text-white"
                      onClick={() => navigate('/contact')}
                    >
                      <MessageCircle className="w-5 h-5 mr-2" />
                      Contact Doctor
                    </Button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Experience Stats */}
      <section className="py-16 bg-white">
        <div className="container-medical">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            {[
              { value: "15+", label: "Years Experience" },
              { value: "5000+", label: "Patients Treated" },
              { value: "98%", label: "Success Rate" },
              { value: "24/7", label: "Availability" }
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.6 + index * 0.1 }}
                className="p-6"
              >
                <div className="text-4xl font-bold text-[#006f6f] mb-2">{stat.value}</div>
                <p className="text-gray-600 font-medium">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Compact Patient FAQ Section (Synced with FAQPage JSON-LD) */}
      <section id="faq" className="py-12 sm:py-16 bg-white border-t border-slate-100">
        <div className="container-medical">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 sm:mb-10">
              <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/25 text-xs font-semibold">
                Common Questions
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  q: 'Is my 1st consultation or Doctor Chat really free?',
                  a: 'Yes. New patients receive both their 1st 45-minute Live Video Consultation and their 1st Doctor Chat lab evaluation completely free, with local pricing shown upfront.',
                },
                {
                  q: 'Can I compare plans before signing in?',
                  a: 'Yes. Browse Video Consultation and Doctor Chat plans freely without any login popup. Sign-in is requested only when you confirm a slot or upload reports.',
                },
                {
                  q: 'How do I share creatinine or urine lab PDFs?',
                  a: 'Choose Doctor Chat, describe your symptoms, and attach your blood/urine PDFs or photos. Dr. Ilango reviews them in 12–24 hours with email alerts on every reply.',
                },
                {
                  q: 'Where do I join Google Meet & get prescriptions?',
                  a: 'Every confirmed booking sends an instant email with a one-click Join Google Meet button, and all upcoming visits, reports, and prescriptions stay inside My Profile.',
                },
              ].map((item) => (
                <div
                  key={item.q}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60"
                >
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-1.5">
                    {item.q}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
      
      <LoginModal 
        isOpen={isLoginOpen} 
        onClose={() => setIsLoginOpen(false)}
        onSignupOpen={() => {
          setIsLoginOpen(false);
          setIsSignupOpen(true);
        }}
      />
      <OTPSignupModal 
        isOpen={isSignupOpen} 
        onClose={() => setIsSignupOpen(false)}
      />
    </motion.div>
  );
}

// Page Wrapper Component with SEO
function PageWrapper({ children, seoProps }: {
  children: React.ReactNode;
  seoProps?: {
    title?: string;
    description?: string;
    keywords?: string;
    canonical?: string;
    ogImage?: string;
  };
}) {
  return (
    <>
      {seoProps && <SEOHead {...seoProps} />}
      {children}
    </>
  );
}

// Main App Component
export default function App() {
  // Conditional chatbot component - must be inside Router context
  function ConditionalChatbot() {
    const location = useLocation();

    // Don't show chatbot on admin pages or the AI doctor page
    if (location.pathname.includes('/admin') || location.pathname === '/ai-doctor') {
      return null;
    }

    return (
      <Suspense fallback={null}>
        <SimpleChatbot />
      </Suspense>
    );
  }

  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={
              <PageWrapper seoProps={seoConfigs.home}>
                <HomePage />
              </PageWrapper>
            } />
            <Route path="/about" element={
              <PageWrapper seoProps={seoConfigs.about}>
                <AboutPage />
              </PageWrapper>
            } />
            <Route path="/contact" element={
              <PageWrapper seoProps={seoConfigs.contact}>
                <ContactPage />
              </PageWrapper>
            } />
            <Route path="/ai-doctor" element={
              <ProtectedRoute allowedRoles={["patient", "doctor", "admin"]}>
                <PageWrapper seoProps={seoConfigs.aiDoctor}>
                  <AIDoctorPage />
                </PageWrapper>
              </ProtectedRoute>
            } />
            <Route path="/terms" element={
              <PageWrapper seoProps={{
                title: "Terms of Service | NephroConsult - Online Nephrology Consultation",
                description: "Read the terms of service for NephroConsult online nephrology consultation platform. Understand our policies for medical consultations, payments, privacy, and user responsibilities when using our kidney specialist services.",
                keywords: "nephroconsult terms of service, medical consultation terms, online doctor terms, nephrology consultation policies, medical platform terms, healthcare service agreement"
              }}>
                <TermsPage />
              </PageWrapper>
            } />
            <Route path="/cookies" element={
              <PageWrapper seoProps={{
                title: "Cookie Policy | NephroConsult - Online Nephrology Consultation",
                description: "Read NephroConsult's cookie policy to understand how we use cookies on our online nephrology consultation platform. Learn about essential cookies, analytics cookies, and your privacy preferences for our kidney specialist services.",
                keywords: "nephroconsult cookie policy, medical website cookies, online consultation cookies, healthcare platform privacy, cookie consent medical site, nephrology website cookies"
              }}>
                <CookiesPolicyPage />
              </PageWrapper>
            } />
            {/* Debug Route - remove in production */}
            <Route path="/debug" element={<DebugPage />} />
            
            {/* Booking Route — Publicly accessible so patients can inspect plans before logging in */}
            <Route
              path="/booking"
              element={
                <PageWrapper seoProps={seoConfigs.booking}>
                  <BookingPage />
                </PageWrapper>
              }
            />
            
            {/* Payment Routes */}
            <Route path="/payment/success" element={<PaymentSuccess />} />
            
            {/* Profile Routes */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={["patient", "doctor", "admin"]}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Doctor Chat Consultation Routes */}
            <Route
              path="/doctor-chat"
              element={<DoctorChatPage />}
            />
            <Route
              path="/doctor-chat/:ticketId"
              element={<DoctorChatPage />}
            />
            
            {/* Admin Panel Route - Protected for specific emails only */}
            <Route
              path="/admin"
              element={
                <ProtectedAdminRoute>
                  <AdminDashboard />
                </ProtectedAdminRoute>
              }
            />
            
            {/* Keyword-targeted Clinical & Condition Guides (Auto-indexed in sitemap) */}
            {SEO_TOPICS.map((topic) => (
              <Route
                key={topic.path}
                path={topic.path}
                element={<SpecialtyGuidePage topicPath={topic.path} />}
              />
            ))}

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <ConditionalChatbot />
        <Toaster position="top-right" />
      </Router>
    </AuthProvider>
  );
}
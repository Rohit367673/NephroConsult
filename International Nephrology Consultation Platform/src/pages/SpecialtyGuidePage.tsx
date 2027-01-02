import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  Shield,
  Stethoscope,
  Video,
  Award,
  AlertCircle,
} from 'lucide-react';
import { Navigation } from '../components/Navigation';
import Footer from '../components/Footer';
import SEOHead from '../components/SEOHead';
import { LoginModal } from '../components/LoginModal';
import { OTPSignupModal } from '../components/OTPSignupModal';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { SEO_TOPICS, SEO_TOPIC_BY_PATH } from '../data/seoTopics';

interface SpecialtyGuidePageProps {
  topicPath: string;
}

export default function SpecialtyGuidePage({ topicPath }: SpecialtyGuidePageProps) {
  const navigate = useNavigate();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);

  const topic = SEO_TOPIC_BY_PATH[topicPath] || SEO_TOPICS[0];
  const relatedTopics = topic.relatedPaths
    .map((p) => SEO_TOPIC_BY_PATH[p])
    .filter(Boolean);

  const schema = {
    '@context': 'https://schema.org',
    '@type': topic.category === 'condition' ? 'MedicalCondition' : 'MedicalWebPage',
    name: topic.title,
    description: topic.metaDescription,
    url: `https://nephroconsultation.com${topic.path}`,
    ...(topic.icdCode
      ? {
          code: {
            '@type': 'MedicalCode',
            code: topic.icdCode,
            codingSystem: 'ICD-10',
          },
        }
      : {}),
    about: {
      '@type': 'MedicalSpecialty',
      name: 'Nephrology',
    },
    author: {
      '@type': 'Physician',
      name: 'Dr. Ilango S. Prakasam',
      medicalSpecialty: 'Nephrology',
      hasCredential: ['MBBS', 'MD (Medicine)', 'DM (Nephrology)'],
    },
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <SEOHead
        title={topic.metaTitle}
        description={topic.metaDescription}
        keywords={topic.keywords}
        canonical={`https://nephroconsultation.com${topic.path}`}
        schema={schema}
      />

      <Navigation
        onLoginOpen={() => setIsLoginOpen(true)}
        onSignupOpen={() => setIsSignupOpen(true)}
      />

      {/* Clinical Header */}
      <section className="py-12 sm:py-16 bg-gradient-to-b from-[#f4fbfa] via-white to-white border-b border-slate-100">
        <div className="container-medical">
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <Badge className="bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/25 text-xs font-semibold px-3 py-1">
                {topic.badge}
              </Badge>
              {topic.icdCode && (
                <span className="text-xs font-mono font-semibold text-slate-500 px-2.5 py-1 rounded-md bg-slate-100">
                  ICD-10: {topic.icdCode}
                </span>
              )}
              <span className="text-xs font-semibold text-emerald-700 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
                1st Video Visit &amp; 1st Chat FREE
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight mb-4">
              {topic.title}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-7">
              {topic.summary}
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                size="lg"
                onClick={() => navigate(`/booking?plan=${topic.recommendedPlan}`)}
                className="h-12 px-7 bg-[#006f6f] hover:bg-[#005555] text-white font-semibold rounded-xl shadow-md"
              >
                {topic.recommendedPlan === 'doctor_chat' ? (
                  <FileText className="w-4 h-4 mr-2" />
                ) : (
                  <Video className="w-4 h-4 mr-2" />
                )}
                <span>
                  {topic.recommendedPlan === 'doctor_chat'
                    ? 'Upload Reports & Chat (1st Free)'
                    : 'Book Video Consultation (1st Free)'}
                </span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => navigate('/booking')}
                className="h-12 px-6 border-slate-300 text-slate-800 font-semibold rounded-xl"
              >
                <Calendar className="w-4 h-4 mr-2 text-[#006f6f]" />
                Compare All Plans
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Details Grid */}
      <section className="py-12 sm:py-16 bg-white flex-1">
        <div className="container-medical">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">
                {topic.category === 'guide' ? 'Key Highlights' : 'Symptoms & Signs'}
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {topic.symptomsOrIndications.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#006f6f] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#006f6f] flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">
                Reports Reviewed Online
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {topic.labsReviewed.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#006f6f] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-teal-50/40">
              <div className="w-10 h-10 rounded-xl bg-[#006f6f] text-white flex items-center justify-center mb-4">
                <Stethoscope className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">
                How Dr. Ilango Helps
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {topic.howDoctorHelps.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Specialist Trust Strip */}
          <div className="max-w-5xl mx-auto mt-10 p-6 sm:p-8 rounded-2xl border border-slate-200 bg-slate-900 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 mb-2">
                <Award className="w-4 h-4" />
                Senior Consultant Nephrologist • MBBS, MD, DM Nephrology
              </div>
              <h3 className="text-xl font-bold mb-1">Dr. Ilango S. Prakasam</h3>
              <p className="text-sm text-slate-300 max-w-2xl">
                Compare Video Consultation and Doctor Chat plans freely without any login prompt. Your medical reports and digital prescriptions stay organized inside My Profile.
              </p>
            </div>
            <Button
              size="lg"
              onClick={() => navigate('/booking')}
              className="bg-[#006f6f] hover:bg-[#0d9488] text-white font-semibold shrink-0 rounded-xl"
            >
              Start Free Consultation
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>

          {/* Internal Linking Cluster */}
          {relatedTopics.length > 0 && (
            <div className="max-w-5xl mx-auto mt-10 pt-8 border-t border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Related Kidney Care Topics
                </h3>
                <Link
                  to="/"
                  className="text-xs font-semibold text-[#006f6f] hover:underline"
                >
                  Back to Home
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relatedTopics.map((rel) => (
                  <Link
                    key={rel.path}
                    to={rel.path}
                    className="p-4 rounded-xl border border-slate-200 hover:border-[#006f6f] hover:bg-teal-50/30 transition-all block"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#006f6f]">
                      {rel.badge}
                    </span>
                    <div className="text-sm font-bold text-slate-900 mt-1">
                      {rel.title}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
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
    </div>
  );
}

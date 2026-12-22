import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Calendar,
  Video,
  FileText,
  ClipboardCheck,
  ArrowRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';

interface Chapter {
  id: string;
  stepNumber: string;
  title: string;
  subtitle: string;
  timestamp: number;
  timeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  highlights: string[];
}

const GUIDE_CHAPTERS: Chapter[] = [
  {
    id: 'browse-plans',
    stepNumber: '01',
    title: 'Browse Plans & Pick Consultation',
    subtitle: 'Compare Video Call vs Doctor Chat & transparent pricing before logging in.',
    timestamp: 0,
    timeLabel: '0:00',
    icon: Calendar,
    highlights: [
      'No login required just to view plans',
      '1st Video Visit or 1st Doctor Chat FREE',
    ],
  },
  {
    id: 'video-meet',
    stepNumber: '02',
    title: 'Book Video Slot & Join Google Meet',
    subtitle: 'Pick your date & timezone slot, then tap Join Meet from email or Profile.',
    timestamp: 19.23,
    timeLabel: '0:19',
    icon: Video,
    highlights: [
      'Timezone-aware calendar scheduling',
      'Instant email with direct Google Meet button',
    ],
  },
  {
    id: 'upload-chat',
    stepNumber: '03',
    title: 'Upload Lab Reports & Doctor Chat',
    subtitle: 'Share blood/urine PDFs, receive Dr. Ilango review & message back anytime.',
    timestamp: 38.82,
    timeLabel: '0:39',
    icon: FileText,
    highlights: [
      'Personal review by Dr. Ilango within 12–24 hrs',
      'Instant email alerts on every chat reply',
    ],
  },
  {
    id: 'prescriptions',
    stepNumber: '04',
    title: 'View Digital Prescriptions & History',
    subtitle: 'Find medicines, doctor notes, and past reports saved inside My Profile.',
    timestamp: 57.95,
    timeLabel: '0:58',
    icon: ClipboardCheck,
    highlights: [
      'Medicines, dosages & next review dates saved',
      'Revisit uploaded PDFs anytime from Profile',
    ],
  },
];

export function ConsultationGuideSection() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const [activeChapterId, setActiveChapterId] = useState<string>(GUIDE_CHAPTERS[0].id);

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (pendingSeekRef.current !== null && Math.abs(vid.currentTime - pendingSeekRef.current) > 1.5) {
      return;
    }
    pendingSeekRef.current = null;
    const t = vid.currentTime;
    let current = GUIDE_CHAPTERS[0].id;
    for (const ch of GUIDE_CHAPTERS) {
      if (t >= ch.timestamp - 0.15) {
        current = ch.id;
      }
    }
    if (current !== activeChapterId) {
      setActiveChapterId(current);
    }
  };

  const jumpToChapter = (chapter: Chapter) => {
    setActiveChapterId(chapter.id);
    const vid = videoRef.current;
    if (!vid) return;
    pendingSeekRef.current = chapter.timestamp;
    const applySeekAndPlay = () => {
      try {
        vid.currentTime = chapter.timestamp;
      } catch {}
      vid.play().catch(() => {});
    };
    if (vid.readyState >= 1) {
      applySeekAndPlay();
    } else {
      vid.addEventListener('loadedmetadata', applySeekAndPlay, { once: true });
      vid.load();
    }
  };

  return (
    <section
      id="how-it-works-video"
      className="scroll-mt-20 py-14 sm:py-20 bg-gradient-to-b from-slate-50 via-white to-slate-50 border-y border-slate-200/70"
    >
      <div className="container-medical">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <Badge className="mb-3 px-3.5 py-1 bg-[#006f6f]/10 text-[#006f6f] border-[#006f6f]/25 text-xs font-semibold">
              <Play className="w-3.5 h-3.5 mr-1.5 inline fill-current" />
              1-Minute Patient Walkthrough
            </Badge>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight mb-3">
              See Every Consultation Step in{' '}
              <span className="text-[#006f6f]">60 Seconds</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Watch how to compare plans without logging in, schedule a video call, join Google Meet,
              upload reports for Doctor Chat, and download your digital prescriptions.
            </p>
          </div>

          {/* Player + Interactive Chapters Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Video Player Column */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shadow-xl">
                {/* Browser / Window Top Chrome */}
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  </div>
                  <span className="text-xs font-medium text-slate-300 truncate px-2">
                    NephroConsult Complete Patient Guide (Voice + Captions)
                  </span>
                  <span className="text-[11px] font-semibold text-teal-300 flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" />
                    1:18
                  </span>
                </div>

                {/* Native Responsive Video */}
                <div className="relative aspect-video bg-slate-950">
                  <video
                    ref={videoRef}
                    src="/videos/nephroconsult-guide.mp4"
                    poster="/videos/guide-poster.jpg"
                    controls
                    playsInline
                    preload="metadata"
                    onTimeUpdate={handleTimeUpdate}
                    className="w-full h-full object-contain"
                  >
                    Your browser does not support video playback.
                  </video>
                </div>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-teal-50/70 border border-teal-200/80 rounded-xl px-4 py-3">
                <p className="text-xs sm:text-sm text-teal-950 font-medium text-center sm:text-left">
                  Ready to try it? View both plans first — we only ask you to sign in when you continue.
                </p>
                <Button
                  size="sm"
                  onClick={() => navigate('/booking')}
                  className="bg-[#006f6f] hover:bg-[#005555] text-white font-semibold shrink-0 h-9 px-4"
                >
                  See Plans &amp; Book
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            </div>

            {/* Interactive Chapter Cards Column */}
            <div className="lg:col-span-5 space-y-3">
              {GUIDE_CHAPTERS.map((chapter) => {
                const Icon = chapter.icon;
                const isActive = activeChapterId === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => jumpToChapter(chapter)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#006f6f] bg-teal-50/60 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-[#006f6f]/50 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#006f6f] text-white'
                            : 'bg-[#006f6f]/10 text-[#006f6f]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#006f6f]">
                            Step {chapter.stepNumber}
                          </span>
                          <span
                            className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-[#006f6f] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            ▶ {chapter.timeLabel}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                          {chapter.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {chapter.subtitle}
                        </p>
                        {isActive && (
                          <div className="mt-2.5 pt-2 border-t border-teal-200/70 space-y-1">
                            {chapter.highlights.map((item) => (
                              <div key={item} className="flex items-center gap-1.5 text-xs text-teal-900 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#006f6f] shrink-0" />
                                <span>{item}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ConsultationGuideSection;

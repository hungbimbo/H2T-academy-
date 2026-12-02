import React, { useEffect, useState } from 'react';
import { Lock, Shield, TrendingUp } from 'lucide-react';
import { Course } from '../types';
import { H2TLogo } from './H2TLogo';

interface CourseArtworkProps {
  course: Course;
  className?: string;
}

export const CourseArtwork: React.FC<CourseArtworkProps> = ({ course, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [course.imageUrl]);

  if (course.imageUrl && !imgFailed) {
    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <img
          src={course.imageUrl}
          alt={`${course.title} — H2T`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 left-3 pointer-events-none shadow-xs rounded-md">
          <H2TLogo size="xs" />
        </div>
      </div>
    );
  }

  const isFinance = course.coverVariant === 'finance' || course.category === 'Tối ưu & Scale Ngân sách';

  return (
    <div
      className={`w-full h-full flex flex-col justify-between p-5 select-none ${
        isFinance ? 'bg-slate-900 text-slate-100' : 'bg-slate-800 text-slate-100'
      } ${className}`}
    >
      <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
        <span className="inline-flex items-center gap-2">
          <H2TLogo size="xs" />
          <span>{course.id}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Lock className="w-3 h-3" aria-hidden="true" />
          Bảo mật AES-256
        </span>
      </div>

      {/* Bespoke geometric SVG diagram */}
      <div className="my-auto py-3">
        {isFinance ? (
          <svg viewBox="0 0 240 90" className="w-full h-24 text-blue-400" fill="none" aria-hidden="true">
            <line x1="12" y1="78" x2="228" y2="78" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
            <rect x="24" y="48" width="22" height="30" rx="2" fill="currentColor" fillOpacity="0.25" />
            <rect x="62" y="38" width="22" height="40" rx="2" fill="currentColor" fillOpacity="0.4" />
            <rect x="100" y="28" width="22" height="50" rx="2" fill="currentColor" fillOpacity="0.55" />
            <rect x="138" y="20" width="22" height="58" rx="2" fill="currentColor" fillOpacity="0.75" />
            <rect x="176" y="10" width="22" height="68" rx="2" fill="currentColor" />
            <path d="M24 44 L73 34 L111 24 L149 16 L187 6" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 240 90" className="w-full h-24 text-blue-400" fill="none" aria-hidden="true">
            <rect x="18" y="18" width="56" height="54" rx="4" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
            <rect x="92" y="12" width="56" height="66" rx="4" stroke="#93C5FD" strokeWidth="1.5" />
            <rect x="166" y="18" width="56" height="54" rx="4" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
            <path d="M74 45 H92 M148 45 H166" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="120" cy="45" r="10" stroke="#93C5FD" strokeWidth="1.5" />
          </svg>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-300 border-t border-slate-700/80 pt-3">
        <span className="truncate max-w-[160px]">{course.category}</span>
        {isFinance ? (
          <TrendingUp className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        ) : (
          <Shield className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        )}
      </div>
    </div>
  );
};

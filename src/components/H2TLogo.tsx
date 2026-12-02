import React, { useState } from 'react';

export const H2T_LOGO_URL = './assets/aistudio/image_13ad8b5b.png';

interface H2TLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<H2TLogoProps['size']>, string> = {
  xs: 'h-6 w-12',
  sm: 'h-7 w-14',
  md: 'h-9 w-[72px]',
  lg: 'h-12 w-24',
};

export const H2TLogo: React.FC<H2TLogoProps> = ({
  size = 'sm',
  showText = false,
  subtitle,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <span
        className={`relative inline-flex items-center justify-center rounded-md bg-white border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 ${SIZE_CLASSES[size]}`}
      >
        {!imgError ? (
          <img
            src={H2T_LOGO_URL}
            alt="Logo thương hiệu H2T"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover scale-[1.35] select-none pointer-events-none"
          />
        ) : (
          <svg
            viewBox="0 0 120 48"
            className="w-full h-full p-1"
            aria-label="H2T"
          >
            <text
              x="6"
              y="36"
              fill="#0F2D52"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="34"
            >
              H2T
            </text>
            <path
              d="M48 38 L60 26 L66 32 L78 18"
              stroke="#E05219"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>

      {(showText || subtitle) && (
        <span className="inline-flex flex-col leading-tight text-left">
          {showText && (
            <span className="font-display font-extrabold tracking-tight text-slate-900 dark:text-white text-sm">
              H2T
            </span>
          )}
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};

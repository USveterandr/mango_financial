import React, { useId } from "react";

interface MangoLogoProps {
  size?: number;
  className?: string;
  title?: string;
}

export function MangoLogo({ size = 24, className, title }: MangoLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="36 24 416 468"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        {/* Mango body gradient: vibrant mango yellow-gold to warm orange-coral */}
        <linearGradient id={`mango-grad-${uid}`} x1="20%" y1="20%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>

        {/* Stem gradient: natural warm wood tone */}
        <linearGradient id={`stem-grad-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#5C3A21" />
          <stop offset="100%" stopColor="#854D0E" />
        </linearGradient>

        {/* Leaf gradient: fresh emerald leaf green */}
        <linearGradient id={`leaf-grad-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#15803D" />
          <stop offset="60%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#4ADE80" />
        </linearGradient>
      </defs>

      {/* Mango Leaf */}
      <path
        d="M 224 98 C 258 46, 344 26, 424 52 C 384 114, 304 134, 224 98 Z"
        fill={`url(#leaf-grad-${uid})`}
      />

      {/* Mango Stem */}
      <path
        d="M 192 154 C 192 114, 208 82, 232 66"
        fill="none"
        stroke={`url(#stem-grad-${uid})`}
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Mango Body with rich warm mango color */}
      <path
        d="M 188 148 C 118 148, 66 196, 66 266 C 66 348, 146 416, 224 456 C 282 486, 356 488, 396 446 C 436 404, 424 326, 384 262 C 344 198, 268 148, 188 148 Z"
        fill={`url(#mango-grad-${uid})`}
      />

      {/* Apple-style specular gloss highlight */}
      <ellipse
        cx="166"
        cy="232"
        rx="48"
        ry="24"
        transform="rotate(-28 166 232)"
        fill="white"
        fillOpacity="0.22"
      />
    </svg>
  );
}

export default MangoLogo;

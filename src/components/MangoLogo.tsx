import React, { useId } from "react";

// Mango logo: matches public/icon.svg with unique per-instance gradient/clip ids.
const ART = `<defs>
  <linearGradient id="mango-base-ID" x1="18%" y1="30%" x2="82%" y2="85%">
    <stop offset="0%" stop-color="#C8C432"/>
    <stop offset="38%" stop-color="#F7AE1E"/>
    <stop offset="100%" stop-color="#E86A17"/>
  </linearGradient>
  <radialGradient id="mango-blush-ID" cx="72%" cy="42%" r="55%" fx="75%" fy="38%">
    <stop offset="0%" stop-color="#DC3E26" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#E9572A" stop-opacity="0.6"/>
    <stop offset="100%" stop-color="#F7AE1E" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="mango-green-ID" cx="22%" cy="32%" r="42%">
    <stop offset="0%" stop-color="#8FA832" stop-opacity="0.95"/>
    <stop offset="60%" stop-color="#B5B832" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="#F7AE1E" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="mango-highlight-ID" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.72"/>
    <stop offset="45%" stop-color="#FFFBEB" stop-opacity="0.28"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="leaf-grad-ID" x1="0%" y1="50%" x2="100%" y2="50%">
    <stop offset="0%" stop-color="#3B7A34"/>
    <stop offset="55%" stop-color="#4D9141"/>
    <stop offset="100%" stop-color="#65A852"/>
  </linearGradient>
  <linearGradient id="stem-grad-ID" x1="0%" y1="100%" x2="100%" y2="0%">
    <stop offset="0%" stop-color="#4A2810"/>
    <stop offset="100%" stop-color="#7A4924"/>
  </linearGradient>
  <clipPath id="mango-clip-ID">
    <path d="M 188 148 C 118 148, 66 196, 66 266 C 66 348, 146 416, 224 456 C 282 486, 356 488, 396 446 C 436 404, 424 326, 384 262 C 344 198, 268 148, 188 148 Z"/>
  </clipPath>
</defs>
<path d="M 224 98 C 258 46, 344 26, 424 52 C 384 114, 304 134, 224 98 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="24" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M 192 152 C 192 114, 208 82, 232 66" fill="none" stroke="#FFFFFF" stroke-width="32" stroke-linecap="round"/>
<path d="M 188 148 C 118 148, 66 196, 66 266 C 66 348, 146 416, 224 456 C 282 486, 356 488, 396 446 C 436 404, 424 326, 384 262 C 344 198, 268 148, 188 148 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="26" stroke-linejoin="round"/>
<g clip-path="url(#mango-clip-ID)">
  <rect x="40" y="130" width="410" height="370" fill="url(#mango-base-ID)"/>
  <rect x="40" y="130" width="410" height="370" fill="url(#mango-blush-ID)"/>
  <rect x="40" y="130" width="410" height="370" fill="url(#mango-green-ID)"/>
  <ellipse cx="164" cy="238" rx="64" ry="42" transform="rotate(-32 164 238)" fill="url(#mango-highlight-ID)"/>
  <circle cx="246" cy="316" r="3.5" fill="#FFF7ED" opacity="0.55"/>
  <circle cx="294" cy="346" r="4" fill="#FFF7ED" opacity="0.5"/>
  <circle cx="348" cy="336" r="3.5" fill="#FFF7ED" opacity="0.5"/>
  <circle cx="216" cy="378" r="3.5" fill="#FFF7ED" opacity="0.45"/>
  <circle cx="278" cy="402" r="4" fill="#FFF7ED" opacity="0.5"/>
  <circle cx="336" cy="410" r="3.5" fill="#FFF7ED" opacity="0.45"/>
</g>
<path d="M 192 154 C 192 114, 208 82, 232 66" fill="none" stroke="url(#stem-grad-ID)" stroke-width="18" stroke-linecap="round"/>
<path d="M 224 98 C 258 46, 344 26, 424 52 C 384 114, 304 134, 224 98 Z" fill="url(#leaf-grad-ID)"/>
<path d="M 234 94 Q 318 76, 408 56" fill="none" stroke="#B7E4A6" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
<path d="M 276 85 Q 294 68, 314 60" fill="none" stroke="#B7E4A6" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
<path d="M 316 76 Q 336 60, 356 54" fill="none" stroke="#B7E4A6" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
<path d="M 284 84 Q 308 94, 332 95" fill="none" stroke="#B7E4A6" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
<path d="M 326 74 Q 348 83, 370 82" fill="none" stroke="#B7E4A6" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>`;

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
      dangerouslySetInnerHTML={{ __html: ART.replace(/-ID\b/g, "-" + uid) }}
    />
  );
}

export default MangoLogo;

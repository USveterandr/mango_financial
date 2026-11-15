import React from "react";

interface MangoLogoProps {
  size?: number;
  className?: string;
  title?: string;
}

export function MangoLogo({ size = 24, className = "text-current", title }: MangoLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="36 24 416 468"
      fill="currentColor"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* Mango Leaf */}
      <path
        d="M 224 98 C 258 46, 344 26, 424 52 C 384 114, 304 134, 224 98 Z"
        fill="currentColor"
      />
      {/* Mango Stem */}
      <path
        d="M 192 154 C 192 114, 208 82, 232 66"
        fill="none"
        stroke="currentColor"
        strokeWidth="16"
        strokeLinecap="round"
      />
      {/* Mango Body silhouette */}
      <path
        d="M 188 148 C 118 148, 66 196, 66 266 C 66 348, 146 416, 224 456 C 282 486, 356 488, 396 446 C 436 404, 424 326, 384 262 C 344 198, 268 148, 188 148 Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default MangoLogo;

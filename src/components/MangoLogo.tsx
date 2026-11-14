import React, { useId } from "react";

// Mango logo: a ripe mango drawn on a 24 unit grid. The art is fixed (no user
// content), so it is set as markup; ids get a per-instance suffix so several
// logos on one page keep their own gradients.
const ART = "<defs> <linearGradient id=\"base-ID\" x1=\"6\" y1=\"7\" x2=\"18\" y2=\"20\" gradientUnits=\"userSpaceOnUse\"> <stop offset=\"0\" stop-color=\"#FFD54A\"/><stop offset=\".55\" stop-color=\"#FFA726\"/><stop offset=\"1\" stop-color=\"#F57C00\"/> </linearGradient> <radialGradient id=\"blush-ID\" cx=\"16.8\" cy=\"9.6\" r=\"7.2\" gradientUnits=\"userSpaceOnUse\"> <stop offset=\"0\" stop-color=\"#E53935\" stop-opacity=\".95\"/><stop offset=\".55\" stop-color=\"#EF5350\" stop-opacity=\".55\"/><stop offset=\"1\" stop-color=\"#EF5350\" stop-opacity=\"0\"/> </radialGradient> <radialGradient id=\"green-ID\" cx=\"7\" cy=\"8.2\" r=\"5\" gradientUnits=\"userSpaceOnUse\"> <stop offset=\"0\" stop-color=\"#9CCC65\" stop-opacity=\".9\"/><stop offset=\"1\" stop-color=\"#9CCC65\" stop-opacity=\"0\"/> </radialGradient> <radialGradient id=\"shade-ID\" cx=\"13\" cy=\"12.5\" r=\"10\" gradientUnits=\"userSpaceOnUse\"> <stop offset=\".6\" stop-color=\"#7A2E00\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#7A2E00\" stop-opacity=\".45\"/> </radialGradient> <radialGradient id=\"shine-ID\" cx=\"9.4\" cy=\"9.6\" r=\"3.2\" gradientUnits=\"userSpaceOnUse\" gradientTransform=\"rotate(-35 9.4 9.6) scale(1 .55) translate(0 7.8)\"> <stop offset=\"0\" stop-color=\"#FFFFFF\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"#FFFFFF\" stop-opacity=\"0\"/> </radialGradient> <linearGradient id=\"leaf-ID\" x1=\"11\" y1=\"5\" x2=\"20\" y2=\"1.5\" gradientUnits=\"userSpaceOnUse\"> <stop offset=\"0\" stop-color=\"#2E7D32\"/><stop offset=\"1\" stop-color=\"#66BB6A\"/> </linearGradient> <filter id=\"soft-ID\" x=\"-50%\" y=\"-50%\" width=\"200%\" height=\"200%\"><feGaussianBlur stdDeviation=\".45\"/></filter> <clipPath id=\"clip-ID\"><path d=\"M9.4 6.1C14 5.3 19.3 8.9 19.9 14.6C20.2 18.4 18 21.1 15 20.9C12.4 20.7 11.1 18.9 9.6 17.2C8.1 15.6 5.9 14.6 4.7 12.2C3.4 9.2 5.6 6.6 9.4 6.1Z\"/></clipPath> </defs> <path d=\"M9.4 6.1C14 5.3 19.3 8.9 19.9 14.6C20.2 18.4 18 21.1 15 20.9C12.4 20.7 11.1 18.9 9.6 17.2C8.1 15.6 5.9 14.6 4.7 12.2C3.4 9.2 5.6 6.6 9.4 6.1Z\" fill=\"url(#base-ID)\"/> <g clip-path=\"url(#clip-ID)\"> <rect width=\"24\" height=\"24\" fill=\"url(#green-ID)\"/> <rect width=\"24\" height=\"24\" fill=\"url(#blush-ID)\"/> <rect width=\"24\" height=\"24\" fill=\"url(#shade-ID)\"/> <ellipse cx=\"9.2\" cy=\"9.8\" rx=\"2.4\" ry=\"1\" transform=\"rotate(-38 9.2 9.8)\" fill=\"#FFFFFF\" opacity=\".6\" filter=\"url(#soft-ID)\"/> <g fill=\"#FFF3C4\" opacity=\".55\"> <circle cx=\"14.6\" cy=\"15.2\" r=\".16\"/><circle cx=\"16.4\" cy=\"17.4\" r=\".14\"/><circle cx=\"12.6\" cy=\"13.1\" r=\".13\"/> <circle cx=\"17.6\" cy=\"14.4\" r=\".15\"/><circle cx=\"13.8\" cy=\"18.2\" r=\".13\"/><circle cx=\"11.2\" cy=\"15.9\" r=\".12\"/> </g> </g> <path d=\"M9.4 6.1C14 5.3 19.3 8.9 19.9 14.6C20.2 18.4 18 21.1 15 20.9C12.4 20.7 11.1 18.9 9.6 17.2C8.1 15.6 5.9 14.6 4.7 12.2C3.4 9.2 5.6 6.6 9.4 6.1Z\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"0.55\" stroke-linejoin=\"round\"/> <path d=\"M9.6 6.2C9.7 5.2 10.1 4.4 10.8 3.8\" fill=\"none\" stroke=\"#6D4C2F\" stroke-width=\".7\" stroke-linecap=\"round\"/> <path d=\"M10.8 3.8C12.9 1.8 16.9 1.3 20 2.7C18.2 5.1 14.1 5.8 10.8 3.8Z\" fill=\"url(#leaf-ID)\" stroke=\"#FFFFFF\" stroke-width=\"0.44000000000000006\" stroke-linejoin=\"round\"/> <path d=\"M11.4 3.8C14 3.5 16.6 3.1 19.2 2.8\" fill=\"none\" stroke=\"#C8E6C9\" stroke-width=\".28\" stroke-linecap=\"round\" opacity=\".9\"/> <path d=\"M13.4 3.6L14.3 2.6M15.6 3.3L16.6 2.3M14.6 3.4L15 4.3M16.8 3.1L17.3 3.9\" fill=\"none\" stroke=\"#C8E6C9\" stroke-width=\".18\" stroke-linecap=\"round\" opacity=\".7\"/>";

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
      viewBox="0 0 24 24"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      dangerouslySetInnerHTML={{ __html: ART.replace(/-ID\b/g, "-" + uid) }}
    />
  );
}

export default MangoLogo;

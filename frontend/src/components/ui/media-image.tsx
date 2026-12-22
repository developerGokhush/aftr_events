/* eslint-disable @next/next/no-img-element -- Bundled images use prebuilt variants. CMS images load directly in the browser. */
import type { ComponentPropsWithRef } from "react";

export const cardSizes = "(max-width: 525px) 94vw, (max-width: 790px) 47vw, (max-width: 1328px) 31vw, 402px";
export const photoSizes = "(max-width: 790px) 94vw, (max-width: 1328px) 46vw, 610px";

const widths = [160, 400, 780, 1200];
const bundled = {
  "/aftr/city-nights.jpg": "city-nights",
  "/aftr/coffee.jpg": "coffee",
  "/aftr/creative.jpg": "creative",
};
const fillStyle = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;

export type MediaImageProps = Omit<ComponentPropsWithRef<"img">, "src" | "alt"> & {
  src: string; alt: string; fill?: boolean;
};

export function MediaImage({ src, alt, fill, sizes, loading = "lazy", style, ...props }: MediaImageProps) {
  const asset = Object.hasOwn(bundled, src) ? bundled[src as keyof typeof bundled] : undefined;
  const variant = (width: number) => `/aftr/optimized/${asset}-${width}.webp`;
  const srcSet = asset ? widths.map(width => `${variant(width)} ${width}w`).join(", ") : undefined;

  return <img {...props} src={asset ? variant(780) : src} srcSet={srcSet}
    sizes={asset ? sizes ?? (props.width ? `${props.width}px` : "100vw") : undefined}
    loading={loading} decoding="async" referrerPolicy="no-referrer" alt={alt} style={fill ? { ...fillStyle, ...style } : style} />;
}

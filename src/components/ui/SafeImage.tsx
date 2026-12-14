import Image, { type ImageProps } from "next/image";

/**
 * Vendors can paste image links from any site. next/image throws for hosts it
 * is not configured for, so only our own storage is optimised.
 */
export default function SafeImage({ src, alt, ...props }: ImageProps) {
  const external =
    typeof src === "string" && src.startsWith("http") && !src.includes(".supabase.co/storage/");
  return <Image src={src} alt={alt} unoptimized={external} {...props} />;
}

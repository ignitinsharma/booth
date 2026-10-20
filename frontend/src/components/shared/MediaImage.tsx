"use client";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  alt: string;
  /** Frame size classes, e.g. "h-40 w-56" or "h-80 w-full". */
  className?: string;
};

/** A photo fetched from the API: a skeleton fills the frame until the image arrives. */
export function MediaImage({ src, alt, className }: Props) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={cn("relative overflow-hidden rounded-md border border-border/60 bg-neutral-subtle", className)}>
      {!loaded && <Skeleton className="absolute inset-0" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API, size unknown */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        ref={(el) => {
          if (el?.complete) setLoaded(true); // cached photos never fire onLoad
        }}
        className={cn("absolute inset-0 size-full object-cover transition-opacity duration-150", !loaded && "opacity-0")}
      />
    </div>
  );
}

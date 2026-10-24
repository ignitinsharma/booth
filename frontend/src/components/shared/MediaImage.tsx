"use client";
import { useState } from "react";
import { ImageOff } from "lucide-react";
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
  const [image, setImage] = useState({ src, status: "loading" as "loading" | "loaded" | "error" });
  const status = image.src === src ? image.status : "loading";
  return (
    <div className={cn("relative overflow-hidden rounded-md border border-border/60 bg-neutral-subtle", className)}>
      {status === "loading" && <Skeleton aria-hidden="true" className="absolute inset-0 size-full" />}
      {status === "error" && <div role="img" aria-label={`${alt} unavailable`} className="absolute inset-0 flex items-center justify-center text-text-subtlest"><ImageOff aria-hidden="true" size={20} /></div>}
      {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API, size unknown */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setImage({ src, status: "loaded" })}
        onError={() => setImage({ src, status: "error" })}
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0 && status !== "loaded") setImage({ src, status: "loaded" }); // cached photos never fire onLoad
        }}
        className={cn("absolute inset-0 size-full object-cover transition-opacity duration-150", status !== "loaded" && "opacity-0")}
      />
    </div>
  );
}

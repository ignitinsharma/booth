"use client";
import { useState } from "react";

/** Copy text to the clipboard and remember that it was copied (reset when the text changes). */
export function useCopyText() {
  const [copied, setCopied] = useState<string | null>(null);
  return {
    isCopied: (text: string | null) => !!text && copied === text,
    copy: async (text: string | null) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setCopied(text);
      } catch {
        // clipboard blocked: the text is still on screen to copy by hand
      }
    },
  };
}

"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ModalHost } from "@/components/layout/ModalHost";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { makeQueryClient } from "@/lib/query-client";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <TooltipProvider>
            {children}
            <ModalHost />
          </TooltipProvider>
        </ToastProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

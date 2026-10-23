"use client";

import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { CircleCheck, X } from "lucide-react";
import { cn } from "cn";

export const toastManager = ToastPrimitive.createToastManager();

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <ToastPrimitive.Provider toastManager={toastManager} timeout={4000}>
      {children}
      <ToastViewport />
    </ToastPrimitive.Provider>
  );
}

function ToastViewport() {
  const { toasts } = ToastPrimitive.useToastManager();

  return (
    <ToastPrimitive.Portal>
      <ToastPrimitive.Viewport className="fixed inset-x-4 bottom-20 z-50 flex flex-col gap-3 md:bottom-6 md:left-auto md:right-6 md:w-96">
        {toasts.map((toast) => (
          <ToastPrimitive.Root
            key={toast.id}
            toast={toast}
            className={cn(
              "rounded-xl border border-border bg-surface p-4 text-text opacity-100 transition-[opacity,transform] duration-200 ease-out data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0",
              toast.type === "success" && "border-success/40"
            )}
          >
            <ToastPrimitive.Content className="flex items-start gap-3">
              {toast.type === "success" && (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success-subtle-text">
                  <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1 pt-0.5">
                <ToastPrimitive.Title className="text-sm font-semibold leading-5 text-text" />
                {toast.description && (
                  <ToastPrimitive.Description className="mt-1 text-sm leading-5 text-text-subtle" />
                )}
              </div>
              <ToastPrimitive.Close
                aria-label="Dismiss notification"
                className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <X size={18} strokeWidth={1.75} />
              </ToastPrimitive.Close>
            </ToastPrimitive.Content>
          </ToastPrimitive.Root>
        ))}
      </ToastPrimitive.Viewport>
    </ToastPrimitive.Portal>
  );
}

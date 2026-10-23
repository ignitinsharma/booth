"use client";

import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { ToastViewport } from "./ToastViewport";

type Props = { children: React.ReactNode };

export const toastManager = ToastPrimitive.createToastManager();

export function ToastProvider({ children }: Props) {
  return (
    <ToastPrimitive.Provider toastManager={toastManager} timeout={4000}>
      {children}
      <ToastViewport />
    </ToastPrimitive.Provider>
  );
}

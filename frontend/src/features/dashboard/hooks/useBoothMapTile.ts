"use client";
import { useEffect, useRef, useState } from "react";

/** Base UI handles hover and focus; touch needs an explicit long press. */
export function useBoothMapTile() {
  const [open, setOpen] = useState(false);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const close = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  const clear = () => {
    if (press.current) clearTimeout(press.current);
    if (close.current) clearTimeout(close.current);
  };
  useEffect(() => clear, []);

  return {
    open,
    setOpen,
    onPointerDown: (event: React.PointerEvent) => {
      if (event.pointerType !== "touch") return;
      clear();
      held.current = false;
      press.current = setTimeout(() => {
        held.current = true;
        setOpen(true);
      }, 500);
    },
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== "touch") return;
      if (press.current) clearTimeout(press.current);
      if (held.current) close.current = setTimeout(() => setOpen(false), 2500);
    },
    onPointerCancel: () => {
      clear();
      held.current = false;
      setOpen(false);
    },
    onClick: (event: React.MouseEvent) => {
      if (!held.current) return;
      event.preventDefault();
      held.current = false;
    },
  };
}

"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "./ConfirmDialog";

type Props = {
  /** The button that opens the dialog. */
  children: React.ReactNode;
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm: () => void;
  destructive?: boolean;
  disabled?: boolean;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
};

/** A button that asks "are you sure?" before running an action. */
export function ConfirmButton({
  children, title, description, confirmLabel, onConfirm, destructive, disabled, variant = "outline", size = "sm", className,
}: Props) {
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      onConfirm={onConfirm}
      destructive={destructive}
      trigger={<Button variant={variant} size={size} disabled={disabled} className={className} />}
    >
      {children}
    </ConfirmDialog>
  );
}

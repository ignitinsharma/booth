"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<typeof Input>, "type">;

/** Password field with an accessible show/hide control. 16px text on phones stops iOS zoom. */
export function PasswordInput({ className, id, ...props }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        className={cn("pr-12 text-base md:text-sm", className)}
        {...props}
      />
      <IconButton
        type="button"
        icon={visible ? EyeOff : Eye}
        label={visible ? "Hide password" : "Show password"}
        variant="ghost"
        size="lg"
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
        className="absolute top-0 right-0 text-text-subtlest"
      />
    </div>
  );
}

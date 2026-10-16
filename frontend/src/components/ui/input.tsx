import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 px-2.5 py-1 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground w-full min-w-0 rounded-md border border-border-strong bg-surface text-sm text-text transition-colors outline-none placeholder:text-text-subtlest hover:bg-surface-hover focus-visible:border-primary focus-visible:bg-surface focus-visible:ring-1 focus-visible:ring-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger",
        className
      )}
      {...props}
    />
  )
}

export { Input }

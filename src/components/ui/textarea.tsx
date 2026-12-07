import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-xl border border-lb-line bg-lb-card text-lb-ink shadow-[0_1px_2px_rgba(11,31,58,0.04)] ring-offset-background transition-[border-color,box-shadow] placeholder:text-lb-soft/80 hover:border-lb-soft/40 px-3.5 py-2.5 text-sm leading-6 focus-visible:border-lb-orange focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-lb-orange/20 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };

import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-lb-line bg-lb-card text-lb-ink shadow-[0_1px_2px_rgba(11,31,58,0.04)] ring-offset-background transition-[border-color,box-shadow] placeholder:text-lb-soft/80 hover:border-lb-soft/40 px-3.5 py-2 text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-lb-ink focus-visible:border-lb-orange focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-lb-orange/20 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };

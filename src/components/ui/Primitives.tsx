import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A46D] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 min-h-[40px]',
  {
    variants: {
      variant: {
        primary: 'bg-[#641E32] text-[#FAF8F4] hover:bg-[#4A1424] shadow-sm',
        secondary: 'bg-[#C5A46D] text-[#252525] hover:bg-[#B29057] shadow-sm',
        outline: 'border border-[#D8CFC4] bg-white text-[#252525] hover:border-[#641E32] hover:text-[#641E32]',
        ghost: 'text-[#252525] hover:bg-[#F3EEE6]',
        danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
      },
      size: {
        sm: 'px-3 py-1.5 text-xs min-h-[34px]',
        md: 'px-5 py-2.5 text-sm',
        lg: 'px-7 py-3 text-base min-h-[46px]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = 'Button';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-white border border-[#E9E2D8] rounded-xl text-[#252525]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[#5A544F] tracking-wide">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={cn(
            'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#252525] placeholder:text-[#9D9690] transition-colors focus:outline-none focus:border-[#641E32] focus:ring-1 focus:ring-[#641E32]',
            error ? 'border-[#DC2626]' : 'border-[#DCD4C8]',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const areaId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={areaId} className="block text-xs font-medium text-[#5A544F] tracking-wide">
            {label}
          </label>
        )}
        <textarea
          id={areaId}
          ref={ref}
          className={cn(
            'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#252525] placeholder:text-[#9D9690] transition-colors focus:outline-none focus:border-[#641E32] focus:ring-1 focus:ring-[#641E32]',
            error ? 'border-[#DC2626]' : 'border-[#DCD4C8]',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const selId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={selId} className="block text-xs font-medium text-[#5A544F] tracking-wide">
            {label}
          </label>
        )}
        <select
          id={selId}
          ref={ref}
          className={cn(
            'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#252525] transition-colors focus:outline-none focus:border-[#641E32] focus:ring-1 focus:ring-[#641E32]',
            error ? 'border-[#DC2626]' : 'border-[#DCD4C8]',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('w-full h-2 bg-[#EDE6DC] rounded-full overflow-hidden', className)}>
      <div
        className="h-full bg-[#641E32] transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-[#EAE3D9]', className)} />;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div className={cn('w-full bg-white rounded-2xl border border-[#E6DFD5] shadow-xl overflow-hidden', maxWidth)}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE9E0]">
          <h3 id="modal-heading" className="font-serif text-2xl font-semibold text-[#252525]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-[#77716D] hover:bg-[#FAF8F4] hover:text-[#252525]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

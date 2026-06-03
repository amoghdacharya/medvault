import { InputHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full space-y-2">
        {label && (
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 ml-1">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            'flex h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500/50 disabled:cursor-not-allowed disabled:opacity-50',
            error && 'border-rose-500/50 focus-visible:ring-rose-500/10 focus-visible:border-rose-500/50',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-rose-500 ml-1 italic">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';

export { Input };

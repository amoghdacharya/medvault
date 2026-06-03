import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
  onClick?: () => void;
}

export const Card = ({ children, className, title, description, onClick }: CardProps) => {
  return (
    <div 
      className={cn(
        'relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-200/50 transition-all hover:shadow-md',
        className,
        onClick && 'cursor-pointer'
      )}
      onClick={onClick}
    >
      {(title || description) && (
        <div className="mb-6">
          {title && (
            <h3 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h3>
          )}
          {description && (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          )}
        </div>
      )}
      {children}
    </div>
  );
};

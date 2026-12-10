import React from 'react';
import { cn } from '@/lib/utils';

export function Alert({
  variant = 'info',
  className,
  children,
}: {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-brand-secondary/40 bg-brand-light/40 text-ink-primary',
    success: 'border-green-200 bg-green-50 text-green-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    danger: 'border-red-200 bg-red-50 text-status-error',
  };

  return (
    <div
      role="alert"
      className={cn('rounded-lg border px-4 py-3 text-sm', styles[variant], className)}
    >
      {children}
    </div>
  );
}

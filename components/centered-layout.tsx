'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface CenteredLayoutProps {
  children: React.ReactNode;
  className?: string;
}

export function CenteredLayout({ children, className }: CenteredLayoutProps) {
  return (
    <div className="min-h-dvh w-full bg-gradient-to-br from-orange-50 via-rose-50 to-violet-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Aurora background effect */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-orange-200/30 to-pink-200/30 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-violet-200/30 to-cyan-200/30 rounded-full blur-3xl animate-pulse [animation-delay:2s]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-pink-200/20 to-orange-200/20 rounded-full blur-3xl animate-pulse [animation-delay:4s]" />
      </div>

      {/* Main content */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className={cn(
          'relative z-10 min-h-dvh flex flex-col items-center justify-center px-4 py-8',
          className,
        )}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface CenteredContentProps {
  children: React.ReactNode;
  className?: string;
}

export function CenteredContent({ children, className }: CenteredContentProps) {
  return (
    <div className={cn('w-full max-w-4xl mx-auto space-y-8', className)}>
      {children}
    </div>
  );
}

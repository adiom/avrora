'use client';

import { motion } from 'framer-motion';
import { SparklesIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MODEL_REGISTRY } from '@/lib/ai/models';
import type { LanguageModelKey } from '@/lib/ai/models';

export interface ModelBadgeProps {
  modelId: LanguageModelKey;
  className?: string;
  showIcon?: boolean;
  animated?: boolean;
}

export function ModelBadge({
  modelId,
  className,
  showIcon = true,
  animated = false,
}: ModelBadgeProps) {
  const model = MODEL_REGISTRY[modelId];

  if (!model) {
    return null;
  }

  const categoryColors = {
    chat: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    reasoning:
      'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
    search:
      'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300',
    local: 'bg-gray-100 dark:bg-gray-800/30 text-gray-700 dark:text-gray-300',
    utility:
      'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300',
    embedding:
      'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300',
  };

  const colorClass = categoryColors[model.category];

  const content = (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
        colorClass,
        className,
      )}
    >
      {showIcon && model.features.reasoning && (
        <SparklesIcon className="h-3 w-3" />
      )}
      <span>{model.name}</span>
    </div>
  );

  if (animated) {
    return (
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        {content}
      </motion.div>
    );
  }

  return content;
}

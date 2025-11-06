'use client';

import { useEffect, useState } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

interface AnimatedStatCardProps {
  value: number;
  label: string;
  icon?: string;
  gradient?: string;
  duration?: number;
}

export function AnimatedStatCard({
  value,
  label,
  icon,
  gradient = 'from-purple-50 to-pink-50',
  duration = 2,
}: AnimatedStatCardProps) {
  const [_isVisible, setIsVisible] = useState(false);

  // Spring animation for number counting
  const spring = useSpring(0, {
    stiffness: 50,
    damping: 20,
    duration: duration * 1000,
  });

  const displayValue = useTransform(spring, (latest) => Math.round(latest));

  useEffect(() => {
    setIsVisible(true);
    spring.set(value);
  }, [value, spring]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={`rounded-lg border bg-gradient-to-br ${gradient} p-4`}
    >
      <div className="flex items-center justify-between">
        <div>
          <motion.div
            className="text-2xl font-bold"
            style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            <motion.span>{displayValue}</motion.span>
          </motion.div>
          <div className="text-sm text-gray-600">{label}</div>
        </div>
        {icon && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: 'spring', stiffness: 200 }}
            className="text-3xl"
          >
            {icon}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

interface AnimatedProgressBarProps {
  value: number;
  max: number;
  label: string;
  color?: string;
}

export function AnimatedProgressBar({
  value,
  max,
  label,
  color = 'bg-purple-500',
}: AnimatedProgressBarProps) {
  const percentage = (value / max) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-2"
    >
      <div className="flex justify-between text-sm">
        <span className="font-medium text-gray-900">{label}</span>
        <span className="text-gray-600">
          {value}/{max}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-200">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className={`h-full ${color}`}
        />
      </div>
    </motion.div>
  );
}

interface PulsingIndicatorProps {
  active?: boolean;
  label: string;
  color?: string;
}

export function PulsingIndicator({
  active = true,
  label,
  color = 'bg-green-500',
}: PulsingIndicatorProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-2"
    >
      {active && (
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [1, 0.8, 1],
          }}
          transition={{
            duration: 2,
            repeat: Number.POSITIVE_INFINITY,
            ease: 'easeInOut',
          }}
          className={`h-2 w-2 rounded-full ${color}`}
        />
      )}
      {!active && <div className={'h-2 w-2 rounded-full bg-gray-300'} />}
      <span className="text-sm text-gray-700">{label}</span>
    </motion.div>
  );
}

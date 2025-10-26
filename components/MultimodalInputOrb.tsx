import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { memo } from 'react';

const MultimodalInputOrbComponent = dynamic(
  () => import('./MultimodalInputOrbComponent').then((mod) => ({
    default: mod.MultimodalInputOrbComponent,
  })),
  { ssr: false },
);

export const MultimodalInputOrb = memo(MultimodalInputOrbComponent);

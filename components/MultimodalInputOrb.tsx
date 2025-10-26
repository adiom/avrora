'use client';

import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { memo } from 'react';

const LiquidMetal = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.LiquidMetal,
    })),
  { ssr: false },
);

type MultimodalInputOrbProps = {
  readonly isActive: boolean;
  readonly className?: string;
};

const orbLayers = [
  { key: 'blurred', style: { filter: 'blur(14px)', position: 'absolute' as const } },
  { key: 'solid', style: {} },
];

function MultimodalInputOrbComponent({
  isActive,
  className,
}: MultimodalInputOrbProps) {
  return (
    <motion.div
      id="circle-ball"
      className={cn('absolute -top-6 -left-6 z-5', className)}
      animate={{
        y: 0,
        opacity: isActive ? 0 : 0.7,
        filter: isActive ? 'blur(4px)' : 'blur(0px)',
        rotate: isActive ? 180 : 0,
        x: [0, 20, -20, 0],
      }}
      transition={{
        duration: 0.5,
        type: 'spring',
        stiffness: 200,
        damping: 20,
        x: {
          duration: 8,
          repeat: Number.POSITIVE_INFINITY,
          ease: 'easeInOut',
        },
      }}
    >
      {orbLayers.map(({ key, style }) => (
        <LiquidMetal
          key={key}
          style={{
            height: 80,
            width: 80,
            ...style,
          }}
          colorBack="hsl(0, 0%, 0%, 0)"
          colorTint="hsl(25, 95%, 53%)"
          repetition={4}
          softness={0.5}
          shiftRed={0.3}
          shiftBlue={0.3}
          distortion={0.1}
          contour={1}
          shape="circle"
          offsetX={0}
          offsetY={0}
          scale={0.58}
          rotation={50}
          speed={5}
        />
      ))}
    </motion.div>
  );
}

export const MultimodalInputOrb = memo(MultimodalInputOrbComponent);

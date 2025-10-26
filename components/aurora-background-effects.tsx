'use client';
// Анимация круга Aurora по всему экрану
export function AuroraAnimatedCircle() {
  return (
    <motion.div
      className="fixed z-0 pointer-events-none"
      style={{ left: 0, top: 0, width: '100vw', height: '100vh' }}
      animate={{
        x: [
          0, window.innerWidth - 120, window.innerWidth - 120, 0, 0,
        ],
        y: [
          0, 0, window.innerHeight - 120, window.innerHeight - 120, 0,
        ],
        opacity: [0.25, 0.35, 0.2, 0.4, 0.25],
        rotate: [0, 360],
      }}
      transition={{
        duration: 36,
        repeat: Number.POSITIVE_INFINITY,
        ease: 'linear',
      }}
    >
      <div className="absolute"
        style={{
          top: '40%',
          left: '40%',
          width: 120,
          height: 120,
          borderRadius: '50%',
          overflow: 'hidden',
        }}>
        <LiquidMetal
          style={{
            height: 120,
            width: 120,
            filter: 'blur(30px)',
          }}
          colorBack="hsl(0, 0%, 0%, 0)"
          colorTint="hsl(25, 95%, 53%)"
          repetition={4}
          softness={0.6}
          shiftRed={0.3}
          shiftBlue={0.3}
          distortion={0.13}
          contour={1.2}
          shape="circle"
          offsetX={0}
          offsetY={0}
          scale={0.8}
          rotation={115}
          speed={7}
        />
      </div>
    </motion.div>
  );
}

import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';

const LiquidMetal = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.LiquidMetal,
    })),
  { ssr: false },
);

const PulsingBorder = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.PulsingBorder,
    })),
  { ssr: false },
);

interface AuroraBackgroundEffectsProps {
  isFocused: boolean;
  className?: string;
}

export function AuroraBackgroundEffects({
  isFocused,
  className,
}: AuroraBackgroundEffectsProps) {
  return (
    <div className={`w-full max-w-4xl relative ${className || ''}`}>
      <div className="flex flex-row items-center mb-2">
        {/* Shader Circle - Aurora Theme */}
        <motion.div
          id="circle-ball"
          className="relative flex items-center justify-center z-10"
          animate={{
            y: 0,
            opacity: isFocused ? 0 : 100,
            filter: isFocused ? 'blur(4px)' : 'blur(0px)',
            rotation: isFocused ? 180 : 0,
            x: [0, 20, -20, 0], // Плавное движение по горизонтали
          }}
          transition={{
            duration: 0.5,
            type: 'spring',
            stiffness: 200,
            damping: 20,
            x: {
              duration: 8, // Медленное движение 8 секунд
              repeat: Number.POSITIVE_INFINITY,
              ease: 'easeInOut',
            },
          }}
        >
          <div className="z-10 absolute bg-white/20 h-11 w-11 rounded-full backdrop-blur-[3px] border border-orange-200/30">
            <div className="h-[2px] w-[2px] bg-orange-400 rounded-full absolute top-4 left-4 blur-[1px]" />
            <div className="h-[2px] w-[2px] bg-pink-400 rounded-full absolute top-3 left-7 blur-[0.8px]" />
            <div className="h-[2px] w-[2px] bg-violet-400 rounded-full absolute top-8 left-2 blur-[1px]" />
            <div className="h-[2px] w-[2px] bg-cyan-400 rounded-full absolute top-5 left-9 blur-[0.8px]" />
            <div className="h-[2px] w-[2px] bg-teal-400 rounded-full absolute top-7 left-7 blur-[1px]" />
          </div>
          <LiquidMetal
            style={{
              height: 80,
              width: 80,
              filter: 'blur(14px)',
              position: 'absolute',
            }}
            colorBack="hsl(0, 0%, 0%, 0)"
            colorTint="hsl(25, 95%, 53%)" // Orange Aurora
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
          <LiquidMetal
            style={{ height: 80, width: 80 }}
            colorBack="hsl(0, 0%, 0%, 0)"
            colorTint="hsl(25, 95%, 53%)" // Orange Aurora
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
        </motion.div>
      </div>

      <div className="relative">
        <motion.div
          className="absolute w-full h-full z-0 flex items-center justify-center sticky top-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: isFocused ? 1 : 0 }}
          transition={{
            duration: 0.8,
          }}
        >
          <PulsingBorder
            style={{ height: '146.5%', minWidth: '143%' }}
            colorBack="hsl(0, 0%, 0%, 0)"
            roundness={0.18}
            thickness={0}
            softness={0}
            intensity={0.3}
            bloom={2}
            spots={2}
            spotSize={0.25}
            pulse={0}
            smoke={0.35}
            smokeSize={0.4}
            scale={0.7}
            rotation={0}
            offsetX={0}
            offsetY={0}
            speed={1}
            colors={[
              'hsl(25, 95%, 53%)', // Orange Aurora
              'hsl(330, 81%, 60%)', // Pink Aurora
              'hsl(280, 100%, 70%)', // Violet Aurora
              'hsl(200, 100%, 50%)', // Cyan Aurora
              'hsl(180, 100%, 40%)', // Teal Aurora
            ]}
          />
        </motion.div>
      </div>
    </div>
  );
}

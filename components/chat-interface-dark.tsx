'use client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Brain, Link, Folder, Mic } from 'lucide-react';
import { LiquidMetal, PulsingBorder } from '@paper-design/shaders-react';
import { motion } from 'motion/react';
import { useState } from 'react';

interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
}

export function ChatInterfaceDark() {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-slate-900 via-orange-900/20 to-rose-900/20">
      <div className="w-full max-w-4xl relative">
        <div className="flex flex-row items-center mb-2">
          {/* Shader Circle - Dark Warm Theme */}
          <motion.div
            id="circle-ball"
            className="relative flex items-center justify-center z-10"
            animate={{
              y: isFocused ? 50 : 0,
              opacity: isFocused ? 0 : 100,
              filter: isFocused ? 'blur(4px)' : 'blur(0px)',
              rotation: isFocused ? 180 : 0,
            }}
            transition={{
              duration: 0.5,
              type: 'spring',
              stiffness: 200,
              damping: 20,
            }}
          >
            <div className="z-10 absolute bg-orange-500/10 h-11 w-11 rounded-full backdrop-blur-[3px] border border-orange-400/30">
              <div className="h-[2px] w-[2px] bg-orange-400 rounded-full absolute top-4 left-4 blur-[1px]" />
              <div className="h-[2px] w-[2px] bg-amber-400 rounded-full absolute top-3 left-7 blur-[0.8px]" />
              <div className="h-[2px] w-[2px] bg-yellow-400 rounded-full absolute top-8 left-2 blur-[1px]" />
              <div className="h-[2px] w-[2px] bg-red-400 rounded-full absolute top-5 left-9 blur-[0.8px]" />
              <div className="h-[2px] w-[2px] bg-rose-400 rounded-full absolute top-7 left-7 blur-[1px]" />
            </div>
            <LiquidMetal
              style={{
                height: 80,
                width: 80,
                filter: 'blur(14px)',
                position: 'absolute',
              }}
              colorBack="hsl(0, 0%, 0%, 0)"
              colorTint="hsl(20, 100%, 50%)" // Warm Orange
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
              colorTint="hsl(20, 100%, 50%)" // Warm Orange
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

          {/* Greeting Text - Dark Theme */}
          <motion.p
            className="text-orange-300/70 text-sm font-light z-10"
            animate={{
              y: isFocused ? 50 : 0,
              opacity: isFocused ? 0 : 100,
              filter: isFocused ? 'blur(4px)' : 'blur(0px)',
            }}
            transition={{
              duration: 0.5,
              type: 'spring',
              stiffness: 200,
              damping: 20,
            }}
          >
            Ask Aurora! (Made by Canfly — the culture of your mind)
          </motion.p>
        </div>

        <div className="relative">
          <motion.div
            className="absolute w-full h-full z-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: isFocused ? 1 : 0 }}
            transition={{
              duration: 0.8,
            }}
          >
            <PulsingBorder
              style={{ height: '146.5%', minWidth: '143%' }}
              colorBack="hsl(0, 0%, 0%)"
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
                'hsl(20, 100%, 50%)', // Warm Orange
                'hsl(30, 100%, 60%)', // Golden Orange
                'hsl(40, 100%, 70%)', // Amber
                'hsl(10, 100%, 60%)', // Red Orange
                'hsl(0, 100%, 50%)', // Pure Red
              ]}
            />
          </motion.div>

          <motion.div
            className="relative bg-slate-800/90 backdrop-blur-sm rounded-2xl p-4 z-10 border border-orange-500/30 shadow-2xl"
            animate={{
              borderColor: isFocused ? '#f97316' : '#ea580c', // Orange-500 : Orange-600
              boxShadow: isFocused
                ? '0 25px 50px -12px rgba(249, 115, 22, 0.25), 0 0 0 1px rgba(249, 115, 22, 0.1)'
                : '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            }}
            transition={{
              duration: 0.6,
              delay: 0.1,
            }}
            style={{
              borderWidth: '1px',
              borderStyle: 'solid',
            }}
          >
            {/* Message Input */}
            <div className="relative mb-6">
              <Textarea
                placeholder=""
                className="min-h-[80px] resize-none bg-transparent border-none text-white text-base placeholder:text-orange-300/60 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none [&:focus]:ring-0 [&:focus]:outline-none [&:focus-visible]:ring-0 [&:focus-visible]:outline-none"
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
              />
            </div>

            <div className="flex items-center justify-between">
              {/* Left side icons */}
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 rounded-full bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 hover:text-orange-200 p-0 transition-all duration-300"
                >
                  <Brain className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 hover:text-amber-200 p-0 transition-all duration-300"
                >
                  <Link className="h-4 w-4" />
                </Button>
                {/* Center model selector */}
                <div className="flex items-center">
                  <Select defaultValue="avrora">
                    <SelectTrigger className="bg-slate-700/80 border-orange-500/30 text-orange-100 hover:bg-orange-500/20 text-xs rounded-full px-3 h-8 min-w-[150px] transition-all duration-300">
                      <div className="flex items-center gap-2">
                        <span className="text-xs">⚡</span>
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800/95 z-30 border-orange-500/30 rounded-xl shadow-2xl">
                      <SelectItem
                        value="ingria-pro"
                        className="text-orange-100 hover:bg-orange-500/20 rounded-lg transition-colors duration-200"
                      >
                        Ingria Pro
                      </SelectItem>
                      <SelectItem
                        value="avrora"
                        className="text-orange-100 hover:bg-orange-500/20 rounded-lg transition-colors duration-200"
                      >
                        Avrora
                      </SelectItem>
                      <SelectItem
                        value="kristina"
                        className="text-orange-100 hover:bg-orange-500/20 rounded-lg transition-colors duration-200"
                      >
                        Kristina
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Right side icons */}
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-10 rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-red-500 hover:from-orange-400 hover:via-amber-400 hover:to-red-400 text-white p-0 shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  <Mic className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}


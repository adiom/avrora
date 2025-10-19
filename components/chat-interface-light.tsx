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

export function ChatInterfaceLight() {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      <div className="w-full max-w-4xl relative">
        <div className="flex flex-row items-center mb-2">
          {/* Shader Circle - Light Aurora Theme */}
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

          {/* Greeting Text - Light Theme */}
          <motion.p
            className="text-orange-600/60 dark:text-orange-400/60 text-sm font-light z-10"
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
                'hsl(25, 95%, 53%)', // Orange Aurora
                'hsl(330, 81%, 60%)', // Pink Aurora
                'hsl(280, 100%, 70%)', // Violet Aurora
                'hsl(200, 100%, 50%)', // Cyan Aurora
                'hsl(180, 100%, 40%)', // Teal Aurora
              ]}
            />
          </motion.div>

          <motion.div
            className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl p-4 z-10 border border-orange-200/50 dark:border-slate-600/50 shadow-lg"
            animate={{
              borderColor: isFocused ? '#f97316' : '#fed7aa', // Orange-500 : Orange-200
              boxShadow: isFocused
                ? '0 20px 25px -5px rgba(249, 115, 22, 0.1), 0 10px 10px -5px rgba(249, 115, 22, 0.04)'
                : '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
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
                placeholder="Отправьте сообщение..."
                className="min-h-[80px] resize-none bg-transparent border-none text-slate-800 dark:text-white text-base placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none [&:focus]:ring-0 [&:focus]:outline-none [&:focus-visible]:ring-0 [&:focus-visible]:outline-none"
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
                  className="h-9 w-9 rounded-full bg-orange-100 hover:bg-orange-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 p-0 transition-all duration-300"
                >
                  <Brain className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 rounded-full bg-pink-100 hover:bg-pink-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-pink-600 dark:text-pink-400 hover:text-pink-700 dark:hover:text-pink-300 p-0 transition-all duration-300"
                >
                  <Link className="h-4 w-4" />
                </Button>
                {/* Center model selector */}
                <div className="flex items-center">
                  <Select defaultValue="avrora">
                    <SelectTrigger className="bg-white/60 dark:bg-slate-700 border-orange-200/50 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-600 text-xs rounded-full px-3 h-8 min-w-[150px] transition-all duration-300">
                      <div className="flex items-center gap-2">
                        <span className="text-xs">⚡</span>
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="bg-white/95 dark:bg-slate-800 z-30 border-orange-200/50 dark:border-slate-600 rounded-xl shadow-xl">
                      <SelectItem
                        value="ingria-pro"
                        className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                      >
                        Ingria Pro
                      </SelectItem>
                      <SelectItem
                        value="avrora"
                        className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                      >
                        Avrora
                      </SelectItem>
                      <SelectItem
                        value="kristina"
                        className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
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
                  className="h-10 w-10 rounded-full bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 hover:from-orange-500 hover:via-pink-500 hover:to-violet-500 text-white p-0 shadow-lg hover:shadow-xl transition-all duration-300"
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

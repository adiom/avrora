'use client';

import { useState, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';
import {
  Maximize2,
  Copy,
  Share2,
  Pin,
  GitFork,
  Code,
  Image,
  FileText,
  Calendar,
  Hash,
  Layers,
  Sparkles,
  ArrowUpRight,
  Plus,
  ChevronRight,
  Activity,
  Cpu,
  Zap,
  Globe,
} from 'lucide-react';

interface MessagePortalProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
  onAction?: (action: string, data?: any) => void;
  className?: string;
}

// Типы контента с иконками и цветами
const contentTypes = {
  text: { icon: FileText, color: 'blue' },
  code: { icon: Code, color: 'green' },
  image: { icon: Image, color: 'purple' },
  'tool-call': { icon: Cpu, color: 'orange' },
  'tool-result': { icon: Zap, color: 'yellow' },
} as const;

export function MessagePortal({
  author,
  content,
  uuid,
  meta,
  onAction,
  className,
}: MessagePortalProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [selectedPart, setSelectedPart] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Параллакс эффект на hover
  const rotateX = useTransform(mouseY, [-100, 100], [5, -5]);
  const rotateY = useTransform(mouseX, [-100, 100], [-5, 5]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    mouseX.set(e.clientX - centerX);
    mouseY.set(e.clientY - centerY);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleAction = (action: string, data?: any) => {
    if (onAction) {
      onAction(action, data);
    }

    // Встроенные действия
    switch (action) {
      case 'copy':
        navigator.clipboard.writeText(
          content.text || JSON.stringify(content.parts),
        );
        break;
      case 'copy-link':
        navigator.clipboard.writeText(
          `${window.location.origin}/avrora/message/${uuid}`,
        );
        break;
      case 'fullscreen':
        setIsFullscreen(!isFullscreen);
        break;
    }
  };

  // Определяем типы контента в сообщении
  const messageTypes = new Set<string>();
  if (content.text) {
    messageTypes.add('text');
  }
  content.parts?.forEach((part: any) => {
    messageTypes.add(part.type);
  });

  const messageText =
    content.text ||
    content.parts?.find((p: any) => p.type === 'text')?.text ||
    '';

  return (
    <motion.div
      ref={containerRef}
      className={cn(
        'relative w-full max-w-4xl mx-auto',
        isFullscreen && 'fixed inset-4 z-50 max-w-none',
        className,
      )}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <motion.div
        style={{
          rotateX: isFullscreen ? 0 : rotateX,
          rotateY: isFullscreen ? 0 : rotateY,
          transformStyle: 'preserve-3d',
        }}
        className="relative"
      >
        <Card
          className={cn(
            'relative overflow-hidden backdrop-blur-sm',
            'border-gray-200/50 dark:border-gray-800/50',
            'bg-gradient-to-br from-white/80 to-gray-50/80',
            'dark:from-gray-900/80 dark:to-gray-950/80',
            isExpanded && 'shadow-2xl',
            isFullscreen && 'h-full',
          )}
        >
          {/* Декоративный градиент */}
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-purple-500/5 to-pink-500/5 pointer-events-none" />

          {/* Header */}
          <CardHeader
            className="relative cursor-pointer"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <div className="flex items-center gap-3">
              <Avatar className="ring-2 ring-white/50 shadow-lg">
                <AvatarImage src={author.avatar} />
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white">
                  {author.name[0]}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1">
                <div className="font-semibold text-gray-900 dark:text-white">
                  {author.name}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {author.role}
                  </Badge>
                  {messageTypes.size > 0 && (
                    <div className="flex gap-1">
                      {Array.from(messageTypes)
                        .slice(0, 3)
                        .map((type) => {
                          const config =
                            contentTypes[type as keyof typeof contentTypes];
                          if (!config) {
                            return null;
                          }
                          const Icon = config.icon;
                          return (
                            <div
                              key={type}
                              className={cn(
                                'w-5 h-5 rounded flex items-center justify-center',
                                `bg-${config.color}-100 dark:bg-${config.color}-900/30`,
                              )}
                            >
                              <Icon className="w-3 h-3" />
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center gap-1">
                {meta.areas && meta.areas.length > 0 && (
                  <Badge variant="secondary" className="gap-1">
                    <Layers className="w-3 h-3" />
                    {meta.areas.length}
                  </Badge>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowActions(!showActions);
                  }}
                >
                  <Plus
                    className={cn(
                      'h-4 w-4 transition-transform',
                      showActions && 'rotate-45',
                    )}
                  />
                </Button>
              </div>
            </div>
          </CardHeader>

          {/* Radial Actions Menu */}
          <AnimatePresence>
            {showActions && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="absolute top-16 right-4 z-20"
              >
                <div className="relative w-32 h-32">
                  {[
                    { icon: Copy, action: 'copy', angle: -90 },
                    { icon: Share2, action: 'share', angle: -45 },
                    { icon: Pin, action: 'pin', angle: 0 },
                    { icon: GitFork, action: 'fork', angle: 45 },
                    { icon: Hash, action: 'copy-link', angle: 90 },
                  ].map(({ icon: Icon, action, angle }) => (
                    <motion.button
                      key={action}
                      className="absolute w-10 h-10 bg-white dark:bg-gray-800 rounded-full shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
                      style={{
                        left: '50%',
                        top: '50%',
                        transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-3rem) rotate(-${angle}deg)`,
                      }}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleAction(action)}
                    >
                      <Icon className="w-4 h-4" />
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Content */}
          <CardContent className="relative">
            <AnimatePresence mode="wait">
              {!isExpanded ? (
                // Collapsed view
                <motion.div
                  key="collapsed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {messageText && (
                    <p className="text-gray-700 dark:text-gray-300 line-clamp-3">
                      {messageText}
                    </p>
                  )}

                  {content.parts && content.parts.length > 1 && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Sparkles className="w-4 h-4" />
                      {content.parts.length} части контента
                      <ChevronRight className="w-4 h-4 ml-auto" />
                    </div>
                  )}
                </motion.div>
              ) : (
                // Expanded view
                <motion.div
                  key="expanded"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  {/* Parts navigation */}
                  {content.parts && content.parts.length > 1 && (
                    <div className="flex gap-2 p-2 bg-gray-100 dark:bg-gray-800 rounded-lg">
                      {content.parts.map((part: any, idx: number) => {
                        const config =
                          contentTypes[part.type as keyof typeof contentTypes];
                        const Icon = config?.icon || FileText;
                        return (
                          <Button
                            key={idx}
                            variant={selectedPart === idx ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setSelectedPart(idx)}
                            className="gap-1"
                          >
                            <Icon className="w-3 h-3" />
                            {part.type}
                          </Button>
                        );
                      })}
                    </div>
                  )}

                  {/* Content display */}
                  <div className="min-h-[200px] space-y-4">
                    {selectedPart !== null && content.parts ? (
                      <PartRenderer part={content.parts[selectedPart]} />
                    ) : (
                      <>
                        {messageText && (
                          <div className="prose prose-sm dark:prose-invert max-w-none">
                            <p className="whitespace-pre-wrap">{messageText}</p>
                          </div>
                        )}

                        {content.attachments &&
                          content.attachments.length > 0 && (
                            <div className="grid grid-cols-2 gap-2">
                              {content.attachments.map(
                                (attachment: any, idx: number) => (
                                  <div
                                    key={idx}
                                    className="flex items-center gap-2 p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                                  >
                                    <FileText className="w-4 h-4" />
                                    <span className="text-sm flex-1">
                                      {attachment.name}
                                    </span>
                                    <ArrowUpRight className="w-3 h-3" />
                                  </div>
                                ),
                              )}
                            </div>
                          )}
                      </>
                    )}
                  </div>

                  {/* Metadata */}
                  {isExpanded && (
                    <div className="pt-4 border-t grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground mb-1">
                          Создано
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(meta.timestamp).toLocaleString('ru-RU')}
                        </div>
                      </div>

                      {meta.analytics && (
                        <div>
                          <div className="text-muted-foreground mb-1">
                            Метрики
                          </div>
                          <div className="flex items-center gap-2">
                            <Activity className="w-3 h-3" />
                            <span>
                              {meta.analytics.usage?.totalTokens || 0} токенов
                            </span>
                            {meta.analytics.modelId && (
                              <Badge variant="outline" className="text-xs">
                                {meta.analytics.modelId}
                              </Badge>
                            )}
                          </div>
                        </div>
                      )}

                      {meta.customDomain && (
                        <div>
                          <div className="text-muted-foreground mb-1">
                            Домен
                          </div>
                          <div className="flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            <a
                              href={`https://${meta.customDomain}`}
                              className="text-blue-600 hover:underline"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {meta.customDomain}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>

          {/* Footer with connections */}
          {isExpanded && meta.areas && meta.areas.length > 0 && (
            <CardFooter className="border-t">
              <div className="w-full">
                <div className="text-xs text-muted-foreground mb-2">
                  Используется в комнатах
                </div>
                <div className="flex flex-wrap gap-2">
                  {meta.areas.map((area) => (
                    <Badge
                      key={area.id}
                      variant="secondary"
                      className="cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700"
                    >
                      {area.name}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardFooter>
          )}

          {/* Fullscreen button */}
          {isExpanded && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-4 right-4"
              onClick={() => handleAction('fullscreen')}
            >
              <Maximize2 className="w-4 h-4" />
            </Button>
          )}
        </Card>
      </motion.div>
    </motion.div>
  );
}

// Компонент для рендеринга разных типов контента
function PartRenderer({ part }: { part: any }) {
  switch (part.type) {
    case 'text':
      return (
        <div className="prose prose-sm dark:prose-invert max-w-none">
          <p className="whitespace-pre-wrap">{part.text}</p>
        </div>
      );

    case 'code':
      return (
        <div className="relative">
          <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
            <code>{part.code || part.content}</code>
          </pre>
          <Button
            size="sm"
            variant="secondary"
            className="absolute top-2 right-2"
          >
            <Code className="w-3 h-3 mr-1" />
            Run
          </Button>
        </div>
      );

    case 'image':
      return (
        <div className="relative group">
          <img
            src={part.image || part.url}
            alt={part.alt || 'Image'}
            className="rounded-lg max-w-full"
          />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
            <Button variant="secondary">
              <Maximize2 className="w-4 h-4 mr-1" />
              Expand
            </Button>
          </div>
        </div>
      );

    case 'tool-call':
    case 'tool-result':
      return (
        <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4" />
            <span className="font-mono text-sm">
              {part.toolName || part.name}
            </span>
          </div>
          {part.args && (
            <pre className="text-xs overflow-x-auto">
              {JSON.stringify(part.args, null, 2)}
            </pre>
          )}
          {part.result && (
            <div className="mt-2 pt-2 border-t">
              <pre className="text-xs overflow-x-auto">
                {typeof part.result === 'string'
                  ? part.result
                  : JSON.stringify(part.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      );

    default:
      return (
        <div className="text-muted-foreground">
          Неизвестный тип контента: {part.type}
        </div>
      );
  }
}

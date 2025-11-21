'use client';

import { useState, useRef } from 'react';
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
  ArrowUpRight,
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

// Helper function to get content type config for tool- prefixed types
function getContentTypeConfig(type: string) {
  if (type.startsWith('tool-')) {
    return type.includes('result') || type === 'tool-result'
      ? { icon: Zap, color: 'yellow' }
      : { icon: Cpu, color: 'orange' };
  }
  if (type === 'tool-invocation') {
    return { icon: Cpu, color: 'orange' };
  }
  return (
    contentTypes[type as keyof typeof contentTypes] || {
      icon: FileText,
      color: 'blue',
    }
  );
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
  const [selectedPart, setSelectedPart] = useState<number | null>(null);

  // Удаляем параллакс (containerRef оставим, если захотим прокидывать ref)
  const containerRef = useRef<HTMLDivElement>(null);

  const handleAction = (action: string, data?: any) => {
    if (onAction) {
      onAction(action, data);
    }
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
    <div
      ref={containerRef}
      className={cn('relative w-full max-w-4xl mx-auto', className)}
    >
      <div className="relative">
        <Card
          className={cn(
            'relative overflow-hidden backdrop-blur-sm',
            'border-gray-200/50 dark:border-gray-800/50',
            'bg-gradient-to-br from-white/80 to-gray-50/80',
            'dark:from-gray-900/80 dark:to-gray-950/80',
            'shadow-2xl',
          )}
        >
          {/* Декоративный градиент */}
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-purple-500/5 to-pink-500/5 pointer-events-none" />
          {/* Header */}
          <CardHeader className="relative">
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
                  {/* Типы сообщения */}
                  {/* оставить как есть */}
                </div>
              </div>
              {/* Quick Actions -- всегда показывать справа */}
              <div className="flex items-center gap-1 ml-auto">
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
                    handleAction('copy');
                  }}
                  title="Копировать"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAction('share');
                  }}
                  title="Поделиться"
                >
                  <Share2 className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAction('pin');
                  }}
                  title="Закрепить"
                >
                  <Pin className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAction('fork');
                  }}
                  title="Форк"
                >
                  <GitFork className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAction('copy-link');
                  }}
                  title="Копировать ссылку"
                >
                  <Hash className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          {/* Content */}
          <CardContent className="relative">
            {/* Expanded-only view теперь по умолчанию */}
            <div className="space-y-4">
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
                    {content.attachments && content.attachments.length > 0 && (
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
              <div className="pt-4 border-t grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground mb-1">Создано</div>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(meta.timestamp).toLocaleString('ru-RU')}
                  </div>
                </div>
                {meta.analytics && (
                  <div>
                    <div className="text-muted-foreground mb-1">Метрики</div>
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
                    <div className="text-muted-foreground mb-1">Домен</div>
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
            </div>
          </CardContent>
          {/* Footer with connections */}
          {meta.areas && meta.areas.length > 0 && (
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
        </Card>
      </div>
    </div>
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

    case 'tool-invocation': {
      const toolInvocation = part.toolInvocation;
      if (!toolInvocation) {
        return (
          <div className="text-muted-foreground">
            Некорректный tool-invocation: отсутствует toolInvocation
          </div>
        );
      }
      const isResult = toolInvocation.state === 'result';
      return (
        <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            {isResult ? (
              <Zap className="w-4 h-4" />
            ) : (
              <Cpu className="w-4 h-4" />
            )}
            <span className="font-mono text-sm">{toolInvocation.toolName}</span>
            {toolInvocation.state && (
              <Badge variant="outline" className="text-xs">
                {toolInvocation.state}
              </Badge>
            )}
          </div>
          {toolInvocation.args && (
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Input:</div>
              <pre className="text-xs overflow-x-auto">
                {JSON.stringify(toolInvocation.args, null, 2)}
              </pre>
            </div>
          )}
          {toolInvocation.result && (
            <div className="mt-2 pt-2 border-t space-y-1">
              <div className="text-xs text-muted-foreground">Output:</div>
              <pre className="text-xs overflow-x-auto">
                {typeof toolInvocation.result === 'string'
                  ? toolInvocation.result
                  : JSON.stringify(toolInvocation.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      );
    }

    default:
      return (
        <div className="text-muted-foreground">
          Неизвестный тип контента: {part.type}
        </div>
      );
  }
}

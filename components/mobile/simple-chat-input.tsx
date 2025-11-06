'use client';

import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Send, Paperclip, X, StopCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { UIMessage } from '@/lib/types/messages';

interface SimpleChatInputProps {
  input: string;
  setInput: (input: string) => void;
  onSubmit: () => void;
  status: UseChatHelpers<UIMessage>['status'];
  stop: UseChatHelpers<UIMessage>['stop'];
  disabled?: boolean;
  className?: string;
}

/**
 * SimpleChatInput - упрощенный компонент для ввода сообщений
 *
 * Поддерживает:
 * - Текстовый ввод с автоматическим ростом
 * - Прикрепление файлов (изображения, документы)
 * - Отправка по Enter (Shift+Enter для новой строки)
 * - Индикатор загрузки при стриминге
 * - Кнопка остановки генерации
 *
 * TODO: Будущие улучшения для omni multi-context input:
 * - [ ] Поддержка аудио записи (voice input)
 * - [ ] Режим live разговора (real-time voice)
 * - [ ] Поддержка вебкамеры (camera input)
 * - [ ] Демонстрация экрана (screen sharing)
 * - [ ] Drag & drop для файлов
 * - [ ] Preview изображений перед отправкой
 */
export function SimpleChatInput({
  input,
  setInput,
  onSubmit,
  status,
  stop,
  disabled = false,
  className,
}: SimpleChatInputProps) {
  const [attachments, setAttachments] = useState<
    Array<{ url: string; name: string; contentType: string }>
  >([]);
  const [uploadQueue, setUploadQueue] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isStreaming = status === 'streaming';
  const isUploading = uploadQueue.length > 0;
  const canSubmit =
    (input.trim().length > 0 || attachments.length > 0) && !isUploading;

  // Upload file to server
  const uploadFile = useCallback(async (file: File) => {
    const queueName = `${file.name}-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    setUploadQueue((q) => [...q, queueName]);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`Upload failed: ${res.status}`);
      }

      const json = await res.json();

      setAttachments((prev) => [
        ...prev,
        {
          url: json?.url ?? json?.pathname ?? '',
          name: json?.pathname ?? file.name,
          contentType: json?.contentType ?? file.type,
        },
      ]);
    } catch (error) {
      console.error('File upload error:', error);
    } finally {
      setUploadQueue((q) => q.filter((n) => n !== queueName));
    }
  }, []);

  // Handle file input change
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) {
        return;
      }

      for (let i = 0; i < files.length; i++) {
        uploadFile(files[i]);
      }

      e.currentTarget.value = '';
    },
    [uploadFile],
  );

  // Remove attachment
  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Handle form submit
  const handleSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();

      if (!canSubmit || disabled) {
        return;
      }

      onSubmit();
      setAttachments([]);
    },
    [canSubmit, disabled, onSubmit],
  );

  // Handle keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  return (
    <div className={cn('w-full', className)}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3">
            {attachments.map((attachment, index) => {
              const isImage = attachment.contentType.startsWith('image/');

              return (
                <div
                  key={index}
                  className="relative group bg-white dark:bg-slate-800 rounded-lg p-2 border border-orange-200 dark:border-slate-700 flex items-center gap-2"
                >
                  {isImage ? (
                    <img
                      src={attachment.url}
                      alt={attachment.name}
                      className="w-12 h-12 object-cover rounded"
                    />
                  ) : (
                    <div className="w-12 h-12 bg-orange-100 dark:bg-slate-700 rounded flex items-center justify-center">
                      <Paperclip className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                    </div>
                  )}
                  <span className="text-xs text-slate-600 dark:text-slate-400 max-w-[100px] truncate">
                    {attachment.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(index)}
                    className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Input Container */}
        <div className="flex items-end gap-2 px-3 pb-3">
          {/* File Upload Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isStreaming}
            className="flex-shrink-0 h-10 w-10 rounded-full hover:bg-orange-100 dark:hover:bg-slate-700"
            data-testid="mobile-attach-button"
          >
            <Paperclip className="w-5 h-5" />
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf,text/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Text Input */}
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Напишите сообщение..."
            disabled={disabled || isStreaming}
            className="flex-1 min-h-[44px] max-h-[200px] resize-none bg-white dark:bg-slate-800 border-orange-200 dark:border-slate-700 focus:border-orange-400 dark:focus:border-orange-500 rounded-2xl px-4 py-3 text-sm"
            rows={1}
            data-testid="mobile-chat-input"
          />

          {/* Submit / Stop Button */}
          {isStreaming ? (
            <Button
              type="button"
              onClick={stop}
              variant="ghost"
              size="icon"
              className="flex-shrink-0 h-10 w-10 rounded-full bg-red-500 hover:bg-red-600 text-white"
              data-testid="mobile-stop-button"
            >
              <StopCircle className="w-5 h-5" />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={!canSubmit || disabled}
              size="icon"
              className={cn(
                'flex-shrink-0 h-10 w-10 rounded-full transition-all duration-200',
                canSubmit
                  ? 'bg-gradient-to-br from-orange-500 to-pink-500 hover:from-orange-600 hover:to-pink-600 text-white shadow-lg'
                  : 'bg-gray-200 dark:bg-slate-700 text-gray-400 dark:text-slate-500',
              )}
              data-testid="mobile-send-button"
            >
              {isUploading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

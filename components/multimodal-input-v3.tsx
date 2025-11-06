'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2Icon, PaperclipIcon, SendIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { safeLog } from '@/lib/utils/safe-logger';
import { useFileUpload } from '@/hooks/use-file-upload';
import { useModelSwitch } from '@/hooks/use-model-switch';
import { ModelBadge } from '@/components/ui/model-badge';
import { UploadProgress } from '@/components/ui/upload-progress';
import { Textarea } from '@/components/ui/textarea';
import type { LanguageModelKey } from '@/lib/ai/models';
import type { Attachment } from 'ai';

// Анимированная рамка с пульсацией
const PulsingBorder = ({ isVisible }: { isVisible: boolean }) => (
  <AnimatePresence>
    {isVisible && (
      <motion.div
        className="pointer-events-none absolute inset-0 rounded-2xl"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-400/20 via-purple-400/20 to-pink-400/20"
          animate={{
            opacity: [0.15, 0.3, 0.15],
            scale: [1, 1.01, 1],
          }}
          transition={{
            duration: 2,
            repeat: Number.POSITIVE_INFINITY,
            ease: 'easeInOut',
          }}
          style={{
            filter: 'blur(1px)',
          }}
        />
      </motion.div>
    )}
  </AnimatePresence>
);

// Превью загруженного файла
const AttachmentPreview = ({
  attachment,
  onRemove,
}: {
  attachment: Attachment;
  onRemove: () => void;
}) => {
  const isImage = attachment.contentType?.startsWith('image/');

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative flex h-20 w-20 items-center justify-center rounded-lg border border-border bg-muted overflow-hidden group"
    >
      {isImage ? (
        <img
          src={attachment.url}
          alt={attachment.name || 'attachment'}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-1 p-2">
          <PaperclipIcon className="h-6 w-6 text-muted-foreground" />
          <span className="text-xs text-muted-foreground truncate max-w-full">
            {attachment.name || 'file'}
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={onRemove}
        className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
      >
        <XIcon className="h-3 w-3" />
      </button>
    </motion.div>
  );
};

export interface MultimodalInputV3Props {
  input: string;
  setInput: (value: string) => void;
  isLoading: boolean;
  stop?: () => void;
  handleSubmit: (
    event?: { preventDefault?: () => void },
    options?: {
      experimental_attachments?: Attachment[];
    },
  ) => void;
  attachments: Attachment[];
  setAttachments: (attachments: Attachment[]) => void;
  append?: (
    message: {
      role: 'user';
      content: string;
      experimental_attachments?: Attachment[];
    },
    options?: {
      experimental_attachments?: Attachment[];
    },
  ) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  modelId: LanguageModelKey;
  onModelSwitch?: (modelId: LanguageModelKey) => void;
}

export function MultimodalInputV3({
  input,
  setInput,
  isLoading,
  stop,
  handleSubmit,
  attachments,
  setAttachments,
  className,
  placeholder = 'Введите сообщение...',
  disabled = false,
  modelId,
  onModelSwitch,
}: MultimodalInputV3Props) {
  const [isFocused, setIsFocused] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // File upload hook
  const {
    uploadQueue,
    uploadedFiles,
    uploadFiles,
    cancelUpload,
    clearUploaded,
    isUploading,
  } = useFileUpload({
    onUploadComplete: (file) => {
      safeLog.debug('[MultimodalInputV3] файл загружен', { url: file.url });
      setAttachments([
        ...attachments,
        {
          name: file.name,
          contentType: file.contentType,
          url: file.url,
        },
      ]);
    },
    onUploadError: (fileName, error) => {
      safeLog.error('[MultimodalInputV3] ошибка загрузки файла', {
        fileName,
        error,
      });
    },
    maxFiles: 10,
    maxFileSize: 20 * 1024 * 1024, // 20MB
  });

  // Model switch hook
  const { currentModelId, handleModelSwitch } = useModelSwitch({
    initialModelId: modelId,
    onModelSwitch: (event) => {
      safeLog.info('[MultimodalInputV3] смена модели', event);
      onModelSwitch?.(event.modelId as LanguageModelKey);
    },
  });

  // Cleanup uploaded files when component unmounts
  useEffect(() => {
    return () => {
      clearUploaded();
    };
  }, [clearUploaded]);

  const handleFileSelect = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || files.length === 0) return;

      await uploadFiles(files);

      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [uploadFiles],
  );

  const handleRemoveAttachment = useCallback(
    (index: number) => {
      setAttachments(attachments.filter((_, i) => i !== index));
    },
    [attachments, setAttachments],
  );

  const handleFormSubmit = useCallback(
    (event?: { preventDefault?: () => void }) => {
      if (isLoading || disabled || (!input.trim() && attachments.length === 0))
        return;

      handleSubmit(event, {
        experimental_attachments: attachments,
      });

      // Clear attachments after submit
      setAttachments([]);
    },
    [
      isLoading,
      disabled,
      input,
      attachments,
      handleSubmit,
      setAttachments,
    ],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        handleFormSubmit();
      }
    },
    [handleFormSubmit],
  );

  const showPulsingBorder = isFocused || isUploading || attachments.length > 0;

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleFormSubmit(e);
        }}
        className={cn('relative w-full', className)}
      >
        <div className="relative">
          <PulsingBorder isVisible={showPulsingBorder} />

          <div className="relative rounded-2xl border border-border bg-background shadow-sm transition-all duration-200">
            {/* Attachments preview */}
            <AnimatePresence mode="popLayout">
              {attachments.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-b border-border p-3"
                >
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((attachment, index) => (
                      <AttachmentPreview
                        key={`${attachment.url}-${index}`}
                        attachment={attachment}
                        onRemove={() => handleRemoveAttachment(index)}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input area */}
            <div className="flex items-end gap-2 p-3">
              {/* File upload button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled || isLoading}
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors',
                  'hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed',
                )}
                aria-label="Прикрепить файл"
              >
                <PaperclipIcon className="h-5 w-5 text-muted-foreground" />
              </button>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                accept="image/*,application/pdf,text/plain,text/markdown"
              />

              {/* Text input */}
              <div className="flex-1 min-w-0">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  placeholder={placeholder}
                  disabled={disabled || isLoading}
                  className="resize-none border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[40px] max-h-[200px]"
                  rows={1}
                />
              </div>

              {/* Submit/Stop button */}
              <button
                type="submit"
                disabled={
                  disabled ||
                  (!input.trim() && attachments.length === 0) ||
                  (isLoading && !stop)
                }
                onClick={(e) => {
                  if (isLoading && stop) {
                    e.preventDefault();
                    stop();
                  }
                }}
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors',
                  'bg-primary text-primary-foreground hover:bg-primary/90',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                )}
                aria-label={isLoading ? 'Остановить' : 'Отправить'}
              >
                {isLoading ? (
                  <Loader2Icon className="h-5 w-5 animate-spin" />
                ) : (
                  <SendIcon className="h-5 w-5" />
                )}
              </button>
            </div>

            {/* Model badge */}
            <div className="px-3 pb-2">
              <ModelBadge modelId={currentModelId} animated />
            </div>
          </div>
        </div>
      </form>

      {/* Upload progress (fixed position) */}
      <UploadProgress
        queue={uploadQueue}
        onCancel={cancelUpload}
      />
    </>
  );
}

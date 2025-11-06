import { useState, useRef, useCallback, useEffect } from 'react';
import { safeLog } from '@/lib/utils/safe-logger';

export type UploadQueueItem = {
  id: string;
  name: string;
  progress: number; // 0-100
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
};

export type UploadedFile = {
  url: string;
  name: string;
  contentType: string;
};

export type UseFileUploadOptions = {
  onUploadComplete?: (file: UploadedFile) => void;
  onUploadError?: (fileName: string, error: string) => void;
  maxFiles?: number;
  maxFileSize?: number; // bytes
};

export function useFileUpload(options: UseFileUploadOptions = {}) {
  const { onUploadComplete, onUploadError, maxFiles, maxFileSize } = options;

  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  // Используем ref для отслеживания активных загрузок (для cleanup)
  const activeUploadsRef = useRef<Map<string, AbortController>>(new Map());

  // Cleanup при размонтировании
  useEffect(() => {
    return () => {
      // Отменяем все активные загрузки
      activeUploadsRef.current.forEach((controller) => {
        controller.abort();
      });
      activeUploadsRef.current.clear();
      safeLog.debug('[useFileUpload] cleanup: все загрузки отменены');
    };
  }, []);

  const uploadFile = useCallback(
    async (file: File) => {
      const uploadId = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      // Проверка размера
      if (maxFileSize && file.size > maxFileSize) {
        const error = `Файл слишком большой (макс. ${Math.round(maxFileSize / 1024 / 1024)}MB)`;
        onUploadError?.(file.name, error);
        return;
      }

      // Добавляем в очередь
      const queueItem: UploadQueueItem = {
        id: uploadId,
        name: file.name,
        progress: 0,
        status: 'pending',
      };

      setUploadQueue((prev) => {
        // Проверка лимита файлов
        if (maxFiles && prev.length >= maxFiles) {
          const error = `Достигнут лимит файлов (${maxFiles})`;
          onUploadError?.(file.name, error);
          return prev;
        }
        return [...prev, queueItem];
      });

      safeLog.debug('[uploadFile] начало загрузки', {
        name: file.name,
        size: file.size,
        type: file.type,
        id: uploadId,
      });

      // Создаем AbortController для возможности отмены
      const abortController = new AbortController();
      activeUploadsRef.current.set(uploadId, abortController);

      try {
        // Обновляем статус на uploading
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === uploadId
              ? { ...item, status: 'uploading' as const, progress: 10 }
              : item,
          ),
        );

        const formData = new FormData();
        formData.append('file', file);

        safeLog.debug('[uploadFile] отправка на /api/files/upload');

        const response = await fetch('/api/files/upload', {
          method: 'POST',
          body: formData,
          signal: abortController.signal,
        });

        if (!response.ok) {
          const text = await response.text().catch(() => '<пустой ответ>');
          throw new Error(`Ошибка загрузки: ${response.status} - ${text}`);
        }

        // Обновляем прогресс
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === uploadId ? { ...item, progress: 90 } : item,
          ),
        );

        const json = await response.json();

        const uploadedFile: UploadedFile = {
          url: json?.url ?? json?.pathname ?? '',
          name: json?.pathname ?? file.name,
          contentType: json?.contentType ?? file.type,
        };

        // Добавляем в список загруженных
        setUploadedFiles((prev) => [...prev, uploadedFile]);

        // Обновляем статус на completed
        setUploadQueue((prev) =>
          prev.map((item) =>
            item.id === uploadId
              ? { ...item, status: 'completed' as const, progress: 100 }
              : item,
          ),
        );

        safeLog.info('[uploadFile] загрузка завершена', {
          name: file.name,
          url: uploadedFile.url,
        });

        onUploadComplete?.(uploadedFile);

        // Удаляем из очереди через 2 секунды
        setTimeout(() => {
          setUploadQueue((prev) => prev.filter((item) => item.id !== uploadId));
          activeUploadsRef.current.delete(uploadId);
        }, 2000);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          safeLog.debug('[uploadFile] загрузка отменена', { name: file.name });
          setUploadQueue((prev) => prev.filter((item) => item.id !== uploadId));
        } else {
          const errorMessage =
            error instanceof Error ? error.message : 'Неизвестная ошибка';

          safeLog.error('[uploadFile] ошибка загрузки', {
            name: file.name,
            error: errorMessage,
          });

          setUploadQueue((prev) =>
            prev.map((item) =>
              item.id === uploadId
                ? {
                    ...item,
                    status: 'error' as const,
                    error: errorMessage,
                  }
                : item,
            ),
          );

          onUploadError?.(file.name, errorMessage);

          // Удаляем из очереди через 5 секунд
          setTimeout(() => {
            setUploadQueue((prev) =>
              prev.filter((item) => item.id !== uploadId),
            );
            activeUploadsRef.current.delete(uploadId);
          }, 5000);
        }
      }
    },
    [maxFiles, maxFileSize, onUploadComplete, onUploadError],
  );

  const uploadFiles = useCallback(
    async (files: File[] | FileList) => {
      const filesArray = Array.from(files);
      safeLog.debug('[uploadFiles] загрузка файлов', {
        count: filesArray.length,
      });

      // Загружаем параллельно
      await Promise.all(filesArray.map((file) => uploadFile(file)));
    },
    [uploadFile],
  );

  const cancelUpload = useCallback((uploadId: string) => {
    const controller = activeUploadsRef.current.get(uploadId);
    if (controller) {
      controller.abort();
      activeUploadsRef.current.delete(uploadId);
      safeLog.debug('[cancelUpload] отменена загрузка', { uploadId });
    }
  }, []);

  const clearUploaded = useCallback(() => {
    setUploadedFiles([]);
    safeLog.debug('[clearUploaded] список загруженных очищен');
  }, []);

  return {
    uploadQueue,
    uploadedFiles,
    uploadFile,
    uploadFiles,
    cancelUpload,
    clearUploaded,
    isUploading: uploadQueue.some((item) => item.status === 'uploading'),
  };
}

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ImportChatDialogProps {
  onImportComplete: () => void;
}

export function ImportChatDialog({ onImportComplete }: ImportChatDialogProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [contactName, setContactName] = useState('');
  const [telegramId, setTelegramId] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      if (
        droppedFile.type === 'application/json' ||
        droppedFile.name.endsWith('.json')
      ) {
        setFile(droppedFile);
        setError(null);
      } else {
        setError('Пожалуйста, загрузите JSON файл');
      }
    }
  };

  const handleImport = async () => {
    if (!(file && telegramId)) {
      setError('Выберите файл и укажите Telegram ID');
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('contactName', contactName);
      formData.append('telegramId', telegramId);

      const response = await fetch('/api/inbox/import-chat', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Ошибка импорта');
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        setOpen(false);
        onImportComplete();
        // Сброс формы
        setFile(null);
        setContactName('');
        setTelegramId('');
        setSuccess(false);
      }, 1500);
    } catch (_err) {
      setError('Ошибка сети');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="shadow-sm border-border/50 hover:border-blue-500/40 hover:bg-blue-500/10 transition-all"
        >
          <Upload className="w-4 h-4 mr-2" />
          Импорт чата
        </Button>
      </DialogTrigger>
      <DialogContent className="shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Импорт истории чата из Telegram
          </DialogTitle>
          <DialogDescription>
            Загрузите JSON файл экспорта чата из Telegram
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="file">JSON файл</Label>

            {/* Drag & Drop зона */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`
                border-2 border-dashed rounded-lg p-8 text-center transition-colors
                ${isDragging ? 'border-primary bg-primary/5' : 'border-border'}
                ${isImporting || success ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-primary/50'}
              `}
            >
              {file ? (
                <div className="space-y-2">
                  <Upload className="w-8 h-8 mx-auto text-green-600" />
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFile(null)}
                    disabled={isImporting || success}
                  >
                    Удалить
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-medium">
                    Перетащите JSON файл сюда
                  </p>
                  <p className="text-xs text-muted-foreground">
                    или нажмите для выбора
                  </p>
                </div>
              )}

              <Input
                id="file"
                type="file"
                accept=".json"
                onChange={handleFileChange}
                disabled={isImporting || success}
                className="hidden"
                onClick={(_e) => {
                  if (!file) {
                    // Клик по зоне открывает диалог выбора файла
                  }
                }}
              />
            </div>

            {/* Скрытый input для клика по зоне */}
            <label
              htmlFor="file"
              className={`block ${file ? 'hidden' : ''} ${isImporting || success ? 'pointer-events-none' : ''}`}
              style={{
                marginTop: '-100px',
                height: '100px',
                cursor: 'pointer',
              }}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="telegramId">
              Telegram ID контакта <span className="text-destructive">*</span>
            </Label>
            <Input
              id="telegramId"
              type="text"
              placeholder="123456789"
              value={telegramId}
              onChange={(e) => setTelegramId(e.target.value)}
              disabled={isImporting || success}
            />
            <p className="text-xs text-muted-foreground">
              Числовой ID пользователя в Telegram
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contactName">Имя контакта (опционально)</Label>
            <Input
              id="contactName"
              type="text"
              placeholder="Иван Иванов"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              disabled={isImporting || success}
            />
          </div>

          {error && <div className="text-sm text-destructive">{error}</div>}

          {success && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="w-4 h-4" />
              <span>Чат импортирован!</span>
            </div>
          )}

          <Button
            onClick={handleImport}
            disabled={!(file && telegramId) || isImporting || success}
            className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-md"
          >
            {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {success ? 'Готово' : isImporting ? 'Импорт...' : 'Импортировать'}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground space-y-2 border-t pt-4">
          <p className="font-medium">Как получить Telegram ID:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Перешлите сообщение от контакта боту @userinfobot</li>
            <li>Бот покажет ID пользователя</li>
            <li>Скопируйте числовой ID</li>
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  );
}

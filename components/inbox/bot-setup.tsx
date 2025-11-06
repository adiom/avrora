'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

interface BotSetupProps {
  onConfigured: () => void;
}

export function BotSetup({ onConfigured }: BotSetupProps) {
  const [botToken, setBotToken] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleVerifyAndSave = async () => {
    if (!botToken.trim()) {
      setError('Введите токен бота');
      return;
    }

    setIsVerifying(true);
    setError(null);

    try {
      const response = await fetch('/api/inbox/configure-bot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ botToken }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Ошибка при настройке бота');
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        onConfigured();
      }, 1500);
    } catch (_err) {
      setError('Ошибка сети. Проверьте подключение.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-background via-muted/10 to-background">
      <Card className="w-full max-w-md shadow-2xl border-border/50">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Настройка Telegram-бота
          </CardTitle>
          <CardDescription>
            Подключите своего бота для работы с входящими сообщениями
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="botToken">Токен бота</Label>
            <Input
              id="botToken"
              type="password"
              placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              disabled={isVerifying || success}
            />
            <p className="text-xs text-muted-foreground">
              Получите токен у{' '}
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                @BotFather
              </a>
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="w-4 h-4" />
              <span>Бот успешно настроен!</span>
            </div>
          )}

          <div className="space-y-2">
            <Button
              onClick={handleVerifyAndSave}
              disabled={isVerifying || success || !botToken.trim()}
              className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-md"
            >
              {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {success
                ? 'Готово'
                : isVerifying
                  ? 'Проверка...'
                  : 'Подключить бота'}
            </Button>
          </div>

          <div className="pt-4 space-y-2 text-sm text-muted-foreground border-t">
            <p className="font-medium">Инструкция:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Откройте @BotFather в Telegram</li>
              <li>Создайте нового бота командой /newbot</li>
              <li>Скопируйте токен и вставьте выше</li>
              <li>Бот автоматически настроится</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

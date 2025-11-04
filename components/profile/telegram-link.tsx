'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Copy, Check, Link, X, Unlink } from 'lucide-react';

interface TelegramLinkProps {
  telegramId?: string;
}

export function TelegramLink({ telegramId }: TelegramLinkProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generateToken = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/telegram/link-token', {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        setToken(data.token);
      } else {
        console.error('Ошибка генерации токена');
      }
    } catch (error) {
      console.error('Ошибка:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToken = async () => {
    if (token) {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const clearToken = () => {
    setToken(null);
    setCopied(false);
  };

  const unlinkTelegram = async () => {
    setIsUnlinking(true);
    try {
      const response = await fetch('/api/telegram/unlink', {
        method: 'POST',
      });

      if (response.ok) {
        // Перезагружаем страницу для обновления состояния
        window.location.reload();
      } else {
        console.error('Ошибка отвязки Telegram');
      }
    } catch (error) {
      console.error('Ошибка:', error);
    } finally {
      setIsUnlinking(false);
    }
  };

  if (telegramId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link className="h-5 w-5" />
            Telegram
          </CardTitle>
          <CardDescription>
            Ваш Telegram аккаунт привязан к профилю
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="bg-green-100 text-green-800"
              >
                Привязан
              </Badge>
              <span className="text-sm text-muted-foreground">
                Ваш аккаунт успешно привязан к Telegram
              </span>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Telegram ID</p>
                  <p className="text-sm text-muted-foreground font-mono">
                    {telegramId}
                  </p>
                </div>
                <Button
                  onClick={() => navigator.clipboard.writeText(telegramId)}
                  variant="outline"
                  size="sm"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Теперь вы можете использовать бота для общения с Avrora
            </p>
            <div className="pt-2">
              <Button
                onClick={unlinkTelegram}
                disabled={isUnlinking}
                variant="outline"
                size="sm"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Unlink className="h-4 w-4 mr-2" />
                {isUnlinking ? 'Отвязка...' : 'Отвязать Telegram'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link className="h-5 w-5" />
          Привязка Telegram
        </CardTitle>
        <CardDescription>
          Привяжите свой Telegram аккаунт для использования бота
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!token ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Нажмите кнопку ниже, чтобы получить токен для привязки аккаунта
            </p>
            <Button
              onClick={generateToken}
              disabled={isGenerating}
              className="w-full"
            >
              {isGenerating ? 'Генерация токена...' : 'Получить токен привязки'}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm font-mono break-all">{token}</p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={copyToken}
                variant="outline"
                size="sm"
                className="flex-1"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Скопировано
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Копировать
                  </>
                )}
              </Button>
              <Button onClick={clearToken} variant="outline" size="sm">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>1. Скопируйте токен выше</p>
              <p>2. Откройте Telegram бота</p>
              <p>
                3. Используйте команду:{' '}
                <code className="bg-muted px-1 rounded">/link {token}</code>
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

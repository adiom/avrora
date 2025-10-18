'use client';

import { useState, useEffect, startTransition } from 'react';
import { useActionState } from 'react';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle2, XCircle, Database, Zap } from 'lucide-react';
import {
  saveConfiguration,
  runMigrations,
  completeSetup,
  generateNewAuthSecret,
  getCurrentConfig,
} from './actions';
import type { SetupActionState } from './actions';

export default function SetupPage() {
  const [currentStep, setCurrentStep] = useState<
    'config' | 'migrate' | 'complete'
  >('config');
  const [postgresUrl, setPostgresUrl] = useState(
    'postgres://postgres:122887@localhost:5432/AI',
  );
  const [redisUrl, setRedisUrl] = useState('redis://localhost:6379');
  const [authSecret, setAuthSecret] = useState('');
  const [openrouterApiKey, setOpenrouterApiKey] = useState(
    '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',
  );
  const [isGeneratingSecret, setIsGeneratingSecret] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [confirmedDataLoss, setConfirmedDataLoss] = useState(false);

  const [saveState, saveConfigAction] = useActionState(saveConfiguration, {
    status: 'idle',
  } as SetupActionState);

  const [migrateState, migrateAction] = useActionState(runMigrations, {
    status: 'idle',
  } as SetupActionState);

  const [completeState, completeAction] = useActionState(completeSetup, {
    status: 'idle',
  } as SetupActionState);

  // Загружаем текущую конфигурацию при монтировании
  useEffect(() => {
    getCurrentConfig().then((config) => {
      if (config.postgresUrl) setPostgresUrl(config.postgresUrl);
      if (config.redisUrl) setRedisUrl(config.redisUrl);
      if (config.authSecret) setAuthSecret(config.authSecret);
      if (config.openrouterApiKey) setOpenrouterApiKey(config.openrouterApiKey);
    });
  }, []);

  // Отслеживаем изменения состояния сохранения
  useEffect(() => {
    if (saveState.status === 'success') {
      setCurrentStep('migrate');
    }
  }, [saveState.status]);

  // Отслеживаем изменения состояния миграций
  useEffect(() => {
    if (migrateState.status === 'success') {
      setCurrentStep('complete');
    }
  }, [migrateState.status]);

  // Отслеживаем изменения состояния завершения
  useEffect(() => {
    if (completeState.status === 'success') {
      // Перенаправляем на главную страницу
      window.location.href = '/';
    }
  }, [completeState.status]);

  const handleGenerateSecret = async () => {
    setIsGeneratingSecret(true);
    try {
      const newSecret = await generateNewAuthSecret();
      setAuthSecret(newSecret);
    } finally {
      setIsGeneratingSecret(false);
    }
  };

  const handleSaveConfig = async (formData: FormData) => {
    // Показываем предупреждение только если это не первая настройка
    // (когда нет сохраненного AUTH_SECRET в БД)
    const hasExistingConfig = authSecret && !authSecret.startsWith('temp-');
    if (hasExistingConfig && !confirmedDataLoss) {
      setShowWarning(true);
      return;
    }

    await saveConfigAction(formData);
  };

  const handleConfirmDataLoss = () => {
    setConfirmedDataLoss(true);
    setShowWarning(false);
    // Автоматически сохраняем конфигурацию после подтверждения
    const formData = new FormData();
    formData.append('postgresUrl', postgresUrl);
    formData.append('redisUrl', redisUrl);
    formData.append('authSecret', authSecret);
    formData.append('openrouterApiKey', openrouterApiKey);

    // Вызываем saveConfigAction напрямую
    saveConfigAction(formData);
  };

  const handleRunMigrations = () => {
    startTransition(() => {
      migrateAction();
    });
  };

  const handleComplete = () => {
    startTransition(() => {
      completeAction();
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Логотип и заголовок */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full mb-4">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Настройка Авроры
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Добро пожаловать! Давайте настроим вашу систему
          </p>
        </div>

        {/* Индикатор прогресса */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-4">
            <div
              className={`flex items-center ${currentStep === 'config' ? 'text-blue-600' : 'text-gray-400'}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  currentStep === 'config'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 dark:bg-gray-700'
                }`}
              >
                1
              </div>
              <span className="ml-2 text-sm font-medium">Конфигурация</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300 dark:bg-gray-600" />
            <div
              className={`flex items-center ${currentStep === 'migrate' ? 'text-blue-600' : 'text-gray-400'}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  currentStep === 'migrate'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 dark:bg-gray-700'
                }`}
              >
                2
              </div>
              <span className="ml-2 text-sm font-medium">Миграции</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300 dark:bg-gray-600" />
            <div
              className={`flex items-center ${currentStep === 'complete' ? 'text-blue-600' : 'text-gray-400'}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  currentStep === 'complete'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 dark:bg-gray-700'
                }`}
              >
                3
              </div>
              <span className="ml-2 text-sm font-medium">Готово</span>
            </div>
          </div>
        </div>

        {/* Предупреждение о стирании данных */}
        {showWarning && authSecret && !authSecret.startsWith('temp-') && (
          <Card className="mb-6 border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950">
            <CardHeader>
              <CardTitle className="flex items-center text-orange-800 dark:text-orange-200">
                <XCircle className="w-5 h-5 mr-2" />
                ⚠️ Внимание! Стирание данных
              </CardTitle>
              <CardDescription className="text-orange-700 dark:text-orange-300">
                База данных уже содержит данные. При настройке системы все
                существующие данные будут удалены.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm text-orange-700 dark:text-orange-300">
                <p className="font-medium mb-2">Будут удалены:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Все пользователи и их профили</li>
                  <li>Все чаты и сообщения</li>
                  <li>Все документы и артефакты</li>
                  <li>Все настройки и конфигурации</li>
                </ul>
              </div>
              <div className="flex space-x-3">
                <Button
                  onClick={handleConfirmDataLoss}
                  variant="destructive"
                  className="flex-1"
                >
                  Понял, продолжить настройку
                </Button>
                <Button
                  onClick={() => setShowWarning(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Отмена
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Шаг 1: Конфигурация */}
        {currentStep === 'config' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="w-5 h-5 mr-2" />
                Настройка базы данных
              </CardTitle>
              <CardDescription>
                Введите параметры подключения к PostgreSQL, Redis и API ключи
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={handleSaveConfig} className="space-y-6">
                {/* PostgreSQL URL */}
                <div className="space-y-2">
                  <Label htmlFor="postgresUrl">
                    URL подключения к PostgreSQL
                  </Label>
                  <Input
                    id="postgresUrl"
                    name="postgresUrl"
                    type="text"
                    placeholder="postgres://postgres:122887@localhost:5432/AI"
                    value={postgresUrl}
                    onChange={(e) => setPostgresUrl(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Формат: postgres://postgres:122887@localhost:5432/AI
                  </p>
                </div>

                {/* Redis URL */}
                <div className="space-y-2">
                  <Label htmlFor="redisUrl">URL подключения к Redis</Label>
                  <Input
                    id="redisUrl"
                    name="redisUrl"
                    type="text"
                    placeholder="redis://localhost:6379"
                    value={redisUrl}
                    onChange={(e) => setRedisUrl(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Формат: redis://localhost:6379 или redis://localhost:6379
                  </p>
                </div>

                {/* AUTH_SECRET */}
                <div className="space-y-2">
                  <Label htmlFor="authSecret">AUTH_SECRET</Label>
                  <div className="flex space-x-2">
                    <Input
                      id="authSecret"
                      name="authSecret"
                      type="text"
                      placeholder="Сгенерируйте секретный ключ"
                      value={authSecret}
                      onChange={(e) => setAuthSecret(e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleGenerateSecret}
                      disabled={isGeneratingSecret}
                    >
                      {isGeneratingSecret ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        'Сгенерировать'
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Секретный ключ для аутентификации пользователей
                  </p>
                </div>

                {/* OPENROUTER_API_KEY */}
                <div className="space-y-2">
                  <Label htmlFor="openrouterApiKey">OpenRouter API Key</Label>
                  <Input
                    id="openrouterApiKey"
                    name="openrouterApiKey"
                    type="password"
                    placeholder="Введите ваш API ключ OpenRouter"
                    value={openrouterApiKey}
                    onChange={(e) => setOpenrouterApiKey(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Получите ключ на{' '}
                    <a
                      href="https://openrouter.ai/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      openrouter.ai
                    </a>{' '}
                    |
                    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
                  </p>
                </div>

                {/* Ошибки сохранения */}
                {saveState.status === 'error' && (
                  <Alert variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertDescription>{saveState.message}</AlertDescription>
                  </Alert>
                )}

                {/* Кнопка сохранения */}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    saveState.status === 'loading' ||
                    (showWarning && !confirmedDataLoss)
                  }
                >
                  {saveState.status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Сохранение...
                    </>
                  ) : showWarning && !confirmedDataLoss ? (
                    'Подтвердите стирание данных выше'
                  ) : (
                    'Сохранить конфигурацию'
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Шаг 2: Миграции */}
        {currentStep === 'migrate' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="w-5 h-5 mr-2" />
                Выполнение миграций
              </CardTitle>
              <CardDescription>
                Создание таблиц и настройка базы данных
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {migrateState.status === 'error' && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>{migrateState.message}</AlertDescription>
                </Alert>
              )}

              {migrateState.status === 'success' ? (
                <div className="flex items-center text-green-600">
                  <CheckCircle2 className="w-5 h-5 mr-2" />
                  <span>Миграции успешно выполнены!</span>
                </div>
              ) : (
                <Button
                  onClick={handleRunMigrations}
                  className="w-full"
                  disabled={migrateState.status === 'loading'}
                >
                  {migrateState.status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Выполнение миграций...
                    </>
                  ) : (
                    'Запустить миграции'
                  )}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Шаг 3: Завершение */}
        {currentStep === 'complete' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <CheckCircle2 className="w-5 h-5 mr-2 text-green-600" />
                Настройка завершена!
              </CardTitle>
              <CardDescription>Аврора готова к работе</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center py-8">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Отлично!</h3>
                <p className="text-muted-foreground mb-6">
                  Система успешно настроена. Теперь вы можете начать
                  использовать Аврору.
                </p>
                <Button onClick={handleComplete} size="lg">
                  Перейти к приложению
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

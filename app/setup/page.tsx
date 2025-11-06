'use client';

import { useState, useEffect, useTransition } from 'react';
import { useActionState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, Database, Loader2, XCircle } from 'lucide-react';
import { saveConfiguration, completeSetup, resetDatabase } from './actions';
import type { SetupActionState } from './actions';

export default function SetupPage() {
  const [currentStep, setCurrentStep] = useState<'config' | 'complete'>(
    'config',
  );
  const [isPending, startTransition] = useTransition();

  const [saveState, saveConfigAction] = useActionState(saveConfiguration, {
    status: 'idle',
  } as SetupActionState);

  const [resetState, resetAction] = useActionState(resetDatabase, {
    status: 'idle',
  } as SetupActionState);

  const [completeState, completeAction] = useActionState(completeSetup, {
    status: 'idle',
  } as SetupActionState);

  // Отслеживаем изменения состояния сохранения
  useEffect(() => {
    if (saveState.status === 'success') {
      setCurrentStep('complete');
    }
  }, [saveState.status]);

  // Отслеживаем успех сброса
  useEffect(() => {
    if (resetState.status === 'success') {
      setCurrentStep('complete');
    }
  }, [resetState.status]);

  // Отслеживаем изменения состояния завершения
  useEffect(() => {
    if (completeState.status === 'success') {
      // Перенаправляем на главную страницу
      window.location.href = '/';
    }
  }, [completeState.status]);

  const handleSaveConfig = () => {
    const formData = new FormData();
    formData.append('postgresUrl', process.env.NEXT_PUBLIC_POSTGRES_URL || '');
    formData.append('redisUrl', process.env.NEXT_PUBLIC_REDIS_URL || '');
    formData.append('authSecret', process.env.NEXT_PUBLIC_AUTH_SECRET || '');
    formData.append(
      'openrouterApiKey',
      process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || '',
    );
    startTransition(() => {
      saveConfigAction(formData);
    });
  };

  const handleResetDB = () => {
    const formData = new FormData();
    formData.append('postgresUrl', process.env.NEXT_PUBLIC_POSTGRES_URL || '');
    resetAction(formData);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          {/* Заголовок */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Настройка Авроры
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-300">
              Добро пожаловать! Давайте настроим вашу систему.
            </p>
          </div>

          {/* Индикатор прогресса */}
          <div className="flex items-center justify-center mb-8">
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    currentStep === 'config'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-300 text-gray-600'
                  }`}
                >
                  {currentStep === 'config' ? (
                    <Database className="w-4 h-4" />
                  ) : (
                    '1'
                  )}
                </div>
                <span className="ml-2 text-sm font-medium">Миграции БД</span>
              </div>
              <div className="w-8 h-px bg-gray-300" />
              <div className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    currentStep === 'complete'
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-300 text-gray-600'
                  }`}
                >
                  {currentStep === 'complete' ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    '2'
                  )}
                </div>
                <span className="ml-2 text-sm font-medium">Готово</span>
              </div>
            </div>
          </div>

          {/* Шаг 1: Миграции БД */}
          {currentStep === 'config' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Database className="w-5 h-5 mr-2" />
                  Настройка базы данных
                </CardTitle>
                <CardDescription>
                  Выполнение миграций для создания таблиц в PostgreSQL
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="text-sm text-muted-foreground">
                    <p className="mb-2">
                      Конфигурация приложения загружается из .env.local
                    </p>
                    <p>Здесь выполняется только настройка базы данных:</p>
                    <ul className="list-disc list-inside mt-2 space-y-1">
                      <li>Создание таблиц через миграции</li>
                      <li>Настройка схемы БД</li>
                      <li>Проверка подключения</li>
                    </ul>
                  </div>

                  {/* Ошибки */}
                  {resetState.status === 'error' && (
                    <Alert variant="destructive">
                      <XCircle className="h-4 w-4" />
                      <AlertDescription>{resetState.message}</AlertDescription>
                    </Alert>
                  )}

                  {saveState.status === 'error' && (
                    <Alert variant="destructive">
                      <XCircle className="h-4 w-4" />
                      <AlertDescription>{saveState.message}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-3">
                    <Button
                      onClick={handleResetDB}
                      className="w-full"
                      variant="destructive"
                      disabled={resetState.status === 'loading'}
                    >
                      {resetState.status === 'loading' ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Сброс и пересоздание...
                        </>
                      ) : (
                        'Создать пустую БД (сброс)'
                      )}
                    </Button>

                    <Button
                      onClick={handleSaveConfig}
                      className="w-full"
                      disabled={saveState.status === 'loading' || isPending}
                    >
                      {saveState.status === 'loading' || isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Выполнение миграций...
                        </>
                      ) : (
                        'Запустить миграции БД'
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Шаг 2: Завершение */}
          {currentStep === 'complete' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-green-600">
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Настройка завершена!
                </CardTitle>
                <CardDescription>Система готова к работе</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="text-sm text-muted-foreground">
                    <p className="mb-2">Все настройки успешно применены:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>База данных настроена</li>
                      <li>Таблицы созданы</li>
                      <li>Система готова к работе</li>
                    </ul>
                  </div>

                  {/* Ошибки завершения */}
                  {completeState.status === 'error' && (
                    <Alert variant="destructive">
                      <XCircle className="h-4 w-4" />
                      <AlertDescription>
                        {completeState.message}
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Кнопка завершения */}
                  <Button
                    onClick={() => completeAction()}
                    className="w-full"
                    disabled={completeState.status === 'loading'}
                  >
                    {completeState.status === 'loading' ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Завершение...
                      </>
                    ) : (
                      'Перейти к приложению'
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

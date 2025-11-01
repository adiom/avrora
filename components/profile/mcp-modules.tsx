'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { McpModuleCard } from './mcp-module-card';
import { addMcpModule, getMcpModules } from '@/app/profile/actions';
import type { McpModule } from '@/lib/types/profile';
import { Plus } from 'lucide-react';

export function McpModules() {
  const [modules, setModules] = useState<McpModule[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const reloadTimer = useRef<NodeJS.Timeout | null>(null);

  const loadModules = async () => {
    try {
      const data = await getMcpModules();
      setModules(data);
      // авто-перезагрузка пока есть pending
      if (data.some(m => m.status === 'pending')) {
        if (reloadTimer.current) clearTimeout(reloadTimer.current);
        reloadTimer.current = setTimeout(() => {
          loadModules();
        }, 4000);
      }
    } catch (error) {
      console.log('toast', { type: 'error', description: 'Ошибка при загрузке модулей' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

  const handleSubmit = async (formData: FormData) => {
    setIsSubmitting(true);
    try {
      const result = await addMcpModule({ status: 'idle' }, formData);
      if (result.status === 'success') {
        console.log('toast', { type: 'success', description: result.message });
        setIsOpen(false);
        loadModules();
      } else {
        console.log('toast', { type: 'error', description: result.message });
      }
    } catch (error) {
      console.log('toast', { type: 'error', description: 'Ошибка при добавлении модуля' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>MCP Модули</CardTitle>
          <CardDescription>Загрузка модулей...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>MCP Модули</CardTitle>
            <CardDescription>
              Подключите внешние модули для расширения функциональности
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Добавить модуль
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form action={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Добавить MCP модуль</DialogTitle>
                  <DialogDescription>
                    Настройте подключение к внешнему MCP серверу
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Название модуля</Label>
                    <Input
                      id="name"
                      name="name"
                      placeholder="Например: GitHub MCP"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">
                      Описание (необязательно)
                    </Label>
                    <Textarea
                      id="description"
                      name="description"
                      placeholder="Краткое описание модуля"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endpoint">Endpoint / STDIO пакет</Label>
                    <Input
                      id="endpoint"
                      name="endpoint"
                      placeholder="https://example.com/mcp или stdio:server-memory"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      HTTP: полный URL. STDIO: префикс stdio: + npm пакет (пример: stdio:modelcontextprotocol/server-memory)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="authToken">
                      Auth Token (необязательно)
                    </Label>
                    <Input
                      id="authToken"
                      name="authToken"
                      type="password"
                      placeholder="Токен авторизации"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                  >
                    Отмена
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Добавление...' : 'Добавить модуль'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {modules.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>Модули не подключены</p>
            <p className="text-sm">
              Добавьте первый MCP модуль для начала работы
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {modules.map((module) => (
              <McpModuleCard
                key={module.id}
                module={module}
                onUpdate={loadModules}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

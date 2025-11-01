'use client';

import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { removeMcpModule, toggleMcpModule } from '@/app/profile/actions';
import type { McpModule } from '@/lib/types/profile';
import { Trash2 } from 'lucide-react';

interface McpModuleCardProps {
  module: McpModule;
  onUpdate: () => void;
}

export function McpModuleCard({ module, onUpdate }: McpModuleCardProps) {
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleToggle = async () => {
    setIsToggling(true);
    try {
      const result = await toggleMcpModule(module.id);
      if (result.status === 'success') {
        console.log('toast', { type: 'success', description: result.message });
        onUpdate();
      } else {
        console.log('toast', { type: 'error', description: result.message });
      }
    } catch (error) {
      console.log('toast', { type: 'error', description: 'Ошибка при обновлении модуля' });
    } finally {
      setIsToggling(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await removeMcpModule(module.id);
      if (result.status === 'success') {
        console.log('toast', { type: 'success', description: result.message });
        onUpdate();
      } else {
        console.log('toast', { type: 'error', description: result.message });
      }
    } catch (error) {
      console.log('toast', { type: 'error', description: 'Ошибка при удалении модуля' });
    } finally {
      setIsDeleting(false);
    }
  };

  const statusVariant: Record<McpModule['status'], string> = {
    pending: 'secondary',
    ready: 'default',
    error: 'destructive',
  };

  return (
    <Card className={!module.enabled ? 'opacity-60' : ''}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              {module.name}
              <Badge variant={statusVariant[module.status]}> {module.status} </Badge>
              <Badge variant="outline">{module.transport}</Badge>
            </CardTitle>
            <Badge variant={module.enabled ? 'default' : 'secondary'}>
              {module.enabled ? 'Активен' : 'Отключён'}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={module.enabled}
              onCheckedChange={handleToggle}
              disabled={isToggling}
            />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Удалить модуль</AlertDialogTitle>
                  <AlertDialogDescription>
                    Удалить модуль "{module.name}"? Действие необратимо.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Отмена</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {isDeleting ? 'Удаление...' : 'Удалить'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        {module.description && (
          <CardDescription>{module.description}</CardDescription>
        )}
        {module.status === 'error' && module.error && (
          <CardDescription className="text-destructive">
            Ошибка: {module.error}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-2 text-sm text-muted-foreground">
          {module.transport === 'http' && module.config.endpoint && (
            <div>
              <strong>Endpoint:</strong> {module.config.endpoint}
            </div>
          )}
          {module.transport === 'stdio' && (
            <div className="space-y-1">
              {module.config.package && (
                <div>
                  <strong>Package:</strong> {module.config.package}
                </div>
              )}
              {typeof module.config.pid === 'number' && (
                <div>
                  <strong>PID:</strong> {module.config.pid}
                </div>
              )}
            </div>
          )}
          {module.config.authToken && (
            <div>
              <strong>Auth:</strong> ••••••••
            </div>
          )}
          <div>
            <strong>Добавлен:</strong>{' '}
            {new Date(module.createdAt).toLocaleDateString('ru')}
          </div>
          {module.tools && module.tools.length > 0 && (
            <div>
              <strong>Tools:</strong> {module.tools.length}
              <div className="flex flex-wrap gap-1 mt-1">
                {module.tools.slice(0, 6).map(t => (
                  <Badge key={t.name} variant="outline" className="max-w-[120px] truncate">
                    {t.name}
                  </Badge>
                ))}
                {module.tools.length > 6 && (
                  <Badge variant="secondary">+{module.tools.length - 6}</Badge>
                )}
              </div>
            </div>
          )}
          {module.status === 'pending' && (
            <div>
              <strong>Handshake:</strong> ожидание...
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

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
import { toast } from '@/components/toast';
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
        toast({ type: 'success', description: result.message });
        onUpdate();
      } else {
        toast({ type: 'error', description: result.message });
      }
    } catch (error) {
      toast({ type: 'error', description: 'Ошибка при обновлении модуля' });
    } finally {
      setIsToggling(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await removeMcpModule(module.id);
      if (result.status === 'success') {
        toast({ type: 'success', description: result.message });
        onUpdate();
      } else {
        toast({ type: 'error', description: result.message });
      }
    } catch (error) {
      toast({ type: 'error', description: 'Ошибка при удалении модуля' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card className={!module.enabled ? 'opacity-60' : ''}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">{module.name}</CardTitle>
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
                    Вы уверены, что хотите удалить модуль "{module.name}"? Это
                    действие нельзя отменить.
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
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-2 text-sm text-muted-foreground">
          <div>
            <strong>Endpoint:</strong> {module.config.endpoint as string}
          </div>
          {module.config.authToken && (
            <div>
              <strong>Auth:</strong> ••••••••
            </div>
          )}
          <div>
            <strong>Добавлен:</strong>{' '}
            {new Date(module.createdAt).toLocaleDateString('ru')}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

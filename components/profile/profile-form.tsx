'use client';

import { useActionState, useEffect } from 'react';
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
import { updateProfile, type ProfileActionState } from '@/app/profile/actions';
import { toast } from '@/components/toast';

interface ProfileFormProps {
  initialName?: string;
  initialEmail: string;
}

export function ProfileForm({ initialName, initialEmail }: ProfileFormProps) {
  const [state, formAction] = useActionState<ProfileActionState, FormData>(
    updateProfile,
    { status: 'idle' },
  );

  useEffect(() => {
    if (state.status === 'success') {
      toast({ type: 'success', description: state.message });
    } else if (state.status === 'error') {
      toast({ type: 'error', description: state.message });
    }
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Персональные данные</CardTitle>
        <CardDescription>
          Управляйте основной информацией вашего аккаунта
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Имя</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Введите ваше имя"
              defaultValue={initialName || ''}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={initialEmail}
              required
            />
            <p className="text-sm text-muted-foreground">
              Email используется для входа в систему
            </p>
          </div>

          <Button type="submit" disabled={state.status !== 'idle'}>
            {state.status === 'idle' ? 'Сохранить изменения' : 'Сохранение...'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

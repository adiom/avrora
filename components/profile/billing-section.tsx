'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { getBillingInfo } from '@/app/profile/actions';
import type { BillingInfo } from '@/lib/types/profile';
import { CreditCard, Zap } from 'lucide-react';

export function BillingSection() {
  const [billingInfo, setBillingInfo] = useState<BillingInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadBillingInfo = async () => {
      try {
        const data = await getBillingInfo();
        setBillingInfo(data);
      } catch (error) {
        console.error('Failed to load billing info:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadBillingInfo();
  }, []);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Биллинг</CardTitle>
          <CardDescription>Загрузка информации...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!billingInfo) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Биллинг</CardTitle>
          <CardDescription>
            Ошибка загрузки информации о биллинге
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const usagePercentage =
    (billingInfo.messagesUsed / billingInfo.messageLimit) * 100;
  const isNearLimit = usagePercentage > 80;

  const getPlanDisplayName = (plan: string) => {
    switch (plan) {
      case 'free':
        return 'Бесплатный';
      case 'pro':
        return 'Pro';
      case 'enterprise':
        return 'Enterprise';
      default:
        return plan;
    }
  };

  const getPlanColor = (plan: string) => {
    switch (plan) {
      case 'free':
        return 'secondary';
      case 'pro':
        return 'default';
      case 'enterprise':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Биллинг и лимиты</CardTitle>
        <CardDescription>
          Управляйте подпиской и отслеживайте использование
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Текущий план */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CreditCard className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="font-medium">Текущий план</p>
              <p className="text-sm text-muted-foreground">
                {getPlanDisplayName(billingInfo.plan)}
              </p>
            </div>
          </div>
          <Badge variant={getPlanColor(billingInfo.plan) as any}>
            {billingInfo.status === 'active' ? 'Активен' : billingInfo.status}
          </Badge>
        </div>

        {/* Использование сообщений */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Сообщения за день</span>
            </div>
            <span
              className={`text-sm ${isNearLimit ? 'text-orange-600' : 'text-muted-foreground'}`}
            >
              {billingInfo.messagesUsed} / {billingInfo.messageLimit}
            </span>
          </div>
          <Progress
            value={usagePercentage}
            className={isNearLimit ? '[&>div]:bg-orange-500' : ''}
          />
          {isNearLimit && (
            <p className="text-sm text-orange-600">
              ⚠️ Вы приближаетесь к лимиту сообщений
            </p>
          )}
        </div>

        {/* Планы */}
        <div className="space-y-4">
          <h4 className="font-medium">Доступные планы</h4>
          <div className="grid gap-3">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium">Pro</p>
                <p className="text-sm text-muted-foreground">
                  2000 сообщений/день • Приоритетная поддержка
                </p>
              </div>
              <Button size="sm" disabled>
                Скоро
              </Button>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium">Enterprise</p>
                <p className="text-sm text-muted-foreground">
                  Безлимит • Персональный менеджер • SLA
                </p>
              </div>
              <Button size="sm" disabled>
                Скоро
              </Button>
            </div>
          </div>
        </div>

        {/* Информация о биллинге */}
        {billingInfo.plan !== 'free' && (
          <div className="pt-4 border-t">
            <p className="text-sm text-muted-foreground">
              Следующее списание: Скоро
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

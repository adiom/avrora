import { Suspense } from 'react';
import { TelegramWebhookCard } from '../components/telegram-webhook-card-new';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Send } from 'lucide-react';

function LoadingSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-60 mt-2" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function WebhooksPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Send className="h-8 w-8" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Telegram Webhooks
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage and monitor Telegram bot integrations
          </p>
        </div>
      </div>

      <Suspense fallback={<LoadingSkeleton />}>
        <TelegramWebhookCard brief={false} />
      </Suspense>
    </div>
  );
}

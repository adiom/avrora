'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Circle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getTelegramWebhookStatus } from '@/lib/telegram'; // Import the utility function
import { Button } from '@/components/ui/button'; // Assuming Button component exists

// Mock function for re-installing webhook
async function reInstallWebhook() {
  // In a real scenario, this would trigger a server action
  // to call the Telegram Bot API's setWebhook method.
  alert('Webhook re-installation initiated (mock action).');
}

export default async function TelegramWebhookCard() {
  const webhookStatus = await getTelegramWebhookStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Telegram Webhook</CardTitle>
        <CardDescription>
          Status and management of the Telegram webhook
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Circle
              size={12}
              className={
                webhookStatus.status === 'Active'
                  ? 'text-green-500 fill-current'
                  : 'text-red-500 fill-current'
              }
            />
            <span>Status</span>
          </div>
          <Badge
            variant={
              webhookStatus.status === 'Active' ? 'default' : 'destructive'
            }
          >
            {webhookStatus.status}
          </Badge>
        </div>
        {webhookStatus.url && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Circle size={12} className="text-blue-500 fill-current" />
              <span>URL</span>
            </div>
            <span className="text-sm text-muted-foreground truncate max-w-[200px]">
              {webhookStatus.url}
            </span>
          </div>
        )}
        {webhookStatus.pendingUpdates !== undefined && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Circle size={12} className="text-yellow-500 fill-current" />
              <span>Pending Updates</span>
            </div>
            <span className="text-sm text-muted-foreground">
              {webhookStatus.pendingUpdates}
            </span>
          </div>
        )}
        {webhookStatus.lastError && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Circle size={12} className="text-orange-500 fill-current" />
              <span>Last Error</span>
            </div>
            <span className="text-sm text-muted-foreground truncate max-w-[200px]">
              {webhookStatus.lastError}
            </span>
          </div>
        )}
        <Button onClick={reInstallWebhook} className="w-full">
          Re-install Webhook
        </Button>
      </CardContent>
    </Card>
  );
}

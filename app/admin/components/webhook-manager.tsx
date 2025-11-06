'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  MoreVertical,
  RefreshCw,
  Trash2,
  Info,
  CheckCircle,
  XCircle,
  Loader2,
} from 'lucide-react';
import {
  reinstallWebhook,
  deleteWebhook,
  getWebhookInfo,
  type WebhookInfo,
} from '@/lib/actions/telegram-webhook';

interface WebhookManagerProps {
  userId: string;
  botUsername?: string;
}

export function WebhookManager({ userId, botUsername }: WebhookManagerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [_action, setAction] = useState<string | null>(null);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [webhookInfo, setWebhookInfo] = useState<WebhookInfo | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const handleReinstall = async () => {
    setIsLoading(true);
    setAction('reinstall');
    setResult(null);

    try {
      const res = await reinstallWebhook(userId);
      setResult(res);
      // Auto-close success message after 3 seconds
      if (res.success) {
        setTimeout(() => setResult(null), 3000);
      }
    } catch (error) {
      setResult({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Failed to reinstall webhook',
      });
    } finally {
      setIsLoading(false);
      setAction(null);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        'Are you sure you want to delete the webhook? The bot will stop receiving messages.',
      )
    ) {
      return;
    }

    setIsLoading(true);
    setAction('delete');
    setResult(null);

    try {
      const res = await deleteWebhook(userId);
      setResult(res);
      // Auto-close success message after 3 seconds
      if (res.success) {
        setTimeout(() => setResult(null), 3000);
      }
    } catch (error) {
      setResult({
        success: false,
        message:
          error instanceof Error ? error.message : 'Failed to delete webhook',
      });
    } finally {
      setIsLoading(false);
      setAction(null);
    }
  };

  const handleGetInfo = async () => {
    setIsLoading(true);
    setAction('info');

    try {
      const info = await getWebhookInfo(userId);
      setWebhookInfo(info);
      setShowInfo(true);
    } catch (_error) {
      setResult({
        success: false,
        message: 'Failed to get webhook info',
      });
    } finally {
      setIsLoading(false);
      setAction(null);
    }
  };

  return (
    <Popover open={showInfo} onOpenChange={setShowInfo}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isLoading}>
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MoreVertical className="h-4 w-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={handleReinstall} disabled={isLoading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Reinstall Webhook
          </DropdownMenuItem>
          <PopoverTrigger asChild>
            <DropdownMenuItem onClick={handleGetInfo} disabled={isLoading}>
              <Info className="mr-2 h-4 w-4" />
              Get Info
            </DropdownMenuItem>
          </PopoverTrigger>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleDelete}
            disabled={isLoading}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Webhook
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Result Alert */}
      {result && (
        <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-2">
          <Alert
            variant={result.success ? 'default' : 'destructive'}
            className="w-96"
          >
            <div className="flex items-start gap-2">
              {result.success ? (
                <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 text-red-500 mt-0.5" />
              )}
              <AlertDescription className="text-sm">
                {result.message}
              </AlertDescription>
            </div>
          </Alert>
        </div>
      )}

      {/* Webhook Info Popover */}
      <PopoverContent className="w-96" align="end">
        {webhookInfo ? (
          <div className="space-y-3">
            <div className="font-medium flex items-center gap-2">
              <Info className="h-4 w-4" />
              Webhook Information
            </div>

            <div className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">URL:</span>
                <p className="text-xs font-mono break-all">
                  {webhookInfo.url || 'Not configured'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-muted-foreground">
                    Pending Updates:
                  </span>
                  <p className="font-medium">
                    {webhookInfo.pending_update_count || 0}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Max Connections:
                  </span>
                  <p className="font-medium">
                    {webhookInfo.max_connections || 40}
                  </p>
                </div>
              </div>

              {webhookInfo.ip_address && (
                <div>
                  <span className="text-muted-foreground">IP Address:</span>
                  <p className="font-mono">{webhookInfo.ip_address}</p>
                </div>
              )}

              {webhookInfo.last_error_message && (
                <Alert variant="destructive" className="mt-2">
                  <AlertDescription className="text-xs">
                    <strong>Last Error:</strong>{' '}
                    {webhookInfo.last_error_message}
                    {webhookInfo.last_error_date && (
                      <span className="block mt-1 text-muted-foreground">
                        {new Date(
                          webhookInfo.last_error_date * 1000,
                        ).toLocaleString()}
                      </span>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {webhookInfo.allowed_updates && (
                <div>
                  <span className="text-muted-foreground">
                    Allowed Updates:
                  </span>
                  <p className="text-xs">
                    {webhookInfo.allowed_updates.join(', ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">
            Loading webhook info...
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

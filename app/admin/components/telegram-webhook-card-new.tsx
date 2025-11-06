import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Send,
  AlertTriangle,
  CheckCircle,
  XCircle,
  MessageSquare,
  Clock,
  Link,
  Bot,
} from 'lucide-react';
import { getWebhooksStatus, type WebhookStatus } from '@/lib/actions/admin';
import { WebhookManager } from './webhook-manager';

function getStatusIcon(status: 'active' | 'inactive' | 'error') {
  switch (status) {
    case 'active':
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'inactive':
      return <Clock className="h-4 w-4 text-yellow-500" />;
    case 'error':
      return <XCircle className="h-4 w-4 text-red-500" />;
  }
}

function getStatusVariant(
  status: 'active' | 'inactive' | 'error',
): 'default' | 'secondary' | 'destructive' {
  switch (status) {
    case 'active':
      return 'default';
    case 'inactive':
      return 'secondary';
    case 'error':
      return 'destructive';
  }
}

function formatDate(date: Date | undefined): string {
  if (!date) {
    return 'Never';
  }
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d ago`;
  }
  if (hours > 0) {
    return `${hours}h ago`;
  }
  const minutes = Math.floor(diff / (1000 * 60));
  return `${minutes}m ago`;
}

interface TelegramWebhookCardProps {
  brief?: boolean;
}

export async function TelegramWebhookCard({
  brief = false,
}: TelegramWebhookCardProps) {
  let webhooks: WebhookStatus[] = [];
  let error = null;

  try {
    webhooks = await getWebhooksStatus();
  } catch (err) {
    error = err instanceof Error ? err.message : 'Failed to load webhooks';
  }

  const activeCount = webhooks.filter((w) => w.status === 'active').length;
  const inactiveCount = webhooks.filter((w) => w.status === 'inactive').length;
  const errorCount = webhooks.filter((w) => w.status === 'error').length;
  const totalMessages = webhooks.reduce((sum, w) => sum + w.messagesCount, 0);

  if (brief) {
    // Brief view for overview tab
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Telegram Webhooks
              </CardTitle>
              <CardDescription>Connected Telegram bots</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-2xl font-bold">{webhooks.length}</p>
              <p className="text-xs text-muted-foreground">Total Bots</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{activeCount}</p>
              <p className="text-xs text-muted-foreground">Active</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{totalMessages}</p>
              <p className="text-xs text-muted-foreground">Total Messages</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{errorCount}</p>
              <p className="text-xs text-muted-foreground">Errors</p>
            </div>
          </div>

          {webhooks.length > 0 && (
            <div className="space-y-2 pt-2 border-t">
              {webhooks.slice(0, 3).map((webhook) => (
                <div
                  key={webhook.userId}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    {getStatusIcon(webhook.status)}
                    <span className="text-sm font-medium">
                      {webhook.botUsername
                        ? `@${webhook.botUsername}`
                        : 'Unknown Bot'}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {webhook.messagesCount} msgs
                  </span>
                </div>
              ))}
              {webhooks.length > 3 && (
                <p className="text-xs text-muted-foreground text-center pt-2">
                  +{webhooks.length - 3} more bots
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Full view for webhooks tab
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Telegram Webhooks
            </CardTitle>
            <CardDescription>
              Manage and monitor Telegram bot integrations
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {webhooks.length === 0 ? (
          <div className="text-center py-8">
            <Bot className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              No Telegram bots connected yet
            </p>
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bot</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Messages</TableHead>
                  <TableHead>Last Activity</TableHead>
                  <TableHead>Webhook URL</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {webhooks.map((webhook) => (
                  <TableRow key={webhook.userId}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Bot className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">
                            {webhook.botUsername
                              ? `@${webhook.botUsername}`
                              : 'Bot'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            User: {webhook.userId.slice(0, 8)}...
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(webhook.status)}
                        <Badge variant={getStatusVariant(webhook.status)}>
                          {webhook.status}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">{webhook.messagesCount}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {formatDate(webhook.lastActivity)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {webhook.url ? (
                        <div className="flex items-center gap-1">
                          <Link className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                            {webhook.url}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Not configured
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <WebhookManager
                        userId={webhook.userId}
                        botUsername={webhook.botUsername}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {webhooks.length > 0 && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-green-600">
                  Active Bots
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-xs text-muted-foreground">
                  Receiving messages
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-yellow-600">
                  Inactive Bots
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{inactiveCount}</p>
                <p className="text-xs text-muted-foreground">
                  No recent activity
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-red-600">
                  Failed Webhooks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{errorCount}</p>
                <p className="text-xs text-muted-foreground">Need attention</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Show errors if any */}
        {webhooks.filter((w) => w.lastError).length > 0 && (
          <Alert variant="destructive" className="mt-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <p className="font-medium mb-2">Webhook Errors:</p>
              <ul className="text-sm space-y-1">
                {webhooks
                  .filter((w) => w.lastError)
                  .map((webhook) => (
                    <li key={webhook.userId}>
                      <strong>{webhook.botUsername || 'Unknown Bot'}:</strong>{' '}
                      {webhook.lastError}
                    </li>
                  ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

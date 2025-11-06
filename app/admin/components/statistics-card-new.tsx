import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Users,
  MessageSquare,
  BarChart3,
  Activity,
  Calendar,
  Clock,
  Brain,
  AlertTriangle,
  ArrowUp,
} from 'lucide-react';
import { getStatistics, type Statistics } from '@/lib/actions/admin';

interface StatisticsCardProps {
  period: 'day' | 'week' | 'month';
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
}

function getPeriodLabel(period: 'day' | 'week' | 'month'): string {
  switch (period) {
    case 'day':
      return 'Last 24 Hours';
    case 'week':
      return 'Last 7 Days';
    case 'month':
      return 'Last 30 Days';
  }
}

function getPeriodIcon(period: 'day' | 'week' | 'month') {
  switch (period) {
    case 'day':
      return <Clock className="h-4 w-4" />;
    case 'week':
      return <Calendar className="h-4 w-4" />;
    case 'month':
      return <BarChart3 className="h-4 w-4" />;
  }
}

export async function StatisticsCard({ period }: StatisticsCardProps) {
  let stats: Statistics | null = null;
  let error = null;

  try {
    stats = await getStatistics(period);
  } catch (err) {
    error = err instanceof Error ? err.message : 'Failed to load statistics';
  }

  if (error || !stats) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error || 'No data available'}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const activeUserPercentage =
    stats.users.total > 0
      ? Math.round((stats.users.active24h / stats.users.total) * 100)
      : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Statistics
            </CardTitle>
            <CardDescription className="flex items-center gap-1 mt-1">
              {getPeriodIcon(period)}
              {getPeriodLabel(period)}
            </CardDescription>
          </div>
          <Badge variant="outline">{period.toUpperCase()}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Users Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Users
            </h3>
            <span className="text-2xl font-bold">
              {formatNumber(stats.users.total)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Active (24h)</p>
              <p className="text-lg font-semibold flex items-center gap-1">
                {formatNumber(stats.users.active24h)}
                <span className="text-xs text-muted-foreground">
                  ({activeUserPercentage}%)
                </span>
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Active (7d)</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.users.active7d)}
              </p>
            </div>
          </div>
          <Progress value={activeUserPercentage} className="h-2" />
        </div>

        {/* Chats Section */}
        <div className="space-y-3 pt-3 border-t">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Chats
            </h3>
            <span className="text-2xl font-bold">
              {formatNumber(stats.chats.total)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Today</p>
              <p className="text-lg font-semibold flex items-center gap-1">
                {formatNumber(stats.chats.today)}
                {stats.chats.today > 10 && (
                  <ArrowUp className="h-3 w-3 text-green-500" />
                )}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Avg Messages</p>
              <p className="text-lg font-semibold">
                {stats.chats.avgMessagesPerChat}
              </p>
            </div>
          </div>
        </div>

        {/* Messages Section */}
        <div className="space-y-3 pt-3 border-t">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Messages
            </h3>
            <span className="text-2xl font-bold">
              {formatNumber(stats.messages.total)}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Today</p>
              <p className="text-sm font-medium">
                {formatNumber(stats.messages.today)}
              </p>
            </div>
            {Object.entries(stats.messages.byModel).length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">By Model:</p>
                {Object.entries(stats.messages.byModel).map(
                  ([model, count]) => (
                    <div
                      key={model}
                      className="flex items-center justify-between pl-2"
                    >
                      <p className="text-xs">{model}</p>
                      <p className="text-xs font-medium">
                        {formatNumber(count)}
                      </p>
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </div>

        {/* Inbox Section */}
        <div className="space-y-3 pt-3 border-t">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Inbox (Telegram)
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Contacts</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.inbox.totalContacts)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Messages</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.inbox.totalMessages)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Active</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.inbox.activeChats)}
              </p>
            </div>
          </div>
        </div>

        {/* Avrora Section */}
        <div className="space-y-3 pt-3 border-t">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Avrora AI
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Memories</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.avrora.memories)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Interests</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.avrora.interests)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Reflections</p>
              <p className="text-lg font-semibold">
                {formatNumber(stats.avrora.reflections)}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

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
  Server,
  Database,
  HardDrive,
  Activity,
  MemoryStick,
  AlertTriangle,
} from 'lucide-react';
import { getSystemStatus } from '@/lib/actions/admin';

function getStatusColor(status: 'operational' | 'degraded' | 'error') {
  switch (status) {
    case 'operational':
      return 'text-green-500';
    case 'degraded':
      return 'text-yellow-500';
    case 'error':
      return 'text-red-500';
  }
}

function getStatusVariant(
  status: 'operational' | 'degraded' | 'error',
): 'default' | 'secondary' | 'destructive' {
  switch (status) {
    case 'operational':
      return 'default';
    case 'degraded':
      return 'secondary';
    case 'error':
      return 'destructive';
  }
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

type SystemStatus = {
  server: 'operational' | 'degraded' | 'error';
  database: 'operational' | 'degraded' | 'error';
  storage: 'operational' | 'degraded' | 'error';
  uptime: number;
  memory: { used: number; total: number; percentage: number };
};

export async function SystemStatusCard() {
  let status: SystemStatus;
  let error: string | null = null;

  try {
    status = await getSystemStatus();
  } catch (err) {
    error = err instanceof Error ? err.message : 'Failed to load system status';
    // Provide default status on error
    status = {
      server: 'error' as const,
      database: 'error' as const,
      storage: 'error' as const,
      uptime: 0,
      memory: { used: 0, total: 0, percentage: 0 },
    };
  }

  const allOperational =
    status.server === 'operational' &&
    status.database === 'operational' &&
    status.storage === 'operational';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              System Status
            </CardTitle>
            <CardDescription>
              Overall health of application components
            </CardDescription>
          </div>
          {allOperational && (
            <Badge variant="default" className="h-6">
              All Systems Operational
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Server Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg bg-muted ${getStatusColor(status.server)}`}
            >
              <Server className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Server</p>
              <p className="text-xs text-muted-foreground">
                Uptime: {formatUptime(status.uptime)}
              </p>
            </div>
          </div>
          <Badge variant={getStatusVariant(status.server)}>
            {status.server}
          </Badge>
        </div>

        {/* Database Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg bg-muted ${getStatusColor(status.database)}`}
            >
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Database</p>
              <p className="text-xs text-muted-foreground">
                PostgreSQL (Vercel)
              </p>
            </div>
          </div>
          <Badge variant={getStatusVariant(status.database)}>
            {status.database}
          </Badge>
        </div>

        {/* Storage Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg bg-muted ${getStatusColor(status.storage)}`}
            >
              <HardDrive className="h-4 w-4" />
            </div>
            <div>
              <p className="font-medium">Storage</p>
              <p className="text-xs text-muted-foreground">Vercel Blob</p>
            </div>
          </div>
          <Badge variant={getStatusVariant(status.storage)}>
            {status.storage}
          </Badge>
        </div>

        {/* Memory Usage */}
        <div className="space-y-2 pt-2 border-t">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MemoryStick className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Memory Usage</span>
            </div>
            <span className="text-sm text-muted-foreground">
              {status.memory.used}MB / {status.memory.total}MB
            </span>
          </div>
          <Progress value={status.memory.percentage} className="h-2" />
          <p className="text-xs text-muted-foreground text-right">
            {status.memory.percentage}% used
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

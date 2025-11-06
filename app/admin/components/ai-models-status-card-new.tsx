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
import { Bot, Zap, AlertTriangle, Clock, Check, X } from 'lucide-react';
import { getModelsStatus, type ModelStatus } from '@/lib/actions/admin';
import { ModelStatusRefresher } from './model-status-refresher';

function getStatusIcon(status: 'operational' | 'degraded' | 'error') {
  switch (status) {
    case 'operational':
      return <Check className="h-4 w-4 text-green-500" />;
    case 'degraded':
      return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
    case 'error':
      return <X className="h-4 w-4 text-red-500" />;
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

function formatModelName(name: string): string {
  return name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

interface AiModelsStatusCardProps {
  brief?: boolean;
}

export async function AiModelsStatusCard({
  brief = false,
}: AiModelsStatusCardProps) {
  let models: ModelStatus[] = [];
  let error = null;

  try {
    models = await getModelsStatus();
  } catch (err) {
    error = err instanceof Error ? err.message : 'Failed to load models status';
  }

  const operationalCount = models.filter(
    (m) => m.status === 'operational',
  ).length;
  const degradedCount = models.filter((m) => m.status === 'degraded').length;
  const errorCount = models.filter((m) => m.status === 'error').length;

  if (brief) {
    // Brief view for overview tab
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                AI Models
              </CardTitle>
              <CardDescription>Status of language models</CardDescription>
            </div>
            <ModelStatusRefresher />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-500">
                {operationalCount}
              </p>
              <p className="text-xs text-muted-foreground">Operational</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-500">
                {degradedCount}
              </p>
              <p className="text-xs text-muted-foreground">Degraded</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-500">{errorCount}</p>
              <p className="text-xs text-muted-foreground">Error</p>
            </div>
          </div>

          <div className="space-y-2">
            {models.slice(0, 4).map((model) => (
              <div
                key={model.name}
                className="flex items-center justify-between py-2"
              >
                <div className="flex items-center gap-2">
                  {getStatusIcon(model.status)}
                  <span className="text-sm font-medium">
                    {formatModelName(model.name)}
                  </span>
                </div>
                {model.ping && (
                  <span className="text-xs text-muted-foreground">
                    {model.ping}ms
                  </span>
                )}
              </div>
            ))}
            {models.length > 4 && (
              <p className="text-xs text-muted-foreground text-center pt-2">
                +{models.length - 4} more models
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Full view for models tab
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              AI Models Status
            </CardTitle>
            <CardDescription>
              Monitor and test language models from different providers
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <ModelStatusRefresher />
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

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Response Time</TableHead>
                <TableHead className="text-right">Last Checked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map((model) => (
                <TableRow key={model.name}>
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {formatModelName(model.name)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {model.id}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{model.provider}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(model.status)}
                      <Badge variant={getStatusVariant(model.status)}>
                        {model.status}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    {model.ping ? (
                      <div className="flex items-center gap-1">
                        <Zap className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">{model.ping}ms</span>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {model.lastChecked ? (
                      <div className="flex items-center justify-end gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {new Date(model.lastChecked).toLocaleTimeString()}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Never
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Model Information */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Primary Models</CardTitle>
            </CardHeader>
            <CardContent className="text-xs space-y-1">
              <p>
                <strong>Chat:</strong> OpenAI GPT-5 Mini
              </p>
              <p>
                <strong>Reasoning:</strong> OpenAI O4 Mini High
              </p>
              <p>
                <strong>Vision:</strong> Google Gemini 2.5 Flash
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Local Models</CardTitle>
            </CardHeader>
            <CardContent className="text-xs space-y-1">
              <p>
                <strong>LM Studio:</strong> Granite 4 Micro
              </p>
              <p>
                <strong>Search:</strong> Perplexity Sonar Pro
              </p>
              <p className="text-muted-foreground">
                Via Ollama/Local endpoints
              </p>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}

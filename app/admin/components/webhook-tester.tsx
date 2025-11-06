'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { testWebhook } from '@/lib/actions/admin';
import { PlayCircle, Loader2, CheckCircle, XCircle } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface WebhookTesterProps {
  userId: string;
}

export function WebhookTester({ userId }: WebhookTesterProps) {
  const [isTesting, setIsTesting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [open, setOpen] = useState(false);

  const handleTest = async () => {
    setIsTesting(true);
    setResult(null);
    try {
      const testResult = await testWebhook(userId);
      setResult(testResult);
      setOpen(true);
      // Auto-close after 5 seconds if successful
      if (testResult.success) {
        setTimeout(() => setOpen(false), 5000);
      }
    } catch (error) {
      setResult({
        success: false,
        message:
          error instanceof Error ? error.message : 'Failed to test webhook',
      });
      setOpen(true);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleTest}
          disabled={isTesting}
        >
          {isTesting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlayCircle className="h-4 w-4" />
          )}
          <span className="ml-1 hidden lg:inline">Test</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        {result && (
          <Alert
            variant={result.success ? 'default' : 'destructive'}
            className="mb-0 border-0 p-0"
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
        )}
      </PopoverContent>
    </Popover>
  );
}

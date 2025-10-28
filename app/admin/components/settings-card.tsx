import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Settings, 
  Database, 
  Key, 
  RefreshCw,
  AlertTriangle,
  Save,
  Globe,
  Bell,
  Shield,
  Brain
} from 'lucide-react';
import {
  systemPrompt as initialSystemPrompt,
} from '@/lib/ai/prompts';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db/queries';
import { user as User } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { auth } from '@/app/(auth)/auth';

interface Settings {
  systemPrompt: string;
  autoReplyEnabled: boolean;
  maxTokens: number;
  defaultModel: string;
  webhookTimeout: number;
  cacheEnabled: boolean;
  rateLimitPerMin: number;
  maintenanceMode: boolean;
  debugMode: boolean;
}

async function getSettings(): Promise<Settings> {
  // Get current user session to check if admin
  const session = await auth();
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  const isAdmin = session?.user?.email && adminEmails.includes(session.user.email);
  
  if (!isAdmin) {
    throw new Error('Unauthorized');
  }
  
  // Get settings from environment variables and database
  const user = await db.query.User.findFirst();
  
  return {
    systemPrompt: initialSystemPrompt,
    autoReplyEnabled: user?.autoReplySettings?.enabled || false,
    maxTokens: parseInt(process.env.MAX_TOKENS || '4000'),
    defaultModel: process.env.DEFAULT_MODEL || 'chat-model',
    webhookTimeout: parseInt(process.env.WEBHOOK_TIMEOUT || '30'),
    cacheEnabled: process.env.CACHE_ENABLED !== 'false',
    rateLimitPerMin: parseInt(process.env.RATE_LIMIT_PER_MIN || '60'),
    maintenanceMode: process.env.MAINTENANCE_MODE === 'true',
    debugMode: process.env.NODE_ENV === 'development',
  };
}

export async function saveSettings(formData: FormData) {
  'use server';
  
  // Verify admin access
  const session = await auth();
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  const isAdmin = session?.user?.email && adminEmails.includes(session.user.email);
  
  if (!isAdmin) {
    throw new Error('Unauthorized');
  }

  const systemPrompt = formData.get('systemPrompt') as string;
  const autoReplyEnabled = formData.get('autoReplyEnabled') === 'on';

  // In production, you would update these in a settings table or environment config
  // For now, we'll just log the changes
  console.log('Settings update request:', {
    systemPrompt: systemPrompt.substring(0, 100) + '...',
    autoReplyEnabled,
  });

  // Update auto-reply for admin user as an example
  if (session?.user?.id) {
    await db
      .update(User)
      .set({ 
        autoReplySettings: { 
          enabled: autoReplyEnabled,
          prompt: systemPrompt 
        } 
      })
      .where(eq(User.id, session.user.id));
  }

  revalidatePath('/admin/settings');
  revalidatePath('/admin');
}

export async function SettingsCard() {
  let settings: Settings;
  
  try {
    settings = await getSettings();
  } catch (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          {error instanceof Error ? error.message : 'Failed to load settings'}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Settings className="h-8 w-8" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">
            Configure system-wide settings and preferences
          </p>
        </div>
      </div>

      {/* AI Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI Configuration
          </CardTitle>
          <CardDescription>
            Avrora AI system prompt and behavior
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveSettings} className="space-y-6">
            <div className="grid gap-2">
              <Label htmlFor="systemPrompt">System Prompt</Label>
              <Textarea
                id="systemPrompt"
                name="systemPrompt"
                rows={8}
                defaultValue={settings.systemPrompt}
                placeholder="Enter the system prompt for Avrora..."
                className="font-mono text-sm"
              />
              <p className="text-sm text-muted-foreground">
                This prompt defines Avrora's personality and behavior
              </p>
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="autoReplyEnabled">Enable Auto-Reply</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically respond to Telegram messages
                </p>
              </div>
              <Switch
                id="autoReplyEnabled"
                name="autoReplyEnabled"
                defaultChecked={settings.autoReplyEnabled}
              />
            </div>
            
            <Button type="submit" className="w-full">
              <Save className="mr-2 h-4 w-4" />
              Save AI Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* General Settings (Read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            General Settings
          </CardTitle>
          <CardDescription>
            Core application configuration (read-only)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Default Model</Label>
              <Input value={settings.defaultModel} disabled />
            </div>
            <div className="space-y-2">
              <Label>Max Tokens</Label>
              <Input value={settings.maxTokens} disabled />
            </div>
            <div className="space-y-2">
              <Label>Rate Limit (req/min)</Label>
              <Input value={settings.rateLimitPerMin} disabled />
            </div>
            <div className="space-y-2">
              <Label>Webhook Timeout (sec)</Label>
              <Input value={settings.webhookTimeout} disabled />
            </div>
          </div>
          
          <Separator />
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Cache Enabled</Label>
                <p className="text-sm text-muted-foreground">Response caching</p>
              </div>
              <Switch checked={settings.cacheEnabled} disabled />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Debug Mode</Label>
                <p className="text-sm text-muted-foreground">Detailed logging</p>
              </div>
              <Switch checked={settings.debugMode} disabled />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Maintenance Mode</Label>
                <p className="text-sm text-muted-foreground">Restrict access</p>
              </div>
              <Switch checked={settings.maintenanceMode} disabled />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info Note */}
      <Alert>
        <AlertDescription>
          <strong>Note:</strong> Most settings are configured via environment variables. 
          Only AI-related settings can be modified from this interface.
        </AlertDescription>
      </Alert>
    </div>
  );
}

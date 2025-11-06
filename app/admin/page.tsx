import { Suspense } from 'react';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SystemStatusCard } from './components/system-status-card';
import { AiModelsStatusCard } from './components/ai-models-status-card-new';
import { TelegramWebhookCard } from './components/telegram-webhook-card-new';
import { StatisticsCard } from './components/statistics-card-new';
import { AvroraNotesCard } from './components/avrora-notes-card';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Activity, Bot, Server, BarChart3, FileText } from 'lucide-react';

// Loading skeleton for cards
function CardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-48 mt-2" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </CardContent>
    </Card>
  );
}

export default async function AdminDashboard() {
  const session = await auth();

  // Check if user is authenticated
  if (!session?.user) {
    redirect('/login');
  }

  // Check if user is admin (you can adjust this logic)
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  const isAdmin = adminEmails.includes(session.user.email || '');

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-96">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              You don't have permission to access the admin dashboard.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Monitor and manage your Avrora.click instance
          </p>
        </div>
      </div>

      {/* Tabs for different sections */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5 lg:w-auto">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            <span className="hidden sm:inline">Overview</span>
          </TabsTrigger>
          <TabsTrigger value="models" className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">AI Models</span>
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="flex items-center gap-2">
            <Server className="h-4 w-4" />
            <span className="hidden sm:inline">Webhooks</span>
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Statistics</span>
          </TabsTrigger>
          <TabsTrigger value="notes" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Notes</span>
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Suspense fallback={<CardSkeleton />}>
              <SystemStatusCard />
            </Suspense>
            <Suspense fallback={<CardSkeleton />}>
              <AiModelsStatusCard brief={true} />
            </Suspense>
            <Suspense fallback={<CardSkeleton />}>
              <TelegramWebhookCard brief={true} />
            </Suspense>
            <Suspense fallback={<CardSkeleton />}>
              <AvroraNotesCard brief={true} />
            </Suspense>
          </div>
        </TabsContent>

        {/* AI Models Tab */}
        <TabsContent value="models" className="space-y-6">
          <Suspense fallback={<CardSkeleton />}>
            <AiModelsStatusCard brief={false} />
          </Suspense>
        </TabsContent>

        {/* Webhooks Tab */}
        <TabsContent value="webhooks" className="space-y-6">
          <Suspense fallback={<CardSkeleton />}>
            <TelegramWebhookCard brief={false} />
          </Suspense>
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="stats" className="space-y-6">
          <div className="grid gap-6">
            <Suspense fallback={<CardSkeleton />}>
              <StatisticsCard period="day" />
            </Suspense>
            <Suspense fallback={<CardSkeleton />}>
              <StatisticsCard period="week" />
            </Suspense>
            <Suspense fallback={<CardSkeleton />}>
              <StatisticsCard period="month" />
            </Suspense>
          </div>
        </TabsContent>

        {/* Notes Tab */}
        <TabsContent value="notes" className="space-y-6">
          <Suspense fallback={<CardSkeleton />}>
            <AvroraNotesCard brief={false} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

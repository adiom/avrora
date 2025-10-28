import { Suspense } from 'react';
import { StatisticsCard } from '../components/statistics-card-new';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { BarChart3 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function StatisticsPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-8 w-8" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Statistics</h1>
          <p className="text-muted-foreground mt-1">
            Detailed analytics and usage metrics
          </p>
        </div>
      </div>

      <Tabs defaultValue="day" className="space-y-6">
        <TabsList>
          <TabsTrigger value="day">Last 24 Hours</TabsTrigger>
          <TabsTrigger value="week">Last 7 Days</TabsTrigger>
          <TabsTrigger value="month">Last 30 Days</TabsTrigger>
        </TabsList>

        <TabsContent value="day">
          <Suspense fallback={<LoadingSkeleton />}>
            <StatisticsCard period="day" />
          </Suspense>
        </TabsContent>

        <TabsContent value="week">
          <Suspense fallback={<LoadingSkeleton />}>
            <StatisticsCard period="week" />
          </Suspense>
        </TabsContent>

        <TabsContent value="month">
          <Suspense fallback={<LoadingSkeleton />}>
            <StatisticsCard period="month" />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

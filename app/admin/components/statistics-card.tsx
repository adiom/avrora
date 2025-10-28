'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';
import { auth } from '@/auth'; // Assuming auth is available from '@/auth'
import { getMessageCountByUserId } from '@/lib/db/queries'; // Import for statistics card

// Mock function for getting active users
async function getActiveUsersLast24h(userId: string): Promise<number> {
  // In a real scenario, this would query the database for active users.
  // For now, return a random number.
  console.log('Fetching active users for user:', userId);
  return Math.floor(Math.random() * 1000);
}

export default async function StatisticsCard() {
  const session = await auth();
  // This check is technically redundant due to layout protection, but good for safety.
  if (!session?.user?.id) {
    // In a real app, you might redirect or show an error.
    // For this component, we'll return null or a placeholder.
    return (
      <Card>
        <CardHeader>
          <CardTitle>24h Statistics</CardTitle>
          <CardDescription>Key metrics for the last 24 hours</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-red-500">Error: User session not found.</p>
        </CardContent>
      </Card>
    );
  }

  const messagesLast24h = await getMessageCountByUserId({
    id: session.user.id,
    differenceInHours: 24,
  });
  const activeUsersLast24h = await getActiveUsersLast24h(session.user.id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>24h Statistics</CardTitle>
        <CardDescription>Key metrics for the last 24 hours</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-muted-foreground" />
            <span>Total Messages</span>
          </div>
          <span className="font-medium">{messagesLast24h}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-muted-foreground" />
            <span>Active Users</span>
          </div>
          <span className="font-medium">{activeUsersLast24h}</span>
        </div>
      </CardContent>
    </Card>
  );
}
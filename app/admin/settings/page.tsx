import { Suspense } from 'react';
import { SettingsCard } from '@/app/admin/components/settings-card';
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card';

function CardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-6 w-3/5 rounded-md bg-muted" />
        <div className="h-4 w-4/5 rounded-md bg-muted mt-1" />
      </CardHeader>
      <CardContent>
        <div className="h-8 w-full rounded-md bg-muted" />
      </CardContent>
    </Card>
  )
}

export default function AdminSettingsPage() {
  return (
    <div className="grid gap-4">
      <Suspense fallback={<CardSkeleton />}>
        <SettingsCard />
      </Suspense>
    </div>
  );
}

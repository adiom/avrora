'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { useSidebar } from '@/components/ui/sidebar';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { fetcher } from '@/lib/utils';
import type { RoomSummary } from '@/lib/types/area';
import { FolderIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

type AreasResponse = {
  areas: RoomSummary[];
};

export function SidebarRooms() {
  const { setOpenMobile } = useSidebar();
  const { data, isLoading } = useSWR<AreasResponse>('/api/areas', fetcher, {
    revalidateOnFocus: false,
  });

  if (isLoading) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>
          <FolderIcon className="mr-2 h-4 w-4" />
          Проекты
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-full rounded-md" />
            ))}
          </div>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  const areas = data?.areas ?? [];

  if (areas.length === 0) {
    return null;
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <FolderIcon className="mr-2 h-4 w-4" />
        Области
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {areas.slice(0, 8).map((item) => (
            <SidebarMenuItem key={item.area.id}>
              <SidebarMenuButton asChild>
                <Link
                  href={`/areas/${item.area.id}`}
                  onClick={() => setOpenMobile(false)}
                  className="justify-between"
                >
                  <span className="truncate">
                    {item.area.icon ? `${item.area.icon} ` : ''}
                    {item.area.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.itemsCount}
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

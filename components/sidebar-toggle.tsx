import type { ComponentProps } from 'react';

// import { type SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import { SidebarLeftIcon } from './icons';
import { Button } from './ui/button';

export function SidebarToggle({ className }: ComponentProps<any>) {
  // const { toggleSidebar } = useSidebar();
  const toggleSidebar = () => {}; // Заглушка без SidebarProvider

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          data-testid="sidebar-toggle-button"
          onClick={toggleSidebar}
          variant="outline"
          className="h-9 w-9 p-0 bg-white/60 backdrop-blur-sm border-orange-200/50 hover:bg-orange-50/50 hover:border-orange-300/70 hover:scale-105 transition-all duration-300"
        >
          <SidebarLeftIcon size={18} />
        </Button>
      </TooltipTrigger>
      <TooltipContent align="start">Toggle Sidebar</TooltipContent>
    </Tooltip>
  );
}

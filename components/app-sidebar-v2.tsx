'use client';

import type { User } from 'next-auth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupContent,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { SidebarHistory } from '@/components/sidebar-history';
import { SidebarUserNav } from '@/components/sidebar-user-nav';
import { HistoryIcon, PlusIcon } from '@/components/icons';

// Простой компонент поля поиска без зависимости от стороннего UI
function SearchInput({
  value,
  onChange,
  onClear,
}: {
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="px-2">
      <div className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 focus-within:ring-1 focus-within:ring-ring">
        {/* Встроенная иконка поиска */}
        <svg
          height={16}
          width={16}
          viewBox="0 0 16 16"
          aria-hidden
          className="text-muted-foreground"
          style={{ color: 'currentColor' }}
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M11.7426 10.7426L15 14L14 15L10.7426 11.7426C9.74357 12.536 8.45975 13 7.07107 13C3.16228 13 0 9.83772 0 5.92893C0 2.02015 3.16228 -1.11041e-07 7.07107 0C10.9799 1.11041e-07 14.1421 3.16228 14.1421 7.07107C14.1421 8.45975 13.6781 9.74357 12.8847 10.7426H12.8846C12.8748 10.755 12.8647 10.7671 12.8542 10.7789C12.8171 10.8202 12.7778 10.8595 12.7365 10.8966C12.7247 10.9071 12.7126 10.9172 12.7002 10.9271H12.7001C11.7011 11.7205 10.4173 12.1845 9.02858 12.1845C8.15188 12.1845 7.32318 11.9778 6.58579 11.6066C5.84841 11.2353 5.21447 10.7104 4.72792 10.0711C4.24138 9.43176 3.91394 8.69313 3.76777 7.91063C3.6216 7.12812 3.66014 6.32373 3.87939 5.56554C4.09864 4.80735 4.49263 4.11694 5.02809 3.54247C5.56354 2.968 6.2261 2.52355 6.96447 2.24181C7.70283 1.96007 8.49816 1.8488 9.2833 1.91771C10.0684 1.98663 10.8244 2.23348 11.4904 2.63835C12.1564 3.04323 12.7146 3.59572 13.1213 4.24794C13.528 4.90016 13.7716 5.63539 13.834 6.39641C13.8963 7.15742 13.7757 7.92349 13.4826 8.6281C13.1894 9.3327 12.7333 9.95563 12.1574 10.4426L11.7426 10.7426ZM12.6421 7.07107C12.6421 3.99087 10.1513 1.5 7.07107 1.5C3.99087 1.5 1.5 3.99087 1.5 7.07107C1.5 10.1513 3.99087 12.6421 7.07107 12.6421C10.1513 12.6421 12.6421 10.1513 12.6421 7.07107Z"
            fill="currentColor"
          />
        </svg>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Поиск по чатам (скоро)"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {value && (
          <button
            type="button"
            onClick={onClear}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Очистить поиск"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

// Временные закреплённые чаты (демо). В реальном приложении возьмём из API/БД
type Pin = { id: string; title: string; href: string };

export function AppSidebarV2({ user }: { user: User | undefined }) {
  const router = useRouter();
  const { setOpenMobile } = useSidebar();

  // Локальное состояние поиска (пока только UI)
  const [query, setQuery] = useState('');

  // Демо-закреплённые чаты (можно заменить на реальные данные)
  const [pins] = useState<readonly Pin[]>([
    // Используем безопасный маршрут '/', чтобы не переходить на невалидные chatId
    { id: 'pin-1', title: 'Быстрый доступ: Идеи', href: '/' },
    { id: 'pin-2', title: 'Заметки по проекту', href: '/' },
  ]);

  const filteredPins = useMemo(() => {
    if (!query) return pins;
    return pins.filter((p) =>
      p.title.toLowerCase().includes(query.toLowerCase()),
    );
  }, [pins, query]);

  return (
    <Sidebar className="group-data-[side=left]:border-r-0">
      {/* Header */}
      <SidebarHeader>
        <SidebarMenu>
          <div className="flex flex-row justify-between items-center">
            <Link
              href="/"
              onClick={() => {
                setOpenMobile(false);
              }}
              className="flex flex-row gap-3 items-center"
            >
              <span className="text-lg font-semibold px-2 hover:bg-muted rounded-md cursor-pointer">
                Avrora
              </span>
            </Link>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  type="button"
                  className="p-2 h-fit"
                  onClick={() => {
                    setOpenMobile(false);
                    router.push('/');
                    router.refresh();
                  }}
                >
                  <PlusIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent align="end">Новый чат</TooltipContent>
            </Tooltip>
          </div>
        </SidebarMenu>

        {/* Поиск */}
        <div className="mt-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            onClear={() => setQuery('')}
          />
        </div>
      </SidebarHeader>

      {/* Content */}
      <SidebarContent>
        {/* Закреплённые */}
        <SidebarGroup>
          <div className="px-2 py-1 text-xs text-sidebar-foreground/50">
            Закреплённые
          </div>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredPins.length === 0 ? (
                <div className="px-2 text-zinc-500 w-full flex flex-row justify-center items-center text-sm gap-2">
                  Ничего не найдено
                </div>
              ) : (
                filteredPins.map((pin) => (
                  <SidebarMenuItem key={pin.id}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <SidebarMenuButton asChild>
                          <Link
                            href={pin.href}
                            onClick={() => setOpenMobile(false)}
                          >
                            <span className="truncate">{pin.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </TooltipTrigger>
                      <TooltipContent side="right">{pin.title}</TooltipContent>
                    </Tooltip>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* История (как в v1) */}
        <SidebarHistory user={user} />

        {/* Быстрые действия */}
        <SidebarGroup>
          <div className="px-2 py-1 text-xs text-sidebar-foreground/50">
            Действия
          </div>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Журнал изменений"
                  onClick={() => {
                    setOpenMobile(false);
                    router.push('/changelog');
                  }}
                >
                  <Link href="/changelog">
                    <HistoryIcon />
                    <span>Changelog</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter>{user && <SidebarUserNav user={user} />}</SidebarFooter>
    </Sidebar>
  );
}

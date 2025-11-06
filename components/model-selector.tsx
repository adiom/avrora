'use client';

import { startTransition, useMemo, useOptimistic, useState } from 'react';

import { saveChatModelAsCookie } from '@/app/(chat)/actions';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { chatModels, MODEL_REGISTRY } from '@/lib/ai/models';
import { cn } from '@/lib/utils';

import { CheckCircleFillIcon, ChevronDownIcon } from './icons';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import type { Session } from 'next-auth';

export function ModelSelector({
  session,
  selectedModelId,
  setSelectedModelId,
  chatId,
  disabled,
  className,
}: {
  session: Session;
  selectedModelId: string;
  setSelectedModelId: (modelId: string) => void;
  chatId?: string;
  disabled?: boolean;
} & React.ComponentProps<typeof Button>) {
  const [open, setOpen] = useState(false);
  const [optimisticModelId, setOptimisticModelId] =
    useOptimistic(selectedModelId);

  const userType = session.user.type;
  const { availableChatModelIds } = entitlementsByUserType[userType];

  const availableChatModels = chatModels.filter((chatModel) =>
    availableChatModelIds.includes(chatModel.id),
  );

  // Группируем модели по категориям для улучшенного UI
  const modelsByCategory = availableChatModels.reduce(
    (acc, model) => {
      const config = MODEL_REGISTRY[model.id];
      const category = config.category;

      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(model);
      return acc;
    },
    {} as Record<string, typeof availableChatModels>,
  );

  const categoryLabels: Record<string, string> = {
    chat: 'Разговорные модели',
    reasoning: 'Модели с мышлением',
    local: 'Локальные модели',
    search: 'Поиск и исследование',
    utility: 'Служебные',
  };

  const selectedChatModel = useMemo(
    () =>
      availableChatModels.find(
        (chatModel) => chatModel.id === optimisticModelId,
      ),
    [optimisticModelId, availableChatModels],
  );

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        asChild
        className={cn(
          'w-fit data-[state=open]:bg-accent data-[state=open]:text-accent-foreground',
          className,
        )}
      >
        <Button
          data-testid="model-selector"
          variant="outline"
          disabled={disabled}
          className="h-9 px-4 bg-white/60 backdrop-blur-sm border-orange-200/50 hover:bg-orange-50/50 hover:border-orange-300/70 transition-all duration-300"
        >
          {selectedChatModel?.name}
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-[300px] bg-white/95 backdrop-blur-md border-orange-200/50 shadow-xl"
      >
        {Object.entries(modelsByCategory).map(
          ([category, models], categoryIndex) => (
            <div key={category}>
              {categoryIndex > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground px-2 py-1.5">
                  {categoryLabels[category] || category}
                </DropdownMenuLabel>
                {models.map((chatModel) => {
                  const { id } = chatModel;
                  const config = MODEL_REGISTRY[id];

                  return (
                    <DropdownMenuItem
                      data-testid={`model-selector-item-${id}`}
                      key={id}
                      onSelect={() => {
                        setOpen(false);

                        startTransition(() => {
                          setOptimisticModelId(id);
                          setSelectedModelId(id);
                          saveChatModelAsCookie(id);
                        });
                      }}
                      data-active={id === optimisticModelId}
                      asChild
                    >
                      <button
                        type="button"
                        className="gap-4 group/item flex flex-row justify-between items-center w-full hover:bg-orange-50/50 rounded-lg p-2 transition-colors duration-200"
                      >
                        <div className="flex flex-col gap-1 items-start">
                          <div className="flex items-center gap-2">
                            <span>{chatModel.name}</span>
                            {config.features.reasoning && (
                              <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                                reasoning
                              </span>
                            )}
                            {config.features.vision && (
                              <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                vision
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {chatModel.description}
                          </div>
                        </div>

                        <div className="text-foreground dark:text-foreground opacity-0 group-data-[active=true]/item:opacity-100">
                          <CheckCircleFillIcon />
                        </div>
                      </button>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </div>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

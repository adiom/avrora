'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getLanguageModelId, type LanguageModelKey } from '@/lib/ai/providers';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'; // Assuming shadcn/ui select component

type Status = 'operational' | 'degraded' | 'error';
type ModelKey = LanguageModelKey;

// Mock implementations for undefined functions/variables
// In a real scenario, these would be imported or defined elsewhere.
const myProvider = {
  languageModels: {
    'chat-model': { id: 'mock-chat-model-id' },
    'chat-model-reasoning': { id: 'mock-chat-model-reasoning-id' },
    'title-model': { id: 'mock-title-model-id' },
    'artifact-model': { id: 'mock-artifact-model-id' },
    'small-model': { id: 'mock-small-model-id' },
    'lmstudio-model': { id: 'mock-lmstudio-model-id' },
    'sonar-pro': { id: 'mock-sonar-pro-id' },
  },
};

async function generateText() {
  await new Promise((resolve) =>
    setTimeout(resolve, Math.random() * 500 + 100),
  );
  return { text: 'Mock response' };
}

async function getModelStatus(
  modelKey: ModelKey,
): Promise<{ status: Status; ping?: number }> {
  const startTime = Date.now();
  try {
    const model = myProvider.languageModels[modelKey];
    if (!model) {
      return { status: 'error' };
    }

    // Use a simplified prompt for quick checks
    await generateText();

    const endTime = Date.now();
    const ping = endTime - startTime;

    return { status: ping > 1500 ? 'degraded' : 'operational', ping };
  } catch (error) {
    console.error(`Error checking model ${modelKey}:`, error);
    return { status: 'error', ping: Date.now() - startTime };
  }
}

export function AiModelsStatusCard() {
  // All registered model keys
  const allModelKeys: LanguageModelKey[] = [
    'chat-model',
    'chat-model-reasoning',
    'title-model',
    'artifact-model',
    'small-model',
    'lmstudio-model',
    'sonar-pro',
  ];

  // State for the currently selected chat model
  const [selectedChatModel, setSelectedChatModel] =
    useState<LanguageModelKey>('chat-model');
  const [modelStatuses, setModelStatuses] = useState<
    Record<ModelKey, { status: Status; ping?: number }>
  >({});

  // Fetch statuses when the component mounts or selectedChatModel changes
  useEffect(() => {
    const fetchStatuses = async () => {
      const statuses: Record<ModelKey, { status: Status; ping?: number }> = {};
      for (const key of allModelKeys) {
        statuses[key] = await getModelStatus(key);
      }
      setModelStatuses(statuses);
    };

    fetchStatuses();
  }, []); // Fetch statuses on mount

  const currentChatModelStatus = modelStatuses[selectedChatModel] || {
    status: 'error',
    ping: undefined,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Models Status</CardTitle>
        <CardDescription>Operational status of AI models</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Dropdown for selecting chat model */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <label htmlFor="chat-model-select" className="font-medium">
              Chat Model:
            </label>
            <Select
              value={selectedChatModel}
              onValueChange={(value) => {
                setSelectedChatModel(value as LanguageModelKey);
                // Optionally, re-fetch status for the newly selected model or all models
                // For now, we'll just update the state and rely on the initial fetch
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent>
                {allModelKeys.map((key) => (
                  <SelectItem key={key} value={key}>
                    {key}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* Display status of the currently selected chat model */}
          <StatusIndicator
            status={currentChatModelStatus.status}
            text={selectedChatModel}
            ping={currentChatModelStatus.ping}
          />
        </div>

        {/* Display statuses for other models */}
        {allModelKeys
          .filter((key) => key !== selectedChatModel)
          .map((key) => {
            const statusInfo = modelStatuses[key] || {
              status: 'error',
              ping: undefined,
            };
            const modelId = getLanguageModelId(key);
            return (
              <div key={key} className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{key}</div>
                  <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                    {modelId}
                  </div>
                </div>
                <StatusIndicator
                  status={statusInfo.status}
                  text={statusInfo.status.toUpperCase()} // Display status text
                  ping={statusInfo.ping}
                />
              </div>
            );
          })}
      </CardContent>
    </Card>
  );
}
interface StatusIndicatorProps {
  status: Status;
  text: string;
  ping?: number;
}
function StatusIndicator({ status, text, ping }: StatusIndicatorProps) {
  const color =
    status === 'operational'
      ? 'text-green-600'
      : status === 'degraded'
        ? 'text-yellow-600'
        : 'text-red-600';
  return (
    <div className="flex items-center gap-2">
      <span className={`text-xs font-medium ${color}`}>{text}</span>
      {typeof ping === 'number' && (
        <span className="text-[10px] text-muted-foreground">{ping}ms</span>
      )}
    </div>
  );
}

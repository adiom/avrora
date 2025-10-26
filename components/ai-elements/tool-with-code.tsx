import type { ToolUIPart } from 'ai';
import { Tool, ToolContent, ToolHeader, ToolInput, ToolOutput } from './tool';
import React from 'react';
import { Weather } from '../weather';
import { MemorySaveResult, MemorySearchResult } from '../memory-tool-results';
import { GenerateSuggestions } from '../avrora/generate-suggestions';
import { DocumentToolResult } from '../document';

type ToolWithCodeProps = {
  part: ToolUIPart;
  isReadonly: boolean;
};

export function ToolWithCode({ part, isReadonly }: ToolWithCodeProps) {
  const partAny = part as any;
  const { toolCallId, state, type } = partAny;

  const renderOutput = () => {
    switch (type) {
      case 'tool-getWeather':
        return <Weather weatherAtLocation={partAny.output as any} />;
      case 'tool-requestSuggestions':
        return 'error' in partAny.output ? (
          <div className="rounded border p-2 text-red-500">
            Error: {String(partAny.output.error)}
          </div>
        ) : (
          <DocumentToolResult
            isReadonly={isReadonly}
            result={partAny.output}
            type="request-suggestions"
          />
        );
      case 'tool-addToMemory':
      case 'tool-addToAvroraMemory':
        return <MemorySaveResult output={String(partAny.output)} />;
      case 'tool-searchMemory':
        return <MemorySearchResult output={String(partAny.output)} />;
      case 'tool-updateSuggestions':
        return (
          <GenerateSuggestions
            onSuggestionsGenerated={(count) => {
              console.log(`Сгенерировано ${count} предложений Авроры`);
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Tool defaultOpen={true} key={toolCallId}>
      <ToolHeader state={state} type={type} />
      <ToolContent>
        {(state === 'input-streaming' || state === 'input-available') && (
          <ToolInput>
            <div className="mb-1 text-xs opacity-70">Input</div>
            <pre className="text-sm p-2 overflow-x-auto border rounded bg-muted">
              {JSON.stringify(partAny.input, null, 2)}
            </pre>
          </ToolInput>
        )}
        {state === 'output-available' && (
          <div>
            <div className="mb-1 mt-3 text-xs opacity-70">Output</div>
            <ToolOutput errorText={undefined} output={renderOutput()} />
          </div>
        )}
        {state === 'output-error' && (
          <div>
            <div className="mb-1 mt-3 text-xs opacity-70">Output</div>
            <ToolOutput errorText={partAny.errorText} output={undefined} />
          </div>
        )}
      </ToolContent>
    </Tool>
  );
}

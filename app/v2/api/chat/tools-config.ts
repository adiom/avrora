import { getWeather } from '@/lib/ai/tools/get-weather';
import { parseUrl } from '@/lib/ai/tools/parse-url';
import { mcpDeepresearch } from '@/lib/ai/tools/mcp-deepresearch';
import {
  addToMemory,
  addToAvroraMemory,
  searchMemory,
  searchAvroraMemory,
} from '@/lib/ai/tools/avrora-memory';
import { createDocument } from '@/lib/ai/tools/create-document';
import { updateDocument } from '@/lib/ai/tools/update-document';
import { requestSuggestions } from '@/lib/ai/tools/request-suggestions';
import { updateSuggestionsTool } from '@/lib/ai/tools/update-suggestions-tool';
import { generateInterestsFromMemory } from '@/lib/ai/tools/generate-interests-from-memory';
import { buildArtifactBrief } from '@/lib/ai/brief';
import type { Session } from 'next-auth';
import { myProvider } from '@/lib/ai/providers';
import type { UIMessage } from '@/lib/types/messages';

export function createToolsConfig(session: Session, uiMessages: UIMessage[] = []) {
  return {
    getWeather,
    parseUrl: parseUrl({ session }),
    mcpDeepresearch,
    addToMemory: addToMemory({ userId: session.user.id }),
    addToAvroraMemory: addToAvroraMemory(),
    searchMemory: searchMemory({ userId: session.user.id }),
    searchAvroraMemory: searchAvroraMemory(),
    createDocument: createDocument({
      session,
      defaultBrief: buildArtifactBrief(
        uiMessages
          .slice(-8)
          .map((m) => ({ role: m.role, parts: m.parts ?? [] })),
      ),
    }),
    updateDocument: updateDocument({ session }),
    requestSuggestions: requestSuggestions({ session }),
    updateSuggestions: updateSuggestionsTool,
    generateInterestsFromMemory,
  };
}
export type FinalModelData = {
  usage: any;
  text: string;
  reasoning: string;
  sources: any[];
  files: any[];
  toolCalls: any[];
  toolResults: any[];
  finishReason: string;
  response: any;
  warnings: any[];
  providerMetadata: any;
  modelId: string;
  resolvedModelId: string;
};

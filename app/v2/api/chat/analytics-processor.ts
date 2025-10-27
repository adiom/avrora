import { getLanguageModelId } from '@/lib/ai/providers';

export function createAnalyticsData(params: any) {
  const { 
    responseMessage, 
    finalModelData, 
    selectedChatModel, 
    systemPrompt, 
    streamingLatency, 
    firstTokenTime, 
    startTime, 
    streamEndTime 
  } = params;
  
  const modelData = finalModelData || {};
  const usage = modelData.usage || {};

  const totalTokens = Number(usage.totalTokens ?? 0);
  const promptTokens = Number(
    usage.promptTokens ?? usage.inputTokens ?? 0,
  );
  const completionTokens = Number(
    usage.completionTokens ?? usage.outputTokens ?? 0,
  );
  const reasoningTokens = Number(usage.reasoningTokens ?? 0);
  const cachedInputTokens = Number(usage.cachedInputTokens ?? 0);

  // Обрабатываем tool calls
  const processedToolCalls = (modelData.toolCalls || []).map(
    (tc: any) => ({
      toolName: tc.toolName,
      toolCallId: tc.toolCallId,
      input: tc.input,
      timestamp: new Date(),
    }),
  );

  // Обрабатываем reasoning steps
  const reasoningSteps = modelData.reasoning
    ? [
        {
          type: 'reasoning',
          text: modelData.reasoning,
          timestamp: new Date(),
        },
      ]
    : [];

  // Обрабатываем sources
  const processedSources = (modelData.sources || []).map(
    (source: any) => ({
      sourceType: source.sourceType || 'url',
      id: source.id,
      url: source.url,
      title: source.title,
      timestamp: new Date(),
    }),
  );

  return {
    modelId: selectedChatModel,
    resolvedModelId: getLanguageModelId(selectedChatModel),
    usage: {
      promptTokens,
      completionTokens,
      totalTokens,
      reasoningTokens,
      cachedInputTokens,
    },
    contextWindow: {
      maxOutputTokens: 128000,
      usedTokens: totalTokens,
      utilizationPercent: Math.round(
        (totalTokens / 128000) * 100,
      ),
    },
    timing: {
      total: Math.round(streamEndTime - startTime),
      firstToken: firstTokenTime
        ? Math.round(firstTokenTime - startTime)
        : 0,
      chunks: streamingLatency,
    },
    toolCalls: processedToolCalls,
    reasoningSteps: reasoningSteps,
    finishReason: modelData.finishReason || 'stop',
    systemPrompt: systemPrompt,
    params: {
      temperature: 0,
      maxOutputTokens: undefined,
    },
    // Дополнительные данные
    textLength: modelData.text?.length || 0,
    reasoningLength: modelData.reasoning?.length || 0,
    sourcesCount: processedSources.length,
    filesCount: modelData.files?.length || 0,
    toolCallsCount: processedToolCalls.length,
    toolResultsCount: modelData.toolResults?.length || 0,
    warningsCount: modelData.warnings?.length || 0,
    sources: processedSources,
    files: modelData.files || [],
    warnings: modelData.warnings || [],
    providerMetadata: modelData.providerMetadata || {},
    response: modelData.response || {},
  };
}
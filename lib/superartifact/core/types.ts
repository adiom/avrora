/**
 * SuperArtifact - Передовая система артефактов для Avrora
 *
 * Основные типы и интерфейсы
 */

import type { ReactNode } from 'react';
import type { Session } from 'next-auth';

// Базовые типы артефактов
export const ARTIFACT_TYPES = [
  'text',
  'code',
  'image',
  'table',
  'react',
  'python',
  'node',
  'diagram',
  'music',
  'video',
  '3d',
] as const;

export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

// Расширенная информация о типах
export interface ArtifactTypeInfo {
  type: ArtifactType;
  name: string;
  description: string;
  icon: string;
  supportedLanguages?: string[];
  canExecute: boolean;
  canCollaborate: boolean;
  canExport: boolean;
  exportFormats?: string[];
}

// Состояние артефакта
export interface ArtifactState {
  id: string;
  type: ArtifactType;
  title: string;
  content: string;
  metadata?: Record<string, any>;
  version: number;
  status: 'idle' | 'streaming' | 'executing' | 'error';
  visibility: 'private' | 'public' | 'shared';
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  areaId?: string;
}

// Дельта стриминга
export interface StreamDelta {
  type:
    | 'content-delta'
    | 'metadata-delta'
    | 'status-change'
    | 'execution-start'
    | 'execution-output'
    | 'execution-error'
    | 'execution-complete'
    | 'collaboration-update'
    | 'version-update'
    | 'suggestion'
    | 'error';
  content: any;
  timestamp: number;
}

// Результат выполнения
export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  logs?: string[];
  duration?: number;
  memoryUsage?: number;
}

// Коллаборация
export interface CollaborationState {
  users: Array<{
    id: string;
    name: string;
    cursor?: { x: number; y: number };
    selection?: { start: number; end: number };
    color: string;
  }>;
  yDoc?: any; // Y.Doc instance
  awareness?: any; // Awareness instance
}

// Версионирование
export interface Version {
  id: string;
  artifactId: string;
  content: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  createdBy: string;
  message?: string;
  diff?: string;
}

// AI предложения
export interface AISuggestion {
  id: string;
  type: 'edit' | 'complete' | 'fix' | 'optimize' | 'refactor';
  description: string;
  suggestion: string;
  confidence: number;
  position?: { start: number; end: number };
  accepted?: boolean;
}

// Опции рендеринга
export interface RenderOptions {
  mode: 'view' | 'edit' | 'preview' | 'diff' | 'execute';
  theme?: 'light' | 'dark' | 'auto';
  readOnly?: boolean;
  showLineNumbers?: boolean;
  showMinimap?: boolean;
  fontSize?: number;
  language?: string;
}

// Опции экспорта
export interface ExportOptions {
  format: string;
  includeMetadata?: boolean;
  includeHistory?: boolean;
  compress?: boolean;
}

// Callbacks для обработки событий
export interface ArtifactCallbacks {
  onChange?: (content: string, metadata?: any) => void;
  onExecute?: () => Promise<ExecutionResult>;
  onSave?: () => Promise<void>;
  onExport?: (options: ExportOptions) => Promise<Blob>;
  onCollaboratorJoin?: (user: any) => void;
  onCollaboratorLeave?: (user: any) => void;
  onSuggestion?: (suggestion: AISuggestion) => void;
  onError?: (error: Error) => void;
}

// Конфигурация артефакта
export interface ArtifactConfig {
  type: ArtifactType;
  session: Session;
  initialContent?: string;
  initialMetadata?: Record<string, any>;
  enableCollaboration?: boolean;
  enableVersioning?: boolean;
  enableAISuggestions?: boolean;
  enableExecution?: boolean;
  sandbox?: 'webcontainer' | 'pyodide' | 'iframe' | 'server';
  callbacks?: ArtifactCallbacks;
}

// Провайдер AI
export interface AIProvider {
  model: string;
  temperature?: number;
  maxTokens?: number;
  streamingEnabled?: boolean;
}

// Настройки безопасности
export interface SecuritySettings {
  allowNetworkAccess?: boolean;
  allowFileSystemAccess?: boolean;
  maxExecutionTime?: number; // ms
  maxMemoryUsage?: number; // MB
  trustedDomains?: string[];
  blockedAPIs?: string[];
}

// Метрики производительности
export interface PerformanceMetrics {
  renderTime: number;
  streamingSpeed: number; // tokens/sec
  executionTime?: number;
  memoryUsage: number;
  collaboratorCount?: number;
}

// Действия над артефактом
export interface ArtifactAction {
  id: string;
  icon: ReactNode;
  label: string;
  description?: string;
  shortcut?: string;
  onClick: () => void | Promise<void>;
  isDisabled?: boolean;
  isActive?: boolean;
}

// Тема артефакта
export interface ArtifactTheme {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  fontFamily?: string;
  borderRadius?: string;
  padding?: string;
}

export type McpModuleTool = {
  name: string;
  description?: string;
};

export type McpModule = {
  id: string;
  name: string;
  description?: string;
  transport: 'http' | 'stdio';
  status: 'pending' | 'ready' | 'error';
  error?: string;
  tools?: McpModuleTool[]; // заполняется после handshake
  // config зависит от транспорта
  config: {
    endpoint?: string; // для http MCP
    authToken?: string;
    package?: string; // npm пакет / команда для stdio
    command?: string; // кастомная команда запуска (если нужно)
    args?: string[]; // аргументы запуска
    pid?: number; // pid процесса (stdio)
  };
  enabled: boolean;
  createdAt: Date;
};

export type BillingPlan = 'free' | 'pro' | 'enterprise';

export type BillingInfo = {
  plan: BillingPlan;
  status: 'active' | 'cancelled' | 'past_due';
  messageLimit: number;
  messagesUsed: number;
};

export type UserProfile = {
  id: string;
  email: string;
  name?: string;
  telegramId?: string;
  mcpModules: McpModule[];
  billingInfo: BillingInfo;
};

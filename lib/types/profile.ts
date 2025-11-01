export type McpModuleTool = {
  name: string;
  description?: string;
};

export type McpModule = {
  id: string;
  name: string;
  description?: string;
  transport: 'http';
  status: 'pending' | 'ready' | 'error';
  error?: string;
  tools?: McpModuleTool[];
  config: {
    endpoint: string;
    authToken?: string;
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

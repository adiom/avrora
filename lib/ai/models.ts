export const DEFAULT_CHAT_MODEL: string = 'openai-gpt-5';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
}

export const chatModels: Array<ChatModel> = [
  {
    id: 'chat-model',
    name: 'Avrora',
    description: '2',
  },
  {
    id: 'lmstudio-model',
    name: 'Ингрия',
    description: 'Будущее впереди',
  },
  {
    id: 'sonar-pro',
    name: 'Sonar',
    description: 'Дар',
  },
  {
    id: 'openai-gpt-5',
    name: 'GPT-5',
    description: 'Глубокая',
  },
];

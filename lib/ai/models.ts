export const DEFAULT_CHAT_MODEL: string = 'sonar-pro';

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
  }
];

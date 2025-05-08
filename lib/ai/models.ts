export const DEFAULT_CHAT_MODEL: string = 'chat-model';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
}

export const chatModels: Array<ChatModel> = [
  {
    id: 'chat-model',
    name: 'Avrora-2',
    description: 'Основная модель для всех целей',
  },
  {
    id: 'chat-model-reasoning',
    name: 'Рассуждения',
    description: 'Вы увидите размышления и понимание Авроры',
  },
];

export const DEFAULT_CHAT_MODEL: string = 'chat-model';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
}

export const chatModels: Array<ChatModel> = [
  {
    id: 'chat-model',
    name: 'avrora-2',
    description: 'Основная модель для всех целей',
  },
  {
    id: 'chat-model-reasoning',
    name: 'avrora-di',
    description: 'Вы увидите размышления и понимание Авроры',
  },
  {
    id: 'lmstudio-model',
    name: 'LM Studio',
    description: 'Локальная модель через LM Studio',
  },
  {
    id: 'chat-model-advanced',
    name: 'avrora-pro',
    description: 'Продвинутая модель с расширенными возможностями',
  },
];

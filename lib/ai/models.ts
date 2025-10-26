export const DEFAULT_CHAT_MODEL: string = 'chat-model';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
}

export const chatModels: Array<ChatModel> = [
  {
    id: 'chat-model',
    name: 'Avrora',
    description: 'из Canfly',
  },
  {
    id: 'lmstudio-model',
    name: 'Ингрия',
    description: 'Будущее впереди',
  },

];

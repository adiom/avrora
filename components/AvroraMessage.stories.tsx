import { AvroraMessage } from './AvroraMessage';

export default {
  title: 'Components/AvroraMessage',
  component: AvroraMessage,
};

export const Assistant = {
  args: {
    role: 'assistant',
    text: 'Привет! Я Аврора.',
    timestamp: new Date(),
    generatedByAvrora: true,
    showAvatar: true,
  },
};

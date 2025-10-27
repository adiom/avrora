import { AvroraMessage } from '@/components/AvroraMessage';

export default {
  title: 'Pages/ChatPage',
};

export const Default = () => (
  <div className="max-w-2xl mx-auto p-4 space-y-4">
    <AvroraMessage
      role="assistant"
      text="Привет! Чем могу помочь?"
      timestamp={new Date()}
      generatedByAvrora
      showAvatar
    />
    <AvroraMessage
      role="user"
      text="Расскажи про погоду"
      timestamp={new Date()}
      showAvatar
    />
  </div>
);
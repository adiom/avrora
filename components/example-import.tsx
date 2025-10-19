// Пример импорта компонента из другого проекта в workspace
import { SharedButton } from '@canfly/ai-chatbot/components/shared-button';

export function ExampleImport() {
  return (
    <div className="p-4">
      <h2>Компонент из другого проекта:</h2>
      <SharedButton
        text="Нажми меня!"
        onClick={() => alert('Привет из ai-chatbot!')}
        variant="primary"
      />
    </div>
  );
}

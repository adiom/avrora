import { Button } from '@/components/ui/button';

export function ExampleImport() {
  return (
    <div className="p-4">
      <h2>Компонент из другого проекта:</h2>
      <Button onClick={() => alert('Привет из Avrora!')}>Нажми меня!</Button>
    </div>
  );
}

import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function ForbiddenPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl text-center">
      <div className="mb-8">
        <h1 className="text-6xl font-bold text-muted-foreground mb-4">403</h1>
        <h2 className="text-2xl font-semibold mb-4">Доступ запрещен</h2>
        <p className="text-muted-foreground mb-8">
          У вас нет прав для просмотра этого документа. Возможно, он приватный
          или был удален.
        </p>
      </div>

      <div className="space-y-4">
        <Button asChild>
          <Link href="/">Вернуться на главную</Link>
        </Button>

        <div className="text-sm text-muted-foreground">
          <p>Если вы считаете, что это ошибка, обратитесь к администратору.</p>
        </div>
      </div>
    </div>
  );
}

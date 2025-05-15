import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

interface AuthFormProps {
  defaultEmail?: string;
}

export function AuthForm({ defaultEmail }: AuthFormProps) {
  return (
    <form className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="email" className="text-sm font-medium">
          Email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={defaultEmail}
          placeholder="your@email.com"
          className="mt-1 block w-full appearance-none rounded-md border border-gray-300 px-3 py-2 placeholder-gray-400 shadow-sm focus:border-black focus:outline-none focus:ring-black dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 sm:text-sm"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="password" className="text-sm font-medium">
          Пароль
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className="mt-1 block w-full appearance-none rounded-md border border-gray-300 px-3 py-2 placeholder-gray-400 shadow-sm focus:border-black focus:outline-none focus:ring-black dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 sm:text-sm"
        />
      </div>
    </form>
  );
}

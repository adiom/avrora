'use client';

import { Button } from '@/components/ui/button';

interface SharedButtonProps {
  text: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export function SharedButton({
  text,
  onClick,
  variant = 'primary',
}: SharedButtonProps) {
  return (
    <Button
      onClick={onClick}
      className={
        variant === 'primary'
          ? 'bg-blue-500 hover:bg-blue-600'
          : 'bg-gray-500 hover:bg-gray-600'
      }
    >
      {text}
    </Button>
  );
}

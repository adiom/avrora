import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SetupPage from '@/app/setup/page';

// Mock Next.js modules
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

// Mock server actions
vi.mock('@/app/setup/actions', () => ({
  saveConfiguration: vi.fn(),
  runMigrations: vi.fn(),
  completeSetup: vi.fn(),
  generateNewAuthSecret: vi.fn(),
  getCurrentConfig: vi.fn(),
}));

// Mock UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 {...props}>{children}</h2>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
}));

describe('SetupPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('отображает форму настройки с предзаполненными значениями', () => {
    render(<SetupPage />);

    // Проверяем заголовок
    expect(screen.getByText('Настройка Авроры')).toBeInTheDocument();

    // Проверяем предзаполненные поля
    expect(
      screen.getByDisplayValue('postgres://postgres:122887@localhost:5432/AI'),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('redis://localhost:6379'),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue(
        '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',
      ),
    ).toBeInTheDocument();

    // Проверяем кнопки
    expect(screen.getByText('Сгенерировать')).toBeInTheDocument();
    expect(screen.getByText('Сохранить конфигурацию')).toBeInTheDocument();
  });

  it('позволяет редактировать поля формы', () => {
    render(<SetupPage />);

    const postgresInput = screen.getByDisplayValue(
      'postgres://postgres:122887@localhost:5432/AI',
    );
    const redisInput = screen.getByDisplayValue('redis://localhost:6379');
    const apiKeyInput = screen.getByDisplayValue(
      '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',
    );

    // Изменяем значения
    fireEvent.change(postgresInput, {
      target: { value: 'postgres://test:test@localhost:5432/test' },
    });
    fireEvent.change(redisInput, {
      target: { value: 'redis://localhost:6380' },
    });
    fireEvent.change(apiKeyInput, { target: { value: 'test-api-key' } });

    // Проверяем, что значения изменились
    expect(postgresInput).toHaveValue(
      'postgres://test:test@localhost:5432/test',
    );
    expect(redisInput).toHaveValue('redis://localhost:6380');
    expect(apiKeyInput).toHaveValue('test-api-key');
  });

  it('показывает предупреждение о стирании данных при повторной настройке', async () => {
    const { getCurrentConfig } = await import('@/app/setup/actions');
    vi.mocked(getCurrentConfig).mockResolvedValue({
      postgresUrl: 'existing-url',
      redisUrl: 'existing-redis',
      authSecret: 'existing-secret',
      openrouterApiKey: 'existing-key',
      embeddingApiUrl: null,
      embeddingModel: null,
      embeddingDimensions: null,
      telegramBotToken: null,
      botToken: null,
    });

    render(<SetupPage />);

    // Ждем загрузки конфигурации
    await waitFor(() => {
      expect(
        screen.getByText('⚠️ Внимание! Стирание данных'),
      ).toBeInTheDocument();
    });

    // Проверяем кнопки подтверждения
    expect(screen.getByText('Понял, продолжить настройку')).toBeInTheDocument();
    expect(screen.getByText('Отмена')).toBeInTheDocument();
  });

  it('позволяет сгенерировать новый AUTH_SECRET', async () => {
    const { generateNewAuthSecret } = await import('@/app/setup/actions');
    vi.mocked(generateNewAuthSecret).mockResolvedValue('new-generated-secret');

    render(<SetupPage />);

    const generateButton = screen.getByText('Сгенерировать');
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(generateNewAuthSecret).toHaveBeenCalled();
    });
  });

  it('показывает прогресс настройки', () => {
    render(<SetupPage />);

    // Проверяем индикатор прогресса
    expect(screen.getByText('Настройка')).toBeInTheDocument();
    expect(screen.getByText('Миграции')).toBeInTheDocument();
    expect(screen.getByText('Готово')).toBeInTheDocument();
  });
});

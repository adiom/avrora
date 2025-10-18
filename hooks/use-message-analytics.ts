import useSWR from 'swr';
import type { MessageAnalytics } from '@/lib/db/schema';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function useMessageAnalytics(messageId: string) {
  const { data, error, isLoading } = useSWR<MessageAnalytics>(
    messageId ? `/api/analytics/${messageId}` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );

  return {
    analytics: data,
    isLoading,
    error,
  };
}

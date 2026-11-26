'use client';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import { App as AntApp } from 'antd';
import { SessionProvider } from 'next-auth/react';
import { useState } from 'react';

import { trpc } from '@/lib/trpc/client';

function errorText(error: unknown): string {
  if (error instanceof Error && error.message !== '') {
    return error.message;
  }

  return 'Не удалось загрузить данные';
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const { message } = AntApp.useApp();

  const [queryClient] = useState(
    () =>
      new QueryClient({
        // Ошибки мутаций показывают формы; глобально — только запросы.
        queryCache: new QueryCache({ onError: (error) => void message.error(errorText(error)) }),
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
            staleTime: 30_000,
          },
        },
      }),
  );

  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [httpBatchLink({ url: '/api/trpc' })],
    }),
  );

  return (
    <SessionProvider>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </trpc.Provider>
    </SessionProvider>
  );
}

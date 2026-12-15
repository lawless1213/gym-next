"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/widgets/Toaster/Toaster";

/**
 * Data layer of the admin panel: a plain in-memory query cache (no IndexedDB persistence like the app's
 * QueryProvider — admin data is other people's and must not stay on the device) and toasts.
 */
export function AdminProviders({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}

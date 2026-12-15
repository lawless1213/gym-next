"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/widgets/Toaster/Toaster";

/**
 * Data layer of the admin panel: a plain in-memory query cache (no IndexedDB persistence like the app's
 * QueryProvider — admin data is other people's and must not stay on the device) and toasts.
 */
export function AdminProviders({ children }: { children: React.ReactNode }) {
  // Admin actions invalidate what they change, so cached data only goes stale through other admins or the app
  // itself; 5 minutes keeps reopening a card or switching sections free of repeat requests.
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } } }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}

"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { AuthDialogProvider } from "@/components/AuthDialog";
import { AuthProvider, ChatSocketProvider } from "@/lib/contexts";
import { getQueryClient } from "@/lib/get-query-client";

export const Providers = ({ children }: { children: React.ReactNode }) => {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthDialogProvider>
        <AuthProvider>
          <ChatSocketProvider>{children}</ChatSocketProvider>
        </AuthProvider>
      </AuthDialogProvider>
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
};

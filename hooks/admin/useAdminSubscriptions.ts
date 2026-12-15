"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AdminError, useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { grantPremiumByEmail, listSubscriptions } from "@/lib/server/actions/admin/subscriptions";

async function idTokenOf(user: ReturnType<typeof useAuth>["user"]): Promise<string> {
  if (!user) throw new AdminError("INVALID_SESSION");
  return user.getIdToken();
}

export function useAdminSubscriptions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.subscriptions(),
    queryFn: async () => {
      const result = await listSubscriptions(await idTokenOf(user));
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
}

/** Grant by email; the toast says whether it was a new subscription or an extension. */
export function useGrantPremiumByEmail(success: (extended: boolean) => string, notFound: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async (input: { email: string; days: number; note: string | null }) => {
      const result = await grantPremiumByEmail(await idTokenOf(user), input);
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    onSuccess: ({ extended }) => {
      toast.success(success(extended));
      return Promise.all(
        [queryKeys.admin.subscriptions(), queryKeys.admin.users(), queryKeys.admin.log()].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    // NOT_FOUND here means no account with that email, which the generic text doesn't say.
    onError: (error) =>
      toast.error(error instanceof AdminError && error.code === "NOT_FOUND" ? notFound : errorMessage(error)),
  });
}

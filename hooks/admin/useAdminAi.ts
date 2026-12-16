"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AdminError, useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { getAdminAiLimits, getAiStats, saveAiLimits } from "@/lib/server/actions/admin/ai";
import { DEFAULT_AI_LIMITS, type AiLimits } from "@/lib/config/aiLimits";

export function useAdminAiStats() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.ai(),
    queryFn: async () => {
      if (!user) throw new AdminError("INVALID_SESSION");
      const result = await getAiStats(await user.getIdToken());
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
}

/**
 * Limits in effect, for every admin view that shows "x / limit". Until loaded (or if loading fails) the defaults
 * from code are shown, which is what the server uses without a config document.
 */
export function useAdminAiLimits() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: queryKeys.admin.aiLimits(),
    queryFn: async () => {
      if (!user) throw new AdminError("INVALID_SESSION");
      const result = await getAdminAiLimits(await user.getIdToken());
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
  return { ...query, limits: query.data ?? DEFAULT_AI_LIMITS };
}

export function useSaveAiLimits(success: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async (limits: AiLimits) => {
      if (!user) throw new AdminError("INVALID_SESSION");
      const result = await saveAiLimits(await user.getIdToken(), limits);
      if (!result.ok) throw new AdminError(result.error);
    },
    onSuccess: () => {
      toast.success(success);
      // Everything that shows limits, plus the audit log entry.
      return Promise.all(
        [queryKeys.admin.ai(), queryKeys.admin.users(), queryKeys.admin.log()].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

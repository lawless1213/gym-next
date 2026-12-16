"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { AdminError } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { getAiStats } from "@/lib/server/actions/admin/ai";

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

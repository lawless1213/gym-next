"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { AdminError } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { getOverview } from "@/lib/server/actions/admin/overview";

/** Users and activity for the admin overview; Premium, AI and the catalog come from their sections' hooks. */
export function useAdminOverview() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.overview(),
    queryFn: async () => {
      if (!user) throw new AdminError("INVALID_SESSION");
      const result = await getOverview(await user.getIdToken());
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
}

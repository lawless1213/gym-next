"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { AdminError, useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { grantAdminByEmail, listAdminLog, listAdmins, revokeAdmin } from "@/lib/server/actions/admin/admins";
import type { AdminLogType } from "@/lib/admin/admins";

async function idTokenOf(user: ReturnType<typeof useAuth>["user"]): Promise<string> {
  if (!user) throw new AdminError("INVALID_SESSION");
  return user.getIdToken();
}

export function useAdminList() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.admins(),
    queryFn: async () => {
      const result = await listAdmins(await idTokenOf(user));
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
}

export type AdminLogFilters = { type: AdminLogType | null; adminUid: string | null; user: string };

/** Audit log for the filters, page by page ("Show more"). */
export function useAdminLog(filters: AdminLogFilters) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: queryKeys.admin.logList(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const result = await listAdminLog(await idTokenOf(user), { ...filters, cursor: pageParam });
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    getNextPageParam: (page) => page.nextCursor,
    enabled: !!user,
  });
}

/** Grant or revoke; refreshes the admin list, the log and the users section (its "Admins" filter and cards). */
function useAccessMutation<A>(
  action: (idToken: string, arg: A) => ReturnType<typeof revokeAdmin>,
  success: string,
  notFound?: string,
) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async (arg: A) => {
      const result = await action(await idTokenOf(user), arg);
      if (!result.ok) throw new AdminError(result.error);
    },
    onSuccess: () => {
      toast.success(success);
      return Promise.all(
        [queryKeys.admin.admins(), queryKeys.admin.log(), queryKeys.admin.users()].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: (error) =>
      toast.error(
        notFound && error instanceof AdminError && error.code === "NOT_FOUND" ? notFound : errorMessage(error),
      ),
  });
}

/** `notFound`: shown when no account has that email. */
export const useGrantAdmin = (success: string, notFound: string) =>
  useAccessMutation((idToken: string, email: string) => grantAdminByEmail(idToken, { email }), success, notFound);

export const useRevokeAdmin = (success: string) => useAccessMutation(revokeAdmin, success);

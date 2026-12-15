"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { useAuth } from "@/hooks/useAuth";
import { queryKeys } from "@/lib/queryKeys";
import { getAdminUser, listAdminUsers } from "@/lib/server/actions/admin/users";
import type { AdminErrorCode, AdminResult } from "@/lib/errors/admin";
import type { AdminUserFilter } from "@/lib/admin/users";

/** An admin action answered with an error code; the UI translates it via `admin.errors.<code>`. */
export class AdminError extends Error {
  constructor(public code: AdminErrorCode) {
    super(code);
  }
}

async function idTokenOf(user: User | null): Promise<string> {
  if (!user) throw new AdminError("INVALID_SESSION");
  return user.getIdToken();
}

export function useAdminErrorMessage() {
  const t = useTranslations("admin.errors");
  return (error: unknown) => t(error instanceof AdminError ? error.code : "FAILED");
}

/** Users list for a filter/search, page by page ("Show more"). */
export function useAdminUserList(filter: AdminUserFilter, query: string) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: queryKeys.admin.userList(filter, query),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const result = await listAdminUsers(await idTokenOf(user), { filter, query, cursor: pageParam });
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    getNextPageParam: (page) => page.nextCursor,
    enabled: !!user,
  });
}

/** Details for the expanded card; loaded only while it is open. */
export function useAdminUser(uid: string, enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.user(uid),
    queryFn: async () => {
      const result = await getAdminUser(await idTokenOf(user), uid);
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: enabled && !!user,
  });
}

/**
 * Runs an admin action, then refreshes every admin users query and shows a toast.
 * `success` picks the confirmation text from the argument (e.g. "granted" vs "extended").
 */
export function useAdminUserAction<A>(
  action: (idToken: string, arg: A) => Promise<AdminResult>,
  success: (arg: A) => string,
) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async (arg: A) => {
      const result = await action(await idTokenOf(user), arg);
      if (!result.ok) throw new AdminError(result.error);
    },
    onSuccess: (_data, arg) => {
      toast.success(success(arg));
      // The Admins and Subscriptions pages show admin rights, the audit log and Premium, which these change too.
      return Promise.all(
        [queryKeys.admin.users(), queryKeys.admin.admins(), queryKeys.admin.log(), queryKeys.admin.subscriptions()].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

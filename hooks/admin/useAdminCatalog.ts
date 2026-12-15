"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { toast } from "sonner";
import { storage } from "@/lib/config/firebaseConfig";
import { useAuth } from "@/hooks/useAuth";
import { AdminError, useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { queryKeys } from "@/lib/queryKeys";
import { resizeImage } from "@/lib/dom/resizeImage";
import {
  bulkUpdateCatalog,
  listCatalog,
  saveCatalogExercise,
  setCatalogExerciseStatus,
  type CatalogBulkResult,
} from "@/lib/server/actions/admin/catalog";
import { CATALOG_BULK_LIMIT, CATALOG_IMAGE_DIR, type CatalogExerciseInput } from "@/lib/admin/catalog";
import type { ExerciseEquipment, ExerciseStatus } from "@/types/exercise";

async function idTokenOf(user: ReturnType<typeof useAuth>["user"]): Promise<string> {
  if (!user) throw new AdminError("INVALID_SESSION");
  return user.getIdToken();
}

/** The whole catalog (drafts and archived included); search and filters run on it in the browser. */
export function useAdminCatalog() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.admin.catalog(),
    queryFn: async () => {
      const result = await listCatalog(await idTokenOf(user));
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    enabled: !!user,
  });
}

/** Image chosen in the editor: an already stored URL, a new file to upload, or none. */
export type CatalogImage = { kind: "url"; url: string } | { kind: "file"; file: File } | { kind: "none" };

export type CatalogSaveArg = {
  id: string | null;
  exercise: Omit<CatalogExerciseInput, "imageUrl">;
  image: CatalogImage;
  status?: ExerciseStatus;
};

/**
 * Saves the editor: uploads a new image first (resized to WebP, straight to Storage — storage.rules lets admins write
 * preview/catalog/), then creates or updates the exercise. The image is uploaded only on save, so a cancelled edit
 * leaves no file behind.
 */
export function useSaveCatalogExercise(success: (arg: CatalogSaveArg) => string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async ({ id, exercise, image, status }: CatalogSaveArg) => {
      const idToken = await idTokenOf(user);
      let imageUrl: string | null = image.kind === "url" ? image.url : null;
      if (image.kind === "file") {
        const blob = await resizeImage(image.file);
        const ext = blob.type === "image/webp" ? "webp" : (image.file.name.split(".").pop() ?? "img");
        const stored = await uploadBytes(ref(storage, `${CATALOG_IMAGE_DIR}/${crypto.randomUUID()}.${ext}`), blob, {
          contentType: blob.type,
          cacheControl: "public, max-age=31536000, immutable",
        });
        imageUrl = await getDownloadURL(stored.ref);
      }
      const result = await saveCatalogExercise(idToken, { id, exercise: { ...exercise, imageUrl }, status });
      if (!result.ok) throw new AdminError(result.error);
      return result.data;
    },
    onSuccess: (_data, arg) => {
      toast.success(success(arg));
      return queryClient.invalidateQueries({ queryKey: queryKeys.admin.catalog() });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useSetCatalogStatus(success: (status: ExerciseStatus) => string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ExerciseStatus }) => {
      const result = await setCatalogExerciseStatus(await idTokenOf(user), { id, status });
      if (!result.ok) throw new AdminError(result.error);
    },
    onSuccess: (_data, { status }) => {
      toast.success(success(status));
      return queryClient.invalidateQueries({ queryKey: queryKeys.admin.catalog() });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export type CatalogBulkChange = { equipment: ExerciseEquipment | null } | { status: ExerciseStatus };

/** Bulk equipment / status change for the selected exercises; the caller decides the toast and the selection. */
export function useBulkUpdateCatalog() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const errorMessage = useAdminErrorMessage();
  return useMutation({
    mutationFn: async ({ ids, change }: { ids: string[]; change: CatalogBulkChange }): Promise<CatalogBulkResult> => {
      const idToken = await idTokenOf(user);
      const total: CatalogBulkResult = { updated: [], missing: [] };
      // The server takes CATALOG_BULK_LIMIT ids per call; bigger selections go in chunks, one after another.
      for (let i = 0; i < ids.length; i += CATALOG_BULK_LIMIT) {
        const result = await bulkUpdateCatalog(idToken, { ids: ids.slice(i, i + CATALOG_BULK_LIMIT), change });
        if (!result.ok) throw new AdminError(result.error);
        total.updated.push(...result.data.updated);
        total.missing.push(...result.data.missing);
      }
      return total;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.catalog() }),
    onError: (error) => toast.error(errorMessage(error)),
  });
}

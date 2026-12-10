"use client";

import { ModalWrapper } from "../ModalWrapper";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import { IconUpload } from "@tabler/icons-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { userFormData, userSchema } from "@/lib/schemas";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { updateUserProfile } from "@/lib/mutations/user";
import { useModal } from "../ModalProvider";
import { queryKeys } from "@/lib/queryKeys";

export function UserEditModal() {
  const tComponents = useTranslations("components");
  const t = useTranslations("userEdit.modal");
  const { params } = useUserPreferences();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { close } = useModal();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isValid, isDirty },
  } = useForm<userFormData>({
    resolver: zodResolver(userSchema),
    mode: "onChange",
    defaultValues: {
      photo: params.avatarUrl ?? undefined,
      name: user?.displayName || "",
      height: params?.height ? Number(params?.height) : undefined,
    },
  });

  const { ref: nameRef, ...titleRest } = register("name");
  const { ref: heightRef, ...heightRest } = register("height", {
    setValueAs: (value) => (value === "" ? undefined : Number(value)),
  });

  const onSubmit = async (data: userFormData) => {
    try {
      if (!user) throw new Error("Not authenticated");

      const photoToSave = data.photo instanceof File ? data.photo : undefined;

      await updateUserProfile(user.uid, {
        avatarFile: photoToSave,
        displayName: data.name,
        height: data.height,
      });

      await queryClient.invalidateQueries({
        queryKey: queryKeys.userParams(user.uid),
      });

      toast.success(t("success"));
      close();
    } catch (err) {
      toast.error(t("error"));
      console.error(err);
    }
  };

  const avatarUrl = user?.photoURL || params.avatarUrl;

  return (
    <ModalWrapper
      modalType="userEdit"
      title={t("title")}>
      <div className="flex flex-col gap-4">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="static flex flex-1 flex-col">
          <div className="mb-10 flex-1 space-y-2">
            <Controller
              name="photo"
              control={control}
              render={({ field: { onChange, value } }) => {
                const previewUrl =
                  value instanceof File
                    ? URL.createObjectURL(value)
                    : typeof value === "string"
                      ? value
                      : avatarUrl || null;
                return (
                  <label className="group flex cursor-pointer flex-col items-center">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-secondary">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="Preview"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-primary/60">
                          <span className="text-2xl font-bold tracking-widest text-white">
                            {user?.displayName ? user?.displayName.slice(0, 1) : t("user").slice(0, 1)}
                          </span>
                        </div>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onChange(e.target.files?.[0])}
                    />
                    <span className="mt-1 flex items-center gap-2 text-sm font-medium transition-[0.2s] group-hover:text-primary">
                      <IconUpload className="h-4 w-4" />
                      {value ? t("changePicture") : t("addPicture")}
                    </span>
                    {errors.photo?.message && <p className="min-h-5 text-xs text-red-500">{errors.photo?.message}</p>}
                  </label>
                );
              }}
            />

            <Input
              ref={nameRef}
              input={{
                ...titleRest,
                id: "title",
                placeholder: t("name"),
                error: errors.name?.message && tComponents("forms." + errors.name?.message),
              }}
            />

            <Input
              ref={heightRef}
              input={{
                ...heightRest,
                type: "tel",
                id: "height",
                placeholder: t("height"),
                error: errors.height?.message && tComponents("forms." + errors.height?.message),
              }}
            />
          </div>

          <Button
            type="submit"
            disabled={isSubmitting || !isDirty || !isValid}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            size="lg">
            {t("submit")}
          </Button>
        </form>
      </div>
    </ModalWrapper>
  );
}

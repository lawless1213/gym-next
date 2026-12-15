"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { IconArrowLeft, IconUpload, IconX } from "@tabler/icons-react";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import { TextArea } from "@/components/shared/form/Textarea";
import { Select } from "@/components/shared/form/Select";
import { ChipGroup } from "@/components/shared/form/ChipGroup";
import { EXERCISE_EQUIPMENT, MUSCLE_GROUPS } from "@/data/exercise";
import {
  catalogExerciseSchema,
  catalogName,
  type AdminCatalogItem,
  type CatalogExerciseInput,
} from "@/lib/admin/catalog";
import {
  useSaveCatalogExercise,
  useSetCatalogStatus,
  type CatalogImage,
  type CatalogSaveArg,
} from "@/hooks/admin/useAdminCatalog";
import type { ExerciseStatus } from "@/types/exercise";
import { ConfirmButton } from "../ConfirmButton";
import { CatalogThumb, StatusDot } from "./CatalogParts";

const formSchema = catalogExerciseSchema.omit({ imageUrl: true });
type FormValues = Omit<CatalogExerciseInput, "imageUrl">;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // storage.rules limit
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function toForm(item: AdminCatalogItem | null): FormValues {
  return {
    name: { uk: item?.name.uk ?? "", en: item?.name.en ?? "" },
    description: { uk: item?.description.uk ?? "", en: item?.description.en ?? "" },
    muscleGroups: item?.muscleGroups ?? [],
    equipment: item?.equipment ?? null,
  };
}

const toImage = (item: AdminCatalogItem | null): CatalogImage =>
  item?.imageUrl ? { kind: "url", url: item.imageUrl } : { kind: "none" };

type CatalogEditorProps = {
  /** null creates a new exercise. */
  item: AdminCatalogItem | null;
  onCreated: (id: string) => void;
  onCancel: () => void;
};

/** Editor of one catalog exercise (roadmap 5.2): content, image, equipment and status actions. */
export function CatalogEditor({ item, onCreated, onCancel }: CatalogEditorProps) {
  const t = useTranslations("admin.catalog");
  const tMuscles = useTranslations("components.muscleGroups");
  const tEquipment = useTranslations("components.equipmentGroups");
  const format = useFormatter();
  const locale = useLocale();
  const id = item?.id ?? "new";

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: toForm(item) });

  const [image, setImage] = useState<CatalogImage>(() => toImage(item));
  const [imageError, setImageError] = useState<string | null>(null);

  // After a save the list refetches: show what is stored now (also drops the local file preview).
  useEffect(() => {
    reset(toForm(item));
    setImage(toImage(item));
    // `updatedAt` changes on every save; the item object itself changes on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.updatedAt]);

  const previewUrl = useMemo(
    () => (image.kind === "file" ? URL.createObjectURL(image.file) : image.kind === "url" ? image.url : null),
    [image],
  );
  useEffect(
    () => () => {
      if (image.kind === "file" && previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [image, previewUrl],
  );

  const imageChanged = image.kind === "file" || (image.kind === "none") !== !item?.imageUrl;
  const dirty = isDirty || imageChanged;

  const save = useSaveCatalogExercise(({ id: savedId, status }: CatalogSaveArg) =>
    t(`done.${savedId === null ? "created" : "saved"}${status === "published" ? "Published" : ""}`),
  );
  const setStatus = useSetCatalogStatus((status) =>
    t(`done.${status === "draft" && item?.status === "archived" ? "restored" : status}`),
  );
  const busy = save.isPending || setStatus.isPending;

  const submit = (status?: ExerciseStatus) =>
    handleSubmit((values) =>
      save.mutate(
        { id: item?.id ?? null, exercise: values, image, status },
        { onSuccess: ({ id: savedId }) => item === null && onCreated(savedId) },
      ),
    );

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setImageError(t("editor.imageWrongType"));
    if (file.size > MAX_IMAGE_BYTES) return setImageError(t("editor.imageTooLarge"));
    setImageError(null);
    setImage({ kind: "file", file });
  };

  const fieldId = (name: string) => `catalog-${id}-${name}`;
  // Text fields are uncontrolled: the shared Input/TextArea take the ref separately from their props.
  const fields = Object.fromEntries(
    (["name.uk", "name.en", "description.uk", "description.en"] as const).map((name) => {
      const { ref, ...rest } = register(name);
      return [name, { ref, rest }];
    }),
  ) as Record<
    "name.uk" | "name.en" | "description.uk" | "description.en",
    { ref: ReturnType<typeof register>["ref"]; rest: Omit<ReturnType<typeof register>, "ref"> }
  >;

  return (
    // @container: two-column fields only where the editor itself is wide (full screen on a tablet), not in the side panel.
    <form
      aria-label={t("editor.label")}
      onSubmit={submit()}
      className="@container flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-primary/30">
      <div className="flex items-start gap-2">
        {/* Below 1440 px the editor replaces the list, so it gets a way back; in the side panel it's a close button. */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("editor.back")}
          className="-ml-2 min-[1440px]:hidden"
          onClick={onCancel}>
          <IconArrowLeft aria-hidden />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="truncate text-lg font-bold text-foreground">
            {item ? catalogName(item, locale) || t("untitled") : t("new")}
          </h2>
          {item && (
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <StatusDot
                status={item.status}
                label
              />
              {item.updatedAt && (
                <span>{t("updated", { date: format.dateTime(item.updatedAt, { dateStyle: "medium" }) })}</span>
              )}
              <span className="font-mono">{t("editor.id", { id: item.id })}</span>
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("editor.close")}
          className="-mr-2 hidden min-[1440px]:inline-flex"
          onClick={onCancel}>
          <IconX aria-hidden />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <CatalogThumb
          src={previewUrl}
          size={80}
          alt={t("editor.imageAlt")}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex">
              <input
                type="file"
                accept={IMAGE_TYPES.join(",")}
                className="peer sr-only"
                onChange={(e) => {
                  pickImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <span className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border px-4 text-sm font-medium whitespace-nowrap peer-focus-visible:ring-2 peer-focus-visible:ring-primary hover:bg-secondary">
                <IconUpload
                  aria-hidden
                  className="size-4"
                />
                {previewUrl ? t("editor.changeImage") : t("editor.addImage")}
              </span>
            </label>
            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setImageError(null);
                  setImage({ kind: "none" });
                }}>
                {t("editor.removeImage")}
              </Button>
            )}
          </div>
          <p className={imageError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {imageError ?? t("editor.imageHint")}
          </p>
        </div>
      </div>

      <div className="grid gap-x-4 gap-y-2 @xl:grid-cols-2">
        <Input
          ref={fields["name.uk"].ref}
          input={{
            ...fields["name.uk"].rest,
            id: fieldId("name-uk"),
            label: t("editor.nameUk"),
            error: errors.name?.uk ? t("errors.nameUk") : undefined,
            autoComplete: "off",
          }}
        />
        <Input
          ref={fields["name.en"].ref}
          input={{
            ...fields["name.en"].rest,
            id: fieldId("name-en"),
            label: t("editor.nameEn"),
            error: errors.name?.en ? t("errors.nameEn") : undefined,
            autoComplete: "off",
          }}
        />
        <TextArea
          ref={fields["description.uk"].ref}
          textarea={{
            ...fields["description.uk"].rest,
            id: fieldId("description-uk"),
            label: t("editor.descriptionUk"),
            rows: 4,
            error: errors.description?.uk ? t("errors.description") : undefined,
          }}
        />
        <TextArea
          ref={fields["description.en"].ref}
          textarea={{
            ...fields["description.en"].rest,
            id: fieldId("description-en"),
            label: t("editor.descriptionEn"),
            rows: 4,
            error: errors.description?.en ? t("errors.description") : undefined,
          }}
        />
      </div>

      <Controller
        control={control}
        name="muscleGroups"
        render={({ field }) => (
          <ChipGroup
            id={fieldId("muscles")}
            label={t("editor.muscles")}
            items={MUSCLE_GROUPS}
            value={field.value}
            onChange={field.onChange}
            formatLabel={(m) => tMuscles(m)}
            error={errors.muscleGroups ? t("errors.muscles") : undefined}
          />
        )}
      />
      {item && item.unknownMuscles.length > 0 && (
        <p className="text-sm text-amber-500">{t("editor.unknownMuscles", { list: item.unknownMuscles.join(", ") })}</p>
      )}

      <div className="flex flex-col gap-1">
        <Controller
          control={control}
          name="equipment"
          render={({ field }) => (
            <Select
              input={{
                id: fieldId("equipment"),
                label: t("editor.equipment"),
                searchable: false,
                value: field.value ?? "",
                onChange: (value) => field.onChange(value === "" ? null : value),
                options: [
                  { value: "", label: t("editor.equipmentNone") },
                  ...EXERCISE_EQUIPMENT.map((e) => ({ value: e, label: tEquipment(e) })),
                ],
              }}
            />
          )}
        />
        <p className="text-xs text-muted-foreground">{t("editor.equipmentHint")}</p>
      </div>

      <div className="flex flex-wrap items-start gap-2 border-t border-border pt-4">
        {item === null ? (
          <>
            <Button
              type="submit"
              disabled={busy}>
              {t("editor.saveDraft")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={submit("published")}>
              {t("editor.savePublish")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onCancel}>
              {t("editor.cancel")}
            </Button>
          </>
        ) : (
          <>
            <Button
              type="submit"
              disabled={busy || !dirty}>
              {t("editor.save")}
            </Button>
            {item.status === "draft" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={submit("published")}>
                {dirty ? t("editor.savePublish") : t("editor.publish")}
              </Button>
            )}
            {item.status === "published" && (
              <ConfirmButton
                label={t("editor.unpublish")}
                question={t("editor.confirmUnpublish")}
                disabled={busy}
                tone="warning"
                onConfirm={() => setStatus.mutate({ id: item.id, status: "draft" })}
              />
            )}
            {item.status === "archived" ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setStatus.mutate({ id: item.id, status: "draft" })}>
                {t("editor.restore")}
              </Button>
            ) : (
              <ConfirmButton
                label={t("editor.archive")}
                question={t("editor.confirmArchive")}
                disabled={busy}
                tone="warning"
                onConfirm={() => setStatus.mutate({ id: item.id, status: "archived" })}
              />
            )}
          </>
        )}
      </div>
    </form>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { IconEdit } from "@tabler/icons-react";
import { useModal } from "@/components/modals/ModalProvider";
import ButtonAdd from "@/components/widgets/ButtonAdd";
import { useRouter } from "next/navigation";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";

export default function NewMeasurements() {
  const router = useRouter();
  const { params } = useUserPreferences();

  const t = useTranslations("stats");
  const { open } = useModal();

  return (
    <ButtonAdd
      onClick={() => (params.subscribed.isActive ? open("progress") : router.push("/settings?tab=subscribe"))}
      ariaLabel={t("progress.buttonAdd")}
      icon={<IconEdit className="size-6" />}
    />
  );
}

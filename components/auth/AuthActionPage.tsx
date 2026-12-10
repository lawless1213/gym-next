"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { applyActionCode } from "firebase/auth";
import { auth } from "@/lib/config/firebaseConfig";
import { Button } from "@/components/shared/Button";
import { useTranslations } from "next-intl";
import { useModal } from "@/components/modals/ModalProvider";

export default function AuthActionPage() {
  const t = useTranslations("auth.page");
  const { open } = useModal();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const oobCode = searchParams.get("oobCode");
  const isValidLink = !!oobCode && mode === "verifyAndChangeEmail";
  const [status, setStatus] = useState<"loading" | "success" | "error">(isValidLink ? "loading" : "error");

  useEffect(() => {
    if (!oobCode || !isValidLink) return; // initial state is already "error"

    const verifyEmailChange = async () => {
      try {
        await applyActionCode(auth, oobCode);

        if (auth.currentUser) {
          await auth.signOut();
        }

        setStatus("success");
      } catch (error) {
        console.error(error);
        setStatus("error");
      }
    };

    verifyEmailChange();
  }, [isValidLink, oobCode]);

  if (status === "loading") {
    return (
      <div className="flex flex-col items-center justify-center">
        <p>{t("confirming")}</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-center justify-center space-y-4">
        <h1 className="text-xl font-bold text-error">{t("confirmingError")}</h1>
        <p>{t("linkOld")}</p>
        <Button onClick={() => open("auth")}>{t("login")}</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <h1 className="text-2xl font-bold text-success">{t("confirmingSuccess")}</h1>
      <p>{t("repeatLogin")}</p>
      <Button onClick={() => open("auth")}>{t("login")}</Button>
    </div>
  );
}

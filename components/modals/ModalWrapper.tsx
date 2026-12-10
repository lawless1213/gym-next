"use client";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useModal } from "@/components/modals/ModalProvider";
import clsx from "clsx";
import { IconX } from "@tabler/icons-react";
import { ModalType } from "@/components/modals/ModalRenderer";
import { Button } from "@/components/shared/Button";
import { PopoverLayerContext } from "@/components/shared/PopoverLayer";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Props = {
  modalType: ModalType;
  children: React.ReactNode;
  /** Shown in the header; also names the dialog for screen readers (as `aria-label` when `header` is false). */
  title?: string | React.ReactNode;
  header?: boolean;
  classes?: string;
  contentClasses?: string;
  size?: "default" | "large" | "high";
};

export function ModalWrapper({
  modalType,
  children,
  classes,
  contentClasses,
  size = "default",
  title,
  header = true,
}: Props) {
  const t = useTranslations("components.modal");
  const { type, close } = useModal();
  const isOpen = type === modalType;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [popoverLayer, setPopoverLayer] = useState<HTMLDivElement | null>(null);

  useBodyScrollLock(isOpen);
  useDialogFocus(isOpen, dialogRef, panelRef);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // A nested control (open Select menu) handles Escape itself and marks it with preventDefault.
      if (e.key === "Escape" && !e.defaultPrevented) close();
    };

    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  const labelProps =
    header && title ? { "aria-labelledby": titleId } : { "aria-label": typeof title === "string" ? title : undefined };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="overlay"
            aria-hidden
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-muted-foreground/5 backdrop-blur-sm"
          />
          <div
            key="dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            {...labelProps}
            className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center">
            <motion.div
              key="modal"
              ref={panelRef}
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95, y: -100 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 16 }}
              transition={{
                type: "spring",
                stiffness: 400,
                damping: 30,
              }}
              className={clsx(
                "pointer-events-auto flex max-h-dvh w-[600px] max-w-screen flex-col rounded-b-xl bg-card shadow-xl shadow-card outline-none",
                classes,
                {
                  "h-dvh": size === "high",
                  "sm:h-[95dvh] sm:w-[90vw]": size === "large",
                },
              )}>
              <PopoverLayerContext.Provider value={popoverLayer}>
                {header && (
                  <div className="flex items-center justify-between border-b border-border p-3 sm:p-6">
                    <h2
                      id={titleId}
                      className="text-xl font-bold text-foreground">
                      {title}
                    </h2>
                    <Button
                      variant="outline"
                      size="icon-lg"
                      onClick={close}
                      aria-label={t("close")}>
                      <IconX className="size-5" />
                    </Button>
                  </div>
                )}
                <div
                  className={clsx(
                    "flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-6",
                    "transform-gpu will-change-transform",
                    contentClasses,
                  )}
                  // Hide the mobile keyboard when the user drags the content. Not onScroll: focusing a field scrolls
                  // the content too, and blurring then would drop keyboard focus out of the dialog.
                  onTouchMove={(e) => {
                    const active = document.activeElement;
                    if (
                      (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
                      !active.contains(e.target as Node)
                    ) {
                      active.blur();
                    }
                  }}>
                  {children}
                </div>
              </PopoverLayerContext.Provider>
            </motion.div>
            {/* Menus of Selects inside the modal portal here: inside the dialog, but outside the transformed panel,
                so `position: fixed` is relative to the viewport and the scroll container does not clip them. */}
            <div ref={setPopoverLayer} />
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

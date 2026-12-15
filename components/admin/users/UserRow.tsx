"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { IconChevronDown } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import type { AdminUserRow } from "@/lib/admin/users";
import { PREMIUM_DAILY_AI_LIMIT } from "@/lib/config/aiLimits";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";
import { UserCard } from "./UserCard";

type UserRowProps = {
  row: AdminUserRow;
  isMe: boolean;
  open: boolean;
  onToggle: () => void;
  onDeleted: () => void;
};

/** One accordion item: a summary button and, when open, the user card (only one is open at a time). */
export function UserRow({ row, isMe, open, onToggle, onDeleted }: UserRowProps) {
  const t = useTranslations("admin.users");
  const format = useFormatter();
  const panelId = `admin-user-${row.uid}`;
  const itemRef = useRef<HTMLLIElement>(null);

  // On a phone the opened card should start at the top of the screen. Runs after the expand animation, when the
  // previously open card above it has collapsed too, so the final position is known.
  const scrollIntoViewOnPhone = () => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    itemRef.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
  };
  const sub = row.subscription;

  // Re-renders once a minute so "active 5 minutes ago" stays right.
  const now = useNow({ updateInterval: 60_000 });

  // Provider ids are "password", "google.com", …; message keys can't contain dots.
  const providers = row.providers
    .map((p) => {
      const key = p.replace(/\.com$/, "");
      return t.has(`providers.${key}`) ? t(`providers.${key}`) : p;
    })
    .join(", ");
  const meta = [
    row.displayName,
    providers,
    row.createdAt && t("since", { date: format.dateTime(row.createdAt, { dateStyle: "medium" }) }),
    isMe ? t("you") : row.isAdmin && t("admin"),
    row.disabled && t("blocked"),
  ]
    .filter(Boolean)
    .join(" · ");

  const until = sub.isActive
    ? sub.plan === "lifetime" || sub.expiresAt === null
      ? t("noExpiry")
      : t("until", { date: format.dateTime(sub.expiresAt, { dateStyle: "medium" }) })
    : sub.status === "canceled"
      ? t("canceled")
      : sub.expiresAt
        ? t("expired", { date: format.dateTime(sub.expiresAt, { dateStyle: "medium" }) })
        : null;

  return (
    <li
      ref={itemRef}
      className={cn(
        "scroll-mt-3 overflow-hidden rounded-xl bg-card ring-1 transition-colors",
        open ? "ring-primary/40" : "ring-border",
      )}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 p-4 text-left hover:bg-secondary/40">
          <span className="flex min-w-0 flex-[1_1_16rem] flex-col">
            <span className={cn("truncate font-semibold", row.disabled ? "text-muted-foreground" : "text-foreground")}>
              {row.email ?? t("noEmail")}
            </span>
            <span className="truncate text-xs text-muted-foreground">{meta}</span>
          </span>
          <span className="flex w-36 flex-col items-start gap-1">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-bold",
                sub.isActive ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
              )}>
              {sub.isActive ? t("plan.premium") : t("plan.free")}
            </span>
            {until && (
              <span className={cn("text-xs", row.endsSoon ? "text-amber-500" : "text-muted-foreground")}>{until}</span>
            )}
          </span>
          <span className="w-32 text-sm text-muted-foreground">
            {sub.isActive
              ? t("aiPremium", { count: row.aiToday, limit: PREMIUM_DAILY_AI_LIMIT })
              : t("aiFree", { count: sub.freeAiTries, total: FREE_AI_TRIES })}
          </span>
          <span className="w-44 text-sm text-muted-foreground">
            {row.lastActiveAt
              ? t("lastActive", { time: format.relativeTime(row.lastActiveAt, now) })
              : t("neverActive")}
          </span>
          <IconChevronDown
            aria-hidden
            className={cn(
              "ml-auto size-5 shrink-0 text-muted-foreground transition-transform duration-250",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>
      {/* Same expand animation as the exercise and routine lists. Padding sits on the inner div so the
          height animates from a true 0. */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            id={panelId}
            className="overflow-hidden"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            onAnimationComplete={(definition) => {
              if (typeof definition === "object" && "height" in definition && definition.height === "auto") {
                scrollIntoViewOnPhone();
              }
            }}>
            <div className="px-4 pb-4">
              <UserCard
                uid={row.uid}
                onDeleted={onDeleted}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/shared/Button";
import { Select } from "@/components/shared/form/Select";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { useAuth } from "@/hooks/useAuth";
import { useAdminErrorMessage, useAdminUser, useAdminUserAction } from "@/hooks/admin/useAdminUsers";
import {
  cancelPremium,
  deleteUserAccount,
  grantPremium,
  resetAiDaily,
  restoreFreeTries,
  setAdmin,
  setDisabled,
} from "@/lib/server/actions/admin/users";
import { PREMIUM_DAILY_AI_LIMIT } from "@/lib/config/aiLimits";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";
import { ConfirmButton } from "../ConfirmButton";
import { PREMIUM_PERIODS, PREMIUM_REASONS } from "@/lib/admin/subscriptions";

const PERIODS = PREMIUM_PERIODS;
const REASONS = PREMIUM_REASONS;
/** Heights of the shared controls (Button h-9 / sm h-8, Select trigger), mirrored by the skeleton. */
const BUTTON_HEIGHT = 36;
const BUTTON_SM_HEIGHT = 32;
const SELECT_HEIGHT = 40;

/** `extend` only picks the toast text; the server decides grant vs extend itself. */
type GrantArg = Parameters<typeof grantPremium>[1] & { extend: boolean };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-background p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** A line of `text-sm` copy (20px line box). */
function TextBone({ width }: { width: string }) {
  return (
    <div className="flex h-5 items-center">
      <SkeletonBone
        width={width}
        height={12}
        br={6}
      />
    </div>
  );
}

/**
 * Same sections, titles and control heights as the loaded card (an inactive user, the common case), so the accordion
 * doesn't jump when the details arrive.
 */
function UserCardSkeleton() {
  const t = useTranslations("admin.users");
  const control = (height: number, key: number) => (
    <SkeletonBone
      key={key}
      height={height}
      br={8}
    />
  );
  return (
    <div
      role="status"
      aria-label={t("card.loading")}
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Section title={t("card.subscription")}>
        <TextBone width="60%" />
        <div className="flex flex-col gap-2">{[0, 1].map((i) => control(SELECT_HEIGHT, i))}</div>
        {control(BUTTON_HEIGHT, 2)}
      </Section>
      <Section title={t("card.ai")}>
        <TextBone width="75%" />
        {[0, 1].map((i) => control(BUTTON_HEIGHT, i))}
      </Section>
      <Section title={t("card.data")}>
        {/* The counts line usually wraps to two lines. */}
        <div className="flex flex-col">
          <TextBone width="90%" />
          <TextBone width="55%" />
        </div>
        <TextBone width="65%" />
        <TextBone width="50%" />
        <SkeletonBone
          width="8rem"
          height={BUTTON_SM_HEIGHT}
          br={8}
        />
      </Section>
      <Section title={t("card.access")}>{[0, 1, 2].map((i) => control(BUTTON_HEIGHT, i))}</Section>
    </div>
  );
}

/** Expanded part of a user row: details and every admin action for this user (roadmap 5.1). */
export function UserCard({ uid, onDeleted }: { uid: string; onDeleted: () => void }) {
  const t = useTranslations("admin.users");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const { user: me } = useAuth();
  const { data: user, isLoading, error } = useAdminUser(uid, true);
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("30");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("tester");

  const grant = useAdminUserAction(
    (idToken: string, { extend: _extend, ...input }: GrantArg) => grantPremium(idToken, input),
    ({ extend }) => t(extend ? "done.extend" : "done.grant"),
  );
  const cancel = useAdminUserAction(cancelPremium, () => t("done.cancel"));
  const resetDaily = useAdminUserAction(resetAiDaily, () => t("done.resetDaily"));
  const restoreTries = useAdminUserAction(restoreFreeTries, () => t("done.restoreTries"));
  const admin = useAdminUserAction(setAdmin, ({ value }) => t(value ? "done.makeAdmin" : "done.revokeAdmin"));
  const block = useAdminUserAction(setDisabled, ({ value }) => t(value ? "done.block" : "done.unblock"));
  const remove = useAdminUserAction(deleteUserAccount, () => t("done.delete"));

  if (isLoading) return <UserCardSkeleton />;
  if (error || !user) return <p className="text-sm text-destructive">{errorMessage(error)}</p>;

  const isMe = me?.uid === user.uid;
  const sub = user.subscription;
  const busy =
    grant.isPending ||
    cancel.isPending ||
    admin.isPending ||
    block.isPending ||
    remove.isPending ||
    resetDaily.isPending;
  const date = (ms: number) => format.dateTime(ms, { dateStyle: "medium" });

  const subText = sub.isActive
    ? sub.plan === "lifetime"
      ? t("card.subLifetime")
      : t("card.subActive", { date: date(sub.expiresAt ?? 0) })
    : sub.plan
      ? t("card.subInactive")
      : t("card.subNone");

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Section title={t("card.subscription")}>
        <p className="text-sm text-muted-foreground">{subText}</p>
        {sub.source && (
          <p className="text-sm text-muted-foreground">
            {t(`card.subSource.${sub.source}`)}
            {sub.note &&
              `: ${(REASONS as readonly string[]).includes(sub.note) ? t(`card.reasons.${sub.note}`) : sub.note}`}
          </p>
        )}
        {/* A lifetime plan has nothing to extend. */}
        {!(sub.isActive && sub.plan === "lifetime") && (
          <>
            <div className="flex flex-col gap-2">
              <Select
                input={{
                  ariaLabel: t("card.period"),
                  searchable: false,
                  value: period,
                  onChange: (value) => setPeriod(value as (typeof PERIODS)[number]),
                  options: PERIODS.map((p) => ({ value: p, label: t(`card.periods.${p}`) })),
                }}
              />
              <Select
                input={{
                  ariaLabel: t("card.reason"),
                  searchable: false,
                  value: reason,
                  onChange: (value) => setReason(value as (typeof REASONS)[number]),
                  options: REASONS.map((r) => ({ value: r, label: t(`card.reasons.${r}`) })),
                }}
              />
            </div>
            <Button
              type="button"
              disabled={busy}
              onClick={() => grant.mutate({ uid: user.uid, days: Number(period), note: reason, extend: sub.isActive })}>
              {sub.isActive ? t("card.extend") : t("card.grant")}
            </Button>
          </>
        )}
        {sub.isActive && (
          <ConfirmButton
            label={t("card.cancel")}
            question={t("card.confirm.cancel")}
            disabled={busy}
            tone="warning"
            onConfirm={() => cancel.mutate(user.uid)}
          />
        )}
      </Section>

      <Section title={t("card.ai")}>
        <p className="text-sm text-muted-foreground">
          {sub.isActive
            ? t("card.aiToday", { count: user.aiToday, limit: PREMIUM_DAILY_AI_LIMIT })
            : t("card.aiTries", { count: sub.freeAiTries, total: FREE_AI_TRIES })}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={busy || user.aiToday === 0}
          onClick={() => resetDaily.mutate(user.uid)}>
          {t("card.resetDaily")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || sub.freeAiTries >= FREE_AI_TRIES}
          onClick={() => restoreTries.mutate(user.uid)}>
          {t("card.restoreTries")}
        </Button>
      </Section>

      <Section title={t("card.data")}>
        <p className="text-sm text-muted-foreground">{t("card.counts", user.counts)}</p>
        <p className="text-sm text-muted-foreground">
          {user.lastWorkoutAt ? t("card.lastWorkout", { date: date(user.lastWorkoutAt) }) : t("card.noWorkouts")}
        </p>
        <p className="text-sm text-muted-foreground">
          {user.emailVerified ? t("card.emailVerified") : t("card.emailNotVerified")}
        </p>
        {/* The uid is what Firebase console, Sentry and the admin log use; copy it instead of showing it. */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() =>
            navigator.clipboard.writeText(user.uid).then(
              () => toast.success(t("card.uidCopied")),
              () => toast.error(t("card.uidCopyFailed")),
            )
          }>
          {t("card.copyUid")}
        </Button>
      </Section>

      <Section title={t("card.access")}>
        {isMe ? (
          <p className="text-sm text-muted-foreground">{t("card.selfNote")}</p>
        ) : (
          <>
            {user.isAdmin ? (
              <ConfirmButton
                label={t("card.revokeAdmin")}
                question={t("card.confirm.revokeAdmin")}
                disabled={busy}
                onConfirm={() => admin.mutate({ uid: user.uid, value: false })}
              />
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => admin.mutate({ uid: user.uid, value: true })}>
                {t("card.makeAdmin")}
              </Button>
            )}
            {user.disabled ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => block.mutate({ uid: user.uid, value: false })}>
                {t("card.unblock")}
              </Button>
            ) : (
              <ConfirmButton
                label={t("card.block")}
                question={t("card.confirm.block")}
                disabled={busy}
                tone="warning"
                onConfirm={() => block.mutate({ uid: user.uid, value: true })}
              />
            )}
            <ConfirmButton
              label={t("card.delete")}
              question={t("card.confirm.delete")}
              disabled={busy}
              tone="danger"
              onConfirm={() => remove.mutate(user.uid, { onSuccess: onDeleted })}
            />
          </>
        )}
      </Section>
    </div>
  );
}

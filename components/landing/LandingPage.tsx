import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { IconBarbell, IconCalendar, IconChartBar, IconSparkles } from "@tabler/icons-react";
import { buttonVariants } from "@/components/shared/Button";
import { LiveWorkoutDemo } from "./LiveWorkoutDemo";

// Placeholder landing (roadmap 3.13). The one moving part is the live workout in the hero; the rest stays quiet.
const FEATURES = [
  { key: "workouts", icon: IconBarbell },
  { key: "schedule", icon: IconCalendar },
  { key: "progress", icon: IconChartBar },
  { key: "ai", icon: IconSparkles },
] as const;

export async function LandingPage() {
  const t = await getTranslations("landing");

  return (
    <>
      <section className="grid items-center gap-12 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="flex flex-col gap-6">
          <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance text-foreground sm:text-6xl">
            {t("hero.title")}
          </h1>
          <p className="max-w-[46ch] text-base text-muted-foreground sm:text-lg">{t("hero.subtitle")}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/home?auth=register"
              className={buttonVariants({ size: "lg" })}>
              {t("hero.primary")}
            </Link>
            <Link
              href="/home"
              className={buttonVariants({ size: "lg", variant: "secondary" })}>
              {t("hero.secondary")}
            </Link>
          </div>
        </div>

        <LiveWorkoutDemo />
      </section>

      <section
        aria-labelledby="features-title"
        className="px-4 pb-20 sm:px-6">
        <h2
          id="features-title"
          className="mb-8 font-display text-2xl font-bold tracking-tight text-foreground">
          {t("features.title")}
        </h2>
        <ul className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {FEATURES.map(({ key, icon: Icon }) => (
            <li
              key={key}
              className="flex gap-4">
              <Icon
                aria-hidden
                className="mt-0.5 size-6 shrink-0 text-primary"
              />
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-foreground">{t(`features.${key}.title`)}</h3>
                <p className="max-w-[52ch] text-sm text-muted-foreground">{t(`features.${key}.description`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

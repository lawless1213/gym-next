"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useModal } from "@/components/modals/ModalProvider";
import type { AuthModalData } from "@/components/modals/auth";

const MODES = ["login", "register"] as const;
type Mode = (typeof MODES)[number];

function isMode(value: string | null): value is Mode {
  return MODES.includes(value as Mode);
}

/**
 * Opens the auth modal from a link: `/home?auth=login` or `/home?auth=register` (landing page header).
 * The param is removed afterwards so a reload or Back doesn't open it again. Signed-in users only lose the param.
 */
export function AuthQueryOpener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const { open } = useModal();
  const mode = searchParams.get("auth");
  // `open` changes identity on every ModalProvider render; handle each ?auth= link once.
  const handled = useRef(false);

  useEffect(() => {
    if (!mode) {
      handled.current = false;
      return;
    }
    if (loading || handled.current) return;
    handled.current = true;
    if (!user && isMode(mode)) open("auth", { mode } satisfies AuthModalData);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("auth");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [mode, loading, user, open, pathname, router, searchParams]);

  return null;
}

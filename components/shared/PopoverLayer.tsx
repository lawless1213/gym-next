"use client";

import { createContext, useContext } from "react";

/**
 * Element that floating UI (Select menus) should portal into.
 * Modals provide a layer inside their dialog, so menus stay inside the focus trap and `aria-modal` scope and are not
 * clipped by the modal's scroll container. Outside a modal it is `null` and menus portal into `document.body`.
 */
export const PopoverLayerContext = createContext<HTMLElement | null>(null);

export function usePopoverLayer(): HTMLElement | null {
  return useContext(PopoverLayerContext);
}

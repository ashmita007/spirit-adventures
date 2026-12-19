"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Id of the slot in the owner portal top bar (see app/owner/layout.tsx). */
export const HEADER_ACTIONS_ID = "owner-header-actions";

/** Renders a page's primary actions in the portal's top bar, next to the page name. */
export function HeaderActions({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setSlot(document.getElementById(HEADER_ACTIONS_ID));
  }, []);

  return slot ? createPortal(children, slot) : null;
}

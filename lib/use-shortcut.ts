"use client";

import { useEffect, useRef } from "react";

/**
 * Registers a single window-level Ctrl/Cmd+Enter listener per mount while
 * keeping the handler fresh via a ref (no stale closures or listener churn).
 */
export function useSubmitShortcut(handler: () => void) {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        handlerRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

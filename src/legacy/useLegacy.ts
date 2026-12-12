"use client";
import { useEffect } from "react";
import { Scope } from "./common";

/** Runs a ported page script once the page markup is on screen, and undoes it when the page is left. */
export function useLegacy(init: (scope: Scope) => void | Promise<void>) {
  useEffect(() => {
    const scope = new Scope();
    init(scope);
    return () => scope.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

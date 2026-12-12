"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { RepMe } from "@/lib/types";

/** The logged-in CL/ACL (null when nobody is logged in). */
export function useRep() {
  const [me, setMe] = useState<RepMe | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { setMe(await api.rep.me()); } catch { setMe(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    refresh();
    const h = () => refresh();
    window.addEventListener("alpha:rep-changed", h);
    return () => window.removeEventListener("alpha:rep-changed", h);
  }, [refresh]);
  return { me, loading, refresh };
}
export const repChanged = () => window.dispatchEvent(new Event("alpha:rep-changed"));

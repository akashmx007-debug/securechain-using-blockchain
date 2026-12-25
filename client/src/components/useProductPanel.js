// The open product lives in the address bar, so the Back button closes it and a link can point at it.
import { useCallback } from "react";
import { useSearchParams } from "react-router";

export function useProductPanel() {
  const [params, setParams] = useSearchParams();
  const open = useCallback((uid) => setParams((p) => { p.set("product", uid); return p; }), [setParams]);
  const close = useCallback(() => setParams((p) => { p.delete("product"); return p; }), [setParams]);
  return { uid: params.get("product"), open, close };
}

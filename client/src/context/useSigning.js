// One path for every change: review it, sign it, wait for it, then report what happened in plain words.
// A request may carry `onSent`, called once it is on its way, and `onFailed`, called if the chain then refuses it.
import { useCallback, useEffect, useRef, useState } from "react";
import { explain } from "../chain/errors";
import { ROLE_IDS, toMicro } from "../chain/products";
import { ROLES, STAGES, STEPS } from "../chain/lifecycle";
import { short } from "../utils/format";

const KEY = "securechain.pending";
const readPending = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };

// What to call on the contract for each kind of request.
export function callFor(request, place) {
  if (request.kind === "step") return [STAGES[request.product.state].next.call, [request.product.uid, ...(place ? [toMicro(place.longitude), toMicro(place.latitude)] : [])]];
  if (request.kind === "register") {
    const f = request.form;
    return ["manufactureProduct", [f.makerName.trim(), f.makerDetails.trim(), toMicro(f.longitude), toMicro(f.latitude), f.name.trim(), BigInt(String(f.code).trim()), BigInt(String(f.price).trim()), f.category.trim()]];
  }
  return [request.kind === "grant" ? "grantRole" : "revokeRole", [ROLE_IDS[request.role], request.address]];
}

// Several products can be registered at once, so those are told apart by their transaction.
const keyOf = (request, hash) => (request.kind === "step" ? `product-${request.product.uid}` : request.kind === "register" ? `register-${hash}` : request.kind);

function success(request, { block, uid }) {
  if (request.kind === "step") return { title: STEPS[request.product.state + 1].done, text: `${request.product.name}, confirmed in block ${block}.`, uid };
  if (request.kind === "register") return { title: `${request.form.name.trim()} is on the chain`, text: `Product ID ${uid}, confirmed in block ${block}.`, uid };
  return { title: `${ROLES[request.role]} role ${request.kind === "grant" ? "granted" : "removed"}`, text: `${short(request.address)}, confirmed in block ${block}.` };
}

export function useSigning({ api, account, wrongNetwork, fixNetwork, refresh }) {
  const [request, setRequest] = useState(null);
  const [signing, setSigning] = useState(false);
  const [problem, setProblem] = useState(null);
  const [pending, setPending] = useState(readPending);
  const [toast, setToast] = useState(null);
  const ids = useRef(0);
  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(pending)); }, [pending]);

  const say = useCallback((tone, message) => setToast({ id: ++ids.current, tone, ...message }), []);
  const forget = useCallback((key) => setPending((all) => { const { [key]: _, ...rest } = all; return rest; }), []);

  const settle = useCallback(async (key, tx, report, onFailed) => {
    try {
      const result = await api.confirm(tx);
      await refresh(true);
      forget(key); say("good", report(result));
    } catch (error) { await refresh(true); forget(key); onFailed?.(); say("bad", explain(error)); }
  }, [api, refresh, forget, say]);

  // Pick up transactions that were still waiting when the page was reloaded.
  useEffect(() => {
    for (const [key, hash] of Object.entries(readPending())) settle(key, { hash }, ({ block, uid }) => ({ title: "Your request is confirmed", text: `It is in block ${block}.`, uid }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on load

  const ask = useCallback((next) => { setProblem(null); setSigning(false); setRequest(next); }, []);
  const cancel = useCallback(() => { setRequest(null); setSigning(false); setProblem(null); }, []);
  const closeToast = useCallback(() => setToast(null), []);

  const sign = async (place) => {
    const current = request, [method, args] = callFor(current, place);
    setProblem(null); setSigning(true);
    let tx;
    try {
      if (wrongNetwork) await fixNetwork();
      tx = await api.send(account, method, args);
    } catch (error) {
      const reason = explain(error);
      setSigning(false);
      if (reason.rejected) { setRequest(null); say("bad", reason); } else { setProblem(reason); refresh(); }
      return;
    }
    const key = keyOf(current, tx.hash);
    setPending((all) => ({ ...all, [key]: tx.hash }));
    setRequest(null); setSigning(false); current.onSent?.();
    say("busy", { title: "Waiting for confirmation", text: "You can keep working while the network confirms it." });
    settle(key, tx, (result) => success(current, result), current.onFailed);
  };

  return { request, signing, problem, pending, toast, ask, sign, cancel, closeToast };
}

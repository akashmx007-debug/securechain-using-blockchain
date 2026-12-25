// One path for every change: review it, sign it, wait for it, then report what happened in plain words.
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

const keyOf = (request) => (request.kind === "step" ? `product-${request.product.uid}` : request.kind);

function success(request, block, products) {
  if (request.kind === "step") return { title: STEPS[request.product.state + 1].done, text: `${request.product.name}, confirmed in block ${block}.`, uid: request.product.uid };
  if (request.kind === "register") {
    const uid = products.filter((p) => p.name === request.form.name.trim()).reduce((m, p) => Math.max(m, p.uid), 0);
    return { title: `${request.form.name.trim()} is on the chain`, text: `${uid ? `Product ID ${uid}, confirmed` : "Confirmed"} in block ${block}.`, uid: uid || undefined };
  }
  return { title: `${ROLES[request.role]} role ${request.kind === "grant" ? "granted" : "removed"}`, text: `${short(request.address)}, confirmed in block ${block}.` };
}

export function useSigning({ api, account, wrongNetwork, fixNetwork, refresh, products }) {
  const [request, setRequest] = useState(null);
  const [signing, setSigning] = useState(false);
  const [problem, setProblem] = useState(null);
  const [pending, setPending] = useState(readPending);
  const [toast, setToast] = useState(null);
  const [completed, setCompleted] = useState({ kind: null, count: 0 });
  const ids = useRef(0), latest = useRef(products);
  useEffect(() => { latest.current = products; }, [products]);
  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(pending)); }, [pending]);

  const say = useCallback((tone, message) => setToast({ id: ++ids.current, tone, ...message }), []);
  const forget = useCallback((key) => setPending((all) => { const { [key]: _, ...rest } = all; return rest; }), []);

  const settle = useCallback(async (key, tx, report, kind) => {
    try {
      const block = await api.confirm(tx);
      await refresh(true);
      forget(key); setCompleted((c) => ({ kind, count: c.count + 1 })); say("good", report(block));
    } catch (error) { await refresh(true); forget(key); say("bad", explain(error)); }
  }, [api, refresh, forget, say]);

  // Pick up transactions that were still waiting when the page was reloaded.
  useEffect(() => {
    for (const [key, hash] of Object.entries(readPending())) settle(key, { hash }, (block) => ({ title: "Your request is confirmed", text: `It is in block ${block}.` }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on load

  const ask = useCallback((next) => { setProblem(null); setSigning(false); setRequest(next); }, []);
  const cancel = useCallback(() => { setRequest(null); setSigning(false); setProblem(null); }, []);
  const closeToast = useCallback(() => setToast(null), []);

  const sign = async (place) => {
    const current = request, key = keyOf(current), [method, args] = callFor(current, place);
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
    setPending((all) => ({ ...all, [key]: tx.hash }));
    setRequest(null); setSigning(false);
    say("busy", { title: "Waiting for confirmation", text: "You can keep working while the network confirms it." });
    settle(key, tx, (block) => success(current, block, latest.current), current.kind);
  };

  return { request, signing, problem, pending, toast, completed, ask, sign, cancel, closeToast };
}

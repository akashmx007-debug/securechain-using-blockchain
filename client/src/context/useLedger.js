// Keeps products and roles in step with the chain. While the page is visible it looks for new blocks every few
// seconds, and reads everything again only when one of them holds something from the contract.
import { useCallback, useEffect, useRef, useState } from "react";
import { DEPLOYMENT } from "../config";
import { UNREACHABLE } from "../chain/products";

const EVERY = 4000;
const EMPTY = { status: "loading", block: 0, time: 0, products: [], members: { manufacturer: [], thirdParty: [], deliveryHub: [], customer: [], admin: [] } };

export function useLedger(api) {
  const [ledger, setLedger] = useState(EMPTY);
  const [transactions, setTransactions] = useState({ map: {}, failed: false });
  const running = useRef(null), latest = useRef(EMPTY), upTo = useRef(0);

  const loadTransactions = useCallback(async (block) => {
    if (block < upTo.current) { upTo.current = 0; setTransactions({ map: {}, failed: false }); } // the local chain was restarted
    const from = upTo.current ? upTo.current + 1 : DEPLOYMENT?.block || 0;
    try {
      const more = await api.transactions(from, block);
      upTo.current = Math.max(upTo.current, block);
      setTransactions((t) => ({ map: { ...t.map, ...more }, failed: false }));
    } catch { setTransactions((t) => ({ ...t, failed: true })); }
  }, [api]);

  const load = useCallback(async () => {
    try {
      const next = { ...(await api.load()), status: "ready" };
      latest.current = next; setLedger(next);
      await loadTransactions(next.block);
    } catch (error) {
      // Keep showing what is already on screen: an old answer with a warning beats an empty page.
      const status = error.code === "NOT_DEPLOYED" ? "not-deployed" : UNREACHABLE.includes(error.code) ? "offline" : "unreadable";
      if (status === "unreadable") console.error(error); // not a connection problem, so leave a trace of what it was
      latest.current = { ...latest.current, status }; setLedger(latest.current);
    }
  }, [api, loadTransactions]);

  // `fresh` waits for a load that started after this call, so a change that was just confirmed is included.
  const refresh = useCallback(async (fresh = false) => {
    if (running.current) { await running.current; if (!fresh) return; }
    running.current = load().finally(() => { running.current = null; });
    await running.current;
  }, [load]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const { status, block: known } = latest.current;
      try {
        if (status !== "ready") { refresh(); return; }
        const block = await api.blockNumber();
        if (block < known || (block > known && (await api.changed(known + 1, block)))) refresh();
        else if (block > latest.current.block) { latest.current = { ...latest.current, block }; setLedger(latest.current); }
      } catch { refresh(); }
    }, EVERY);
    return () => window.clearInterval(timer);
  }, [api, refresh]);

  return { ...ledger, transactions: transactions.map, transactionsFailed: transactions.failed, refresh };
}

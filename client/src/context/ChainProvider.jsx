import { useEffect, useMemo, useState } from "react";
import { api as liveApi } from "../chain/api";
import { DELIVERED, HANDOVERS, DAY, LATE_AFTER, OPERATING_ROLES, STAGES, taskFor } from "../chain/lifecycle";
import { ChainContext } from "./useChain";
import { useConnection } from "./useConnection";
import { useLedger } from "./useLedger";
import { useSigning } from "./useSigning";

const involves = (product, address) => [product.manufacturer, product.thirdParty, product.deliveryHub, product.customer].some((party) => party?.address === address);
const longestWait = (a, b) => b.waited - a.waited;

function useNow(blockTime) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  return Math.max(now, blockTime); // a local chain's clock can run ahead of this computer's
}

export function ChainProvider({ children, api = liveApi }) {
  const connection = useConnection(api);
  const ledger = useLedger(api);
  const { account, demoAccounts, firstVisit, openDemo } = connection;
  const { products: raw, members, transactions } = ledger;
  const signing = useSigning({ api, account, wrongNetwork: connection.wrongNetwork, fixNetwork: connection.fixNetwork, refresh: ledger.refresh, products: raw });
  const now = useNow(ledger.time);
  const [chosen, setRole] = useState(null);

  // On a local chain, a first visit opens as the demo manufacturer, so there is something to do straight away.
  const firstMaker = members.manufacturer.find((a) => demoAccounts.includes(a));
  useEffect(() => { if (firstVisit && !account && firstMaker) openDemo(firstMaker); }, [firstMaker]); // eslint-disable-line react-hooks/exhaustive-deps

  const address = account?.address;
  const roles = useMemo(() => [...OPERATING_ROLES, "admin"].filter((r) => members[r].includes(address)), [members, address]);
  const role = roles.includes(chosen) ? chosen : roles[0] || null;

  const view = useMemo(() => {
    const products = raw.map((p) => {
      const last = p.history[p.history.length - 1], waited = Math.max(0, now - last.ts), done = p.state === DELIVERED;
      return { ...p, stage: STAGES[p.state], last, waited, done, late: !done && waited > LATE_AFTER, task: taskFor(role, address, p), mine: Boolean(address) && involves(p, address) };
    });
    const steps = products.flatMap((p) => p.history.map((e) => ({ ...e, ...transactions[`${p.uid}:${e.step}`], product: p }))).sort((a, b) => b.ts - a.ts || (b.block || 0) - (a.block || 0));
    const handovers = HANDOVERS.map((label, i) => {
      const spans = products.filter((p) => p.state > i).map((p) => p.history[i + 1].ts - p.history[i].ts);
      return { label, count: spans.length, days: spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length / DAY : 0 };
    });
    return {
      products, steps, handovers,
      tasks: products.filter((p) => p.task === "task").sort(longestWait), market: products.filter((p) => p.task === "market").sort(longestWait),
      late: products.filter((p) => p.late).sort(longestWait), moving: products.filter((p) => !p.done), find: (uid) => products.find((p) => p.uid === Number(uid)),
    };
  }, [raw, now, role, address, transactions]);

  const value = { ...connection, ...signing, ...view, api, address, roles, role, setRole, now, members, status: ledger.status, block: ledger.block, refresh: ledger.refresh, transactions, transactionsFailed: ledger.transactionsFailed };
  return <ChainContext.Provider value={value}>{children}</ChainContext.Provider>;
}

import { useEffect, useMemo, useState } from "react";
import TablePagination from "@mui/material/TablePagination";
import { useChain } from "../context/useChain";
import { STEPS } from "../chain/lifecycle";
import { DEPLOYMENT } from "../config";
import { dateTime, num, short } from "../utils/format";
import { Address, Hash } from "../components/Address";
import { Bars, ChartBox } from "../components/Charts";
import { ProductName } from "../components/work";

// The gas used by the most recent transaction of each kind of step.
function GasPerStep() {
  const { api, steps } = useChain(), [gas, setGas] = useState({});
  const latest = useMemo(() => STEPS.map((_, i) => steps.find((s) => s.step === i && s.hash)?.hash), [steps]), key = latest.join();
  useEffect(() => {
    let live = true;
    Promise.all(latest.map((hash) => (hash ? api.receipt(hash).then((r) => Number(r.gasUsed), () => null) : null))).then((all) => { if (live) setGas(Object.fromEntries(all.map((g, i) => [i, g]))); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- `latest` changes with `key`
  const rows = STEPS.map((s, i) => ({ label: s.done, value: gas[i] })).filter((r) => r.value);
  if (!rows.length) return null;
  const most = rows.reduce((a, b) => (b.value > a.value ? b : a));
  return <div className="half"><ChartBox title={`“${most.label}” uses the most gas`} note="Gas used by the latest transaction of each step" table={{ head: ["Step", "Gas"], rows: rows.map((r) => [r.label, num(r.value)]) }}><Bars rows={rows} format={num} /></ChartBox></div>;
}

export default function Transactions() {
  const { steps, transactionsFailed } = useChain();
  const [page, setPage] = useState(0), [size, setSize] = useState(10);
  return (
    <section className="page">
      <title>Transactions · Securechain</title><h1>Transactions</h1>
      <p className="lead">{num(steps.length)} custody steps on the contract at <code>{short(DEPLOYMENT?.address)}</code>.{transactionsFailed && " This node does not share older transactions, so some hashes are missing."}</p>
      {steps.length > 0 && <>
        <table className="work list tx">
          <thead><tr><th>Step</th><th>Product</th><th>Signed by</th><th>Time</th><th className="r">Block</th><th>Transaction</th></tr></thead>
          <tbody>{steps.slice(page * size, page * size + size).map((s) => (
            <tr key={`${s.product.uid}-${s.step}`}><td data-l="Step"><span className="confirmed">{STEPS[s.step].done}</span></td><td data-l="Product"><ProductName product={s.product} /></td><td data-l="Signed by"><Address value={s.from} /></td><td data-l="Time">{dateTime(s.ts)}</td><td data-l="Block" className="r">{s.block ? num(s.block) : "–"}</td><td data-l="Transaction">{s.hash || !transactionsFailed ? <Hash value={s.hash} /> : "–"}</td></tr>
          ))}</tbody>
        </table>
        <TablePagination component="div" rowsPerPageOptions={[10, 25, 50]} count={steps.length} rowsPerPage={size} page={page} onPageChange={(_, n) => setPage(n)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} />
        <GasPerStep />
      </>}
    </section>
  );
}

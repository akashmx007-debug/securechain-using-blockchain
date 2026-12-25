// Everything recorded about one product. Used by the side panel and by the public trace page.
import { useState } from "react";
import { useChain } from "../context/useChain";
import { ROLES, STAGES, STEPS } from "../chain/lifecycle";
import { DEPLOYMENT, NETWORK } from "../config";
import { ago, dateTime, num, place, short, shortHash, span, uidText } from "../utils/format";
import { Address, Hash } from "./Address";
import { Act, MiniRail, Waited } from "./work";

const known = new Map(); // receipts never change, so each one is fetched only once

// The contract call that records a step. Used when a smart wallet has wrapped it in a transaction of its own.
function callBehind(uid, step) {
  if (!step) return "manufactureProduct(…)";
  const { call, place } = STAGES[step - 1].next;
  return `${call}(${uid}${place ? ", …" : ""})`;
}

function Receipt({ uid, step }) {
  const { api, transactions, transactionsFailed } = useChain();
  const tx = transactions[`${uid}:${step}`];
  const [details, setDetails] = useState(() => known.get(tx?.hash)), [failed, setFailed] = useState(false);
  const load = async (event) => {
    if (!event.currentTarget.open || !tx || details) return;
    setFailed(false);
    try { const r = known.get(tx.hash) || (await api.receipt(tx.hash)); known.set(tx.hash, r); setDetails(r); } catch { setFailed(true); }
  };
  return (
    <details onToggle={load} key={tx?.hash}>
      <summary>Receipt</summary>
      {!tx && <p className="receipt">{transactionsFailed ? "This blockchain node does not share older transactions. The step itself is still recorded in the contract." : "Looking up the transaction…"}</p>}
      {tx && (
        <dl className="receipt">
          <div><dt>Status</dt><dd className={details && !details.ok ? "bad" : "ok"}>{details && !details.ok ? "Failed" : "Confirmed"}</dd></div>
          <div><dt>Transaction</dt><dd><Hash value={tx.hash} /></dd></div>
          <div><dt>Block</dt><dd>{num(tx.block)}{details && <>, <code>{shortHash(details.blockHash)}</code></>}</dd></div>
          {details && <>
            <div><dt>Call</dt><dd><code>{details.call || callBehind(uid, step)}</code></dd></div>
            <div><dt>From</dt><dd><code>{short(details.from)}</code></dd></div>
            {details.through && <div><dt>Sent through</dt><dd><code>{short(details.through)}</code> (smart wallet)</dd></div>}
            <div><dt>To</dt><dd><code>{short(DEPLOYMENT.address)}</code> (contract)</dd></div>
            <div><dt>Gas used</dt><dd>{num(details.gasUsed)}</dd></div>
            <div><dt>Nonce</dt><dd>{details.nonce}</dd></div>
            <div><dt>Value</dt><dd>{num(details.value)}</dd></div>
          </>}
          {failed && <div><dt>More</dt><dd>The rest could not be loaded. Close and open this to try again.</dd></div>}
          {NETWORK.explorer && <div><dt>Explorer</dt><dd><a href={`${NETWORK.explorer}/tx/${tx.hash}`} target="_blank" rel="noreferrer">View on {new URL(NETWORK.explorer).hostname}</a></dd></div>}
        </dl>
      )}
    </details>
  );
}

export function Timeline({ product }) {
  const { pending } = useChain();
  const places = { 0: product.manufacturer, 3: product.thirdParty, 6: product.deliveryHub }; // the steps that record where they happened
  return (
    <ol className="steps">{STEPS.map((step, i) => {
      const signed = product.history[i], next = i === product.state + 1;
      if (signed) return <li key={step.done} className={i === product.state ? "done last" : "done"}><div className="top"><strong>{step.done}</strong><time dateTime={new Date(signed.ts).toISOString()}>{dateTime(signed.ts)}</time></div><div className="who"><Address value={signed.from} />{places[i] && <span className="muted">at {place(places[i])}</span>}</div><Receipt uid={product.uid} step={i} /></li>;
      return <li key={step.done} className={next ? "next" : "todo"}><div className="top"><strong>{step.done}</strong>{next && <span className="when">{pending[`product-${product.uid}`] ? "Confirming now" : `Waiting ${span(product.waited)}`}</span>}</div>{next && <span className="muted">Next, by the {ROLES[step.by].toLowerCase()}</span>}</li>;
    })}</ol>
  );
}

export const Facts = ({ product: p }) => (
  <dl className="facts">
    <div><dt>Made by</dt><dd>{p.manufacturer.name}<small>{p.manufacturer.details}</small></dd></div>
    <div><dt>Current owner</dt><dd><Address value={p.owner} /></dd></div>
    <div><dt>Product code</dt><dd>{String(p.code)}</dd></div><div><dt>Category</dt><dd>{p.category}</dd></div>
    <div><dt>Price</dt><dd>{num(p.price)}</dd></div><div><dt>Registered</dt><dd>{dateTime(p.history[0].ts)}</dd></div>
    <div><dt>Third party</dt><dd><Address value={p.thirdParty?.address} /></dd></div><div><dt>Delivery hub</dt><dd><Address value={p.deliveryHub?.address} /></dd></div>
    <div><dt>Customer</dt><dd><Address value={p.customer?.address} /></dd></div>
  </dl>
);

export function RecordHead({ product: p, id }) {
  const { pending } = useChain(), confirming = pending[`product-${p.uid}`];
  return (
    <div className="rechead">
      <p>Product ID {uidText(p.uid)}</p><h2 id={id}>{p.name}</h2>
      <div className="staterow"><MiniRail state={p.state} /><span>{p.stage.label}{p.done ? `, ${ago(p.waited)}` : <> for <Waited product={p} /></>}</span></div>
      {(p.task || confirming) && <div className="move"><span>{confirming ? "Your request is on its way to the chain" : p.stage.next.todo}</span><Act product={p} size="medium" /></div>}
    </div>
  );
}

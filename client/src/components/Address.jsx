import { useEffect, useRef, useState } from "react";
import { useChain } from "../context/useChain";
import { short, shortHash } from "../utils/format";

// Addresses are hard to read, so each one also gets a small pattern people can recognise at a glance.
export function Identicon({ value, size = 18 }) {
  const seed = value.toLowerCase(), cells = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    if (parseInt(seed[2 + y * 3 + x], 16) % 2) { cells.push([x, y]); if (x < 2) cells.push([4 - x, y]); }
  }
  return (
    <svg className={`identicon tone${parseInt(seed[20], 16) % 4}`} width={size} height={size} viewBox="-1 -1 7 7" aria-hidden="true">
      <rect x="-1" y="-1" width="7" height="7" rx="1.4" className="bg" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" />)}
    </svg>
  );
}

export function Copy({ value, label, children, className = "copy" }) {
  const [copied, setCopied] = useState(false), timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async (event) => {
    event.stopPropagation();
    try { await navigator.clipboard.writeText(value); } catch { return; }
    setCopied(true); timer.current = window.setTimeout(() => setCopied(false), 1400);
  };
  // The spoken name starts with what is on screen, so "click 0x5FbD…" works for people who use their voice.
  return <button type="button" className={className} title={value} onClick={copy}>{copied ? <span className="copied">Copied</span> : children}{label && <span className="sr">{copied ? ` ${label}` : `, copy ${label}`}</span>}</button>;
}

export function Address({ value }) {
  const { address } = useChain();
  if (!value) return <span className="muted">Not yet known</span>;
  return <span className="address"><Identicon value={value} /><Copy value={value} label="address">{short(value)}</Copy>{value === address && <em>You</em>}</span>;
}

export const Hash = ({ value }) => (value ? <Copy value={value} label="transaction hash"><code>{shortHash(value)}</code></Copy> : <span className="muted">Loading…</span>);

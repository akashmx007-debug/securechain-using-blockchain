// Every product drawn as a parcel, standing at the step it has reached. Parcels slide along when a step is confirmed.
import Tooltip from "@mui/material/Tooltip";
import { useChain } from "../context/useChain";
import { STAGES } from "../chain/lifecycle";
import { ago, span } from "../utils/format";
import { useProductPanel } from "./useProductPanel";
import { useWidth } from "./useWidth";
import { GROUPS } from "./work";

const W = 28, H = 24, GAP = 4;
const MOST = 12; // a busy step draws its 12 most urgent parcels; the number below always counts them all

function layout(width, shown) {
  const parcels = {}, stations = [], rails = [];
  if (width >= 690) {
    const slot = width / 9, tight = slot < 104, per = Math.max(1, Math.min(4, Math.floor((slot - 12) / (W + GAP))));
    const rows = Math.max(3, ...shown.map((s) => Math.ceil(s.length / per))), railY = 34 + rows * (H + GAP);
    shown.forEach((list, i) => {
      stations.push({ left: slot * i, top: railY + 14, width: slot });
      list.forEach((p, k) => {
        const row = Math.floor(k / per), inRow = Math.min(per, list.length - row * per);
        parcels[p.uid] = [slot * (i + 0.5) - (inRow * (W + GAP) - GAP) / 2 + (k % per) * (W + GAP), railY - 3 - (row + 1) * (H + GAP) + GAP];
      });
    });
    GROUPS.forEach(([a, b, text, brief]) => rails.push({ text: tight ? brief : text, left: slot * a + 7, top: railY, width: slot * (b - a + 1) - 14, a, b, slot }));
    return { parcels, stations, rails, height: railY + 116, tight };
  }
  const x0 = 168, per = Math.max(1, Math.floor((width - x0) / (W + GAP)));
  let y = 0;
  GROUPS.forEach(([a, b, text]) => {
    const top = y; y += 30;
    for (let i = a; i <= b; i++) {
      const height = Math.max(shown[i].some((p) => p.task === "task") ? 78 : 48, Math.max(1, Math.ceil(shown[i].length / per)) * (H + GAP) + 16);
      stations.push({ left: 18, top: y, width: x0 - 26, height });
      shown[i].forEach((p, k) => { parcels[p.uid] = [x0 + (k % per) * (W + GAP), y + 10 + Math.floor(k / per) * (H + GAP)]; });
      y += height;
    }
    rails.push({ text, left: 0, top, height: y - top - 6, a, b }); y += 10;
  });
  return { parcels, stations, rails, height: y, tall: true };
}

const urgency = (a, b) => (b.task === "task") - (a.task === "task") || b.late - a.late || b.waited - a.waited;

export function StageLine() {
  const { products, pending } = useChain(), { open } = useProductPanel();
  const [ref, width] = useWidth();
  const groups = STAGES.map((_, i) => products.filter((p) => p.state === i).sort(urgency));
  const shown = groups.map((g) => g.slice(0, MOST));
  const L = width ? layout(width, shown) : { parcels: {}, stations: [], rails: [], height: 330 };
  return (
    <div className={L.tall ? "line tall" : "line"} ref={ref} style={{ height: L.height }}>
      {L.rails.map((r) => (
        <div key={r.a} className="rail" style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
          <span className={r.a === 8 ? "owner end" : "owner"} style={L.tall ? undefined : { bottom: r.top - 20 }}>{r.text}</span>
          {!L.tall && STAGES.map((stage, i) => (i >= r.a && i <= r.b ? <i key={stage.label} className={stage.moving ? "dot moving" : "dot"} style={{ left: r.slot * (i - r.a + 0.5) - 14 }} /> : null))}
        </div>
      ))}
      {L.stations.map((style, i) => {
        const mine = groups[i].filter((p) => p.task === "task").length;
        return <div key={STAGES[i].label} className="station" style={style}><b>{groups[i].length}</b><span>{L.tight ? STAGES[i].short : STAGES[i].label}</span>{mine > 0 && <em>{mine} for you</em>}</div>;
      })}
      {shown.flat().map((p) => L.parcels[p.uid] && (
        <Tooltip key={p.uid} placement="top" slotProps={{ tooltip: { className: "tip" } }} title={<><strong>{p.name}</strong><span>{p.stage.label}, {p.done ? ago(p.waited) : `for ${span(p.waited)}`}</span></>}>
          <button type="button" className={`crate${p.task === "task" ? " mine" : ""}${p.late ? " late" : ""}${pending[`product-${p.uid}`] ? " busy" : ""}`} style={{ transform: `translate(${L.parcels[p.uid][0]}px, ${L.parcels[p.uid][1]}px)` }}
            onClick={() => open(p.uid)} aria-label={`${p.name}, ${p.stage.label}${p.late ? ", waiting over three days" : ""}`}><i /></button>
        </Tooltip>
      ))}
    </div>
  );
}

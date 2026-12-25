// Two small charts drawn directly as SVG and HTML, each with a table view, so no chart library is needed.
import { useState } from "react";
import { useChain } from "../context/useChain";
import { day, longDay, plural } from "../utils/format";
import { useWidth } from "./useWidth";

export function ChartBox({ title, note, table, children }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="chart">
      <header className="sec"><div><h2>{title}</h2><p>{note}</p></div>{table && <button type="button" className="link" onClick={() => setAsTable(!asTable)}>{asTable ? "Show chart" : "Show as table"}</button>}</header>
      {asTable ? (
        <div className="scroll"><table className="plain"><thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{table.rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={table.head[i]}>{cell}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </section>
  );
}

export function Bars({ rows, format }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return <ul className="bars">{rows.map((r) => <li key={r.label}><span>{r.label}</span><div><i className={r.value === max ? "on" : ""} style={{ width: `${max ? (r.value / max) * 100 : 0}%` }} /></div><b>{format(r.value)}</b></li>)}</ul>;
}

const dayStart = (t) => new Date(t).setHours(0, 0, 0, 0);

export function StepsPerDay() {
  const { steps, now } = useChain();
  const [ref, width] = useWidth(), [hot, setHot] = useState(null);
  const count = width && width < 460 ? 14 : 21;
  const days = Array.from({ length: count }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - (count - 1 - i)); return { at: dayStart(d), n: 0 }; });
  const byDay = new Map(days.map((d) => [d.at, d]));
  steps.forEach((s) => { const d = byDay.get(dayStart(s.ts)); if (d) d.n++; });

  const peak = Math.max(...days.map((d) => d.n)), top = days.filter((d) => d.n === peak);
  const unit = peak <= 5 ? 1 : Math.ceil(peak / 15) * 5, max = Math.max(1, Math.ceil(peak / unit)) * unit;
  // Ties are common, so no single day is called the busiest when several share the peak.
  const title = !peak ? "No steps recorded lately" : top.length === 1 ? `Busiest day: ${longDay(top[0].at)}` : top.length === 2 ? `Busiest days: ${day(top[0].at)} and ${day(top[1].at)}` : `Up to ${plural(peak, "step")} a day`;
  const H = 190, pad = 30, slot = (width - pad) / count, bar = Math.min(24, slot - 4), y = (v) => H - (v / max) * (H - 24);
  return (
    <ChartBox title={title} note={`Custody steps recorded per day, last ${count} days.${peak ? ` The peak is ${peak}.` : ""}`} table={{ head: ["Day", "Steps"], rows: days.map((d) => [day(d.at), d.n]) }}>
      <div className="plot" ref={ref} onMouseLeave={() => setHot(null)}>
        {width > 0 && (
          <svg width={width} height={H + 26} role="img" aria-label={`Steps per day. ${title}.`}>
            {Array.from({ length: max / unit + 1 }, (_, i) => i * unit).map((v) => <g key={v}><line x1={pad} x2={width} y1={y(v)} y2={y(v)} className={v ? "gl" : "gl base"} /><text x={pad - 8} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
            {days.map((d, i) => {
              const x = pad + slot * i + (slot - bar) / 2, h = H - y(d.n), last = i === count - 1;
              return (
                <g key={d.at} onMouseEnter={() => setHot(i)}>
                  <rect x={pad + slot * i} y="0" width={slot} height={H} fill="transparent" />
                  {h > 0 && <path className={d.n === peak || hot === i ? "col on" : "col"} d={`M${x} ${H}V${H - h + 4}q0-4 4-4h${bar - 8}q4 0 4 4V${H}Z`} />}
                  {(count - 1 - i) % 5 === 0 && <text x={pad + slot * (last ? i + 1 : i + 0.5)} y={H + 20} textAnchor={last ? "end" : "middle"}>{day(d.at)}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {hot !== null && days[hot] && <div className="bubble" style={{ left: Math.min(width - 62, Math.max(62, pad + slot * (hot + 0.5))), top: y(days[hot].n) - 8 }}><strong>{plural(days[hot].n, "step")}</strong>{day(days[hot].at)}</div>}
      </div>
    </ChartBox>
  );
}

export function WhereTimeGoes() {
  const { handovers } = useChain();
  const known = handovers.filter((h) => h.count);
  if (!known.length) return <ChartBox title="Where the time goes" note="Average days between one step and the next"><p className="quiet">This fills in once products start moving.</p></ChartBox>;
  const slowest = known.reduce((a, b) => (b.days > a.days ? b : a)), fixed = (d) => d.toFixed(1);
  return (
    <ChartBox title={`Slowest part: ${slowest.label[0].toLowerCase()}${slowest.label.slice(1)}`} note="Average days between one step and the next" table={{ head: ["Part of the journey", "Average days", "Products measured"], rows: handovers.map((h) => [h.label, h.count ? fixed(h.days) : "–", h.count]) }}>
      <Bars rows={known.map((h) => ({ label: h.label, value: h.days }))} format={fixed} />
    </ChartBox>
  );
}

// The small pieces every product list is made of.
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import { useChain } from "../context/useChain";
import { STAGES } from "../chain/lifecycle";
import { num, span, uidText } from "../utils/format";
import { useProductPanel } from "./useProductPanel";

export const GROUPS = [[0, 2, "Owned by the manufacturer", "Manufacturer"], [3, 5, "Owned by the third party", "Third party"], [6, 7, "Owned by the hub", "Hub"], [8, 8, "Owned by the customer", "Customer"]];

export const MiniRail = ({ state }) => (
  <span className="minirail" role="img" aria-label={`Step ${state + 1} of 9`}>
    {GROUPS.map(([a, b]) => <span key={a}>{STAGES.map((stage, i) => (i >= a && i <= b ? <i key={stage.label} className={i < state ? "past" : i === state ? "now" : ""} /> : null))}</span>)}
  </span>
);

export const Waited = ({ product }) => (product.late ? <span className="latetext"><i className="clock" aria-hidden="true" />{span(product.waited)}<span className="sr"> (late)</span></span> : <span>{span(product.waited)}</span>);

export function ProductName({ product }) {
  const { open } = useProductPanel();
  return <span className="pname"><button type="button" className="link" onClick={() => open(product.uid)}>{product.name}</button><small>ID {uidText(product.uid)}, {product.manufacturer.name}</small></span>;
}

export function Act({ product, size = "small" }) {
  const { ask, pending } = useChain();
  if (pending[`product-${product.uid}`]) return <span className="confirming"><CircularProgress size={14} thickness={6} color="inherit" /> Confirming</span>;
  if (!product.task) return null;
  const { verb } = product.stage.next;
  return <Button size={size} variant="contained" disableElevation onClick={() => ask({ kind: "step", product })} aria-label={`${verb} ${product.name}`}>{verb}</Button>;
}

export function WorkTable({ items, market }) {
  const [what, waiting] = market ? ["Price", "On sale for"] : ["What to do", "Waiting"];
  return (
    <table className="work">
      <thead><tr><th>Product</th><th>{what}</th><th>{waiting}</th><th><span className="sr">Action</span></th></tr></thead>
      <tbody>{items.map((p) => (
        <tr key={p.uid}><td data-l="Product"><ProductName product={p} /></td><td data-l={what}>{market ? num(p.price) : p.stage.next.todo}</td><td data-l={waiting}><Waited product={p} /></td><td className="act"><Act product={p} /></td></tr>
      ))}</tbody>
    </table>
  );
}

export function LateTable({ items }) {
  return (
    <table className="work">
      <thead><tr><th>Product</th><th>Waiting for</th><th>So far</th></tr></thead>
      <tbody>{items.map((p) => <tr key={p.uid}><td data-l="Product"><ProductName product={p} /></td><td data-l="Waiting for">{p.stage.next.waits}</td><td data-l="So far"><Waited product={p} /></td></tr>)}</tbody>
    </table>
  );
}

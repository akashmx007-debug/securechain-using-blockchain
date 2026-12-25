import Button from "@mui/material/Button";
import { Link, useOutletContext } from "react-router";
import { useChain } from "../context/useChain";
import { STEPS } from "../chain/lifecycle";
import { ago, num, plural, word } from "../utils/format";
import { Identicon } from "../components/Address";
import { StepsPerDay, WhereTimeGoes } from "../components/Charts";
import { StageLine } from "../components/StageLine";
import { WorkList } from "../components/WorkList";
import { useProductPanel } from "../components/useProductPanel";

function Feed() {
  const { steps, now } = useChain(), { open } = useProductPanel();
  return (
    <>
      <header className="sec"><h2>Latest on the chain</h2><Link className="link" to="/transactions">All transactions</Link></header>
      <ol className="feed">{steps.slice(0, 7).map((s) => (
        <li key={`${s.product.uid}-${s.step}`}><Identicon value={s.from} size={28} /><div><button type="button" className="link" onClick={() => open(s.product.uid)}>{s.product.name}</button><p>{STEPS[s.step].done}</p></div><div className="when"><span>{ago(now - s.ts)}</span>{s.block && <small>Block {num(s.block)}</small>}</div></li>
      ))}</ol>
    </>
  );
}

function headline(total, moving, late) {
  if (!moving) return `All ${plural(total, "product")} ${total === 1 ? "has" : "have"} been delivered.`;
  return `${moving} of ${plural(total, "product")} ${moving === 1 ? "is" : "are"} on the move. ${late ? `${word(late)} ${late === 1 ? "has" : "have"} waited over three days.` : "None is running late."}`;
}

export default function Overview() {
  const { products, moving, late, role } = useChain(), { register } = useOutletContext();
  if (!products.length) return (
    <section className="state">
      <title>Securechain</title><h1>No products yet</h1>
      <p>{role === "manufacturer" ? "Register the first one, and it appears here on its way to a customer." : "They appear here as soon as a manufacturer registers one."}</p>
      {role === "manufacturer" && <Button variant="contained" disableElevation onClick={register}>Register a product</Button>}
    </section>
  );
  return (
    <>
      <title>Securechain</title>
      <section className="field">
        <div className="fieldhead">
          <h1>{headline(products.length, moving.length, late.length)}</h1>
          <ul className="key"><li><i className="crate mine"><i /></i>Waiting for you</li><li><i className="crate"><i /></i>With someone else</li><li><i className="crate late"><i /></i>Over three days</li></ul>
        </div>
        <StageLine />
      </section>
      <div className="split"><section><WorkList brief /></section><section><Feed /></section></div>
      <div className="split even"><StepsPerDay /><WhereTimeGoes /></div>
    </>
  );
}

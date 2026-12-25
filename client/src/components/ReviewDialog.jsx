// The last look before anything is signed: what will be recorded, by whom, and at what cost.
import { useEffect, useRef, useState } from "react";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import TextField from "@mui/material/TextField";
import { useChain } from "../context/useChain";
import { callFor } from "../context/useSigning";
import { explain } from "../chain/errors";
import { ROLES, STEPS } from "../chain/lifecycle";
import { DEPLOYMENT } from "../config";
import { num, place as at, short, shortHash, uidText } from "../utils/format";
import { placeErrors } from "../utils/validate";
import { Address } from "./Address";

// Where this account last confirmed a delivery, as a starting point for the next one.
function lastPlace(products, address) {
  const places = products.flatMap((p) => [[p.thirdParty, 3], [p.deliveryHub, 6]].filter(([party]) => party?.address === address && party.longitude !== undefined).map(([party, step]) => ({ ts: p.history[step].ts, longitude: String(party.longitude), latitude: String(party.latitude) })));
  return places.sort((a, b) => b.ts - a.ts)[0];
}

function describe(request, method) {
  if (request.kind === "step") {
    const { product } = request, { verb, place } = product.stage.next;
    return [`${verb} ${product.name}`, [["This will record", STEPS[product.state + 1].done], ["Product ID", uidText(product.uid)], ["Contract call", <code key="c">{method}({product.uid}{place ? ", …" : ""})</code>]]];
  }
  if (request.kind === "register") {
    const f = request.form;
    return [`Register ${f.name}`, [["This will record", "A new product, owned by you"], ["Product code", f.code], ["Price", num(BigInt(f.price.trim()))], ["Category", f.category], ["Made by", <>{f.makerName}<small>{f.makerDetails}</small></>], ["Made at", at({ longitude: Number(f.longitude), latitude: Number(f.latitude) })], ["Contract call", <code key="c">{method}(…)</code>]]];
  }
  const role = ROLES[request.role].toLowerCase();
  return [request.kind === "grant" ? `Give the ${role} role` : `Remove the ${role} role`, [["Account", <code key="a" title={request.address}>{shortHash(request.address)}</code>], ["Contract call", <code key="c">{method}(…)</code>]]];
}

function Review({ request }) {
  const { api, account, address, products, signing, problem, sign, cancel, wrongNetwork } = useChain();
  const needsPlace = request.kind === "step" && Boolean(request.product.stage.next.place);
  const [remembered] = useState(() => (needsPlace ? lastPlace(products, address) : undefined));
  const [place, setPlace] = useState({ longitude: remembered?.longitude || "", latitude: remembered?.latitude || "" });
  const [tried, setTried] = useState(false), [gas, setGas] = useState(null), [early, setEarly] = useState(null);
  const errors = needsPlace ? placeErrors(place) : null, alert = problem || early;
  const [method] = callFor(request, needsPlace ? { longitude: 0, latitude: 0 } : undefined), [title, rows] = describe(request, method);

  // Ask the contract now, so a step that would be refused says so before anyone signs it.
  useEffect(() => {
    let live = true;
    const [call, args] = callFor(request, needsPlace ? { longitude: 0, latitude: 0 } : undefined);
    api.estimate(account, call, args).then((g) => live && setGas(g), (e) => live && setEarly(explain(e)));
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per request

  const submit = (event) => { event.preventDefault(); if (errors) setTried(true); else { setEarly(null); sign(needsPlace ? place : undefined); } };
  const own = account.kind === "wallet";
  return (
    <form onSubmit={submit} noValidate>
      <h2 id="sign-title">{title}</h2>
      <dl>
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        <div><dt>Estimated gas</dt><dd>{gas ? num(gas) : early ? "–" : "Checking…"}</dd></div>
        <div><dt>Signed by</dt><dd><Address value={address} /></dd></div>
        <div><dt>Contract</dt><dd><code>{short(DEPLOYMENT?.address)}</code></dd></div>
      </dl>
      {needsPlace && (
        <fieldset disabled={signing}>
          <legend>Where did it arrive?</legend>
          <div className="pair">{["longitude", "latitude"].map((k) => (
            <TextField key={k} id={`sign-${k}`} label={k === "longitude" ? "Longitude" : "Latitude"} size="small" value={place[k]} onChange={(e) => setPlace({ ...place, [k]: e.target.value })} error={tried && Boolean(errors?.[k])} helperText={tried ? errors?.[k] : ""} slotProps={{ htmlInput: { inputMode: "decimal" } }} />
          ))}</div>
          {remembered && <p className="hint">Filled in from your last delivery.</p>}
        </fieldset>
      )}
      <div aria-live="assertive">{alert && <div className="problem"><strong>{alert.title}</strong><p>{alert.text}</p></div>}</div>
      <p className="note">{own ? `Your wallet will open${wrongNetwork ? ", ask to switch network," : ""} and show the network fee before you confirm.` : "This signs with a demo account on your local chain. No real money is involved."}</p>
      <div className="buttons">
        <Button onClick={cancel} variant="outlined" color="inherit">Cancel</Button>
        <Button type="submit" variant="contained" disableElevation disabled={signing} startIcon={signing ? <CircularProgress size={16} thickness={5} color="inherit" /> : null}>{signing ? (own ? "Check your wallet" : "Signing") : own ? "Continue in wallet" : "Sign"}</Button>
      </div>
    </form>
  );
}

export function ReviewDialog() {
  const { request, account, cancel } = useChain(), last = useRef(null);
  if (request) last.current = request;
  const shown = request || last.current;
  return (
    <Dialog open={Boolean(request && account)} onClose={cancel} aria-labelledby="sign-title" slotProps={{ paper: { className: "sign" }, transition: { onExited: () => { last.current = null; } } }}>
      {shown && account && <Review key={`${shown.kind}-${shown.product?.uid ?? shown.address ?? shown.form?.name}`} request={shown} />}
    </Dialog>
  );
}

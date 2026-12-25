// Open to anyone, with or without a wallet. The address of this page is what a label or a QR code can point to.
import { Fragment, useState } from "react";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { Link, useNavigate, useParams } from "react-router";
import { useChain } from "../context/useChain";
import { Copy } from "../components/Address";
import { Facts, RecordHead, Timeline } from "../components/ProductRecord";
import { RouteMap } from "../components/RouteMap";
import { search } from "../components/search";

export default function Trace() {
  const { uid } = useParams(), navigate = useNavigate(), { products, transactions, find, late } = useChain();
  const [query, setQuery] = useState(""), [missed, setMissed] = useState("");
  const product = uid ? find(uid) : null;
  const look = (event) => { event.preventDefault(); const [hit] = search(products, transactions, query); setMissed(hit || !query.trim() ? "" : query.trim()); if (hit) navigate(`/trace/${hit.uid}`); };
  const examples = [...new Set([products.find((p) => p.done), late[0], products.find((p) => p.stage.moving)])].filter(Boolean);
  return (
    <section className="page">
      <title>{product ? `${product.name} · Securechain` : "Trace a product · Securechain"}</title>
      <h1>Trace a product</h1><p className="lead">See every owner, place and signature a product has collected since it was made.</p>
      <form className="tracebox" role="search" aria-label="Trace a product" onSubmit={look}><TextField id="trace-query" fullWidth label="Product ID, name or transaction" value={query} onChange={(e) => { setQuery(e.target.value); setMissed(""); }} error={Boolean(missed)} helperText={missed ? `No product matches “${missed}”. Check the ID on the label and try again.` : " "} /><Button type="submit" size="large" variant="contained" disableElevation>Trace</Button></form>
      {uid && !product && <div className="empty"><h2>There is no product with ID {uid}</h2><p>Check the ID on the label, or search by name.</p></div>}
      {!uid && examples.length > 0 && <p className="picks">Try {examples.map((p, i) => <Fragment key={p.uid}>{i > 0 && (i === examples.length - 1 ? " or " : ", ")}<Link className="link" to={`/trace/${p.uid}`}>{p.name}</Link></Fragment>)}.</p>}
      {product && (
        <div className="record">
          <div><RecordHead product={product} id="record-title" /><p className="share"><Copy className="link" value={`${window.location.origin}${window.location.pathname}`}>Copy a link to this page</Copy></p><h3>History</h3><Timeline product={product} /></div>
          <div><h3>Route</h3><RouteMap product={product} height={320} /><h3>Details</h3><Facts product={product} /></div>
        </div>
      )}
    </section>
  );
}

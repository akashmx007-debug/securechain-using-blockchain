import { useState } from "react";
import { useChain } from "../context/useChain";
import { uidText } from "../utils/format";
import { SearchIcon } from "./icons";
import { search } from "./search";
import { useProductPanel } from "./useProductPanel";

export function Finder() {
  const { products, transactions } = useChain(), { open } = useProductPanel();
  const [query, setQuery] = useState(""), hits = search(products, transactions, query).slice(0, 6);
  const pick = (uid) => { setQuery(""); open(uid); };
  return (
    <form className="finder" role="search" aria-label="Find a product" onSubmit={(e) => { e.preventDefault(); if (hits[0]) pick(hits[0].uid); }}>
      <SearchIcon /><input id="find" type="text" autoComplete="off" placeholder="Find by ID, name or transaction" aria-label="Find a product by ID, name or transaction" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")} />
      {query.trim() && <ul>{hits.length ? hits.map((p) => <li key={p.uid}><button type="button" onClick={() => pick(p.uid)}><strong>{p.name}</strong><span>ID {uidText(p.uid)}, {p.stage.label}</span></button></li>) : <li className="none">No product matches “{query}”.</li>}</ul>}
    </form>
  );
}

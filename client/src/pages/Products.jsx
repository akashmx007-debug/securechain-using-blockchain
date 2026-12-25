import { useState } from "react";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TablePagination from "@mui/material/TablePagination";
import TextField from "@mui/material/TextField";
import { useSearchParams } from "react-router";
import { useChain } from "../context/useChain";
import { STAGES } from "../chain/lifecycle";
import { ago, num } from "../utils/format";
import { Address } from "../components/Address";
import { MiniRail, ProductName, Waited } from "../components/work";

const SORT = { uid: (p) => p.uid, state: (p) => p.state, price: (p) => p.price, last: (p) => p.last.ts };

function Heading({ name, sort, onSort, right, children }) {
  const active = sort.by === name;
  return <th className={right ? "r" : undefined} aria-sort={active ? (sort.up ? "ascending" : "descending") : "none"}><button type="button" onClick={() => onSort({ by: name, up: active ? !sort.up : false })}>{children}<i className={active ? (sort.up ? "up" : "down") : undefined} /></button></th>;
}

export default function Products() {
  const { products, address } = useChain();
  const [params] = useSearchParams();
  const [text, setText] = useState(""), [stage, setStage] = useState("all"), [category, setCategory] = useState("all"), [mine, setMine] = useState(params.has("mine"));
  const [sort, setSort] = useState({ by: "last", up: false }), [page, setPage] = useState(0), [size, setSize] = useState(10);
  const categories = [...new Set(products.map((p) => p.category))].sort(), q = text.trim().toLowerCase();
  const list = products.filter((p) => (!q || `${p.name} ${p.manufacturer.name} ${p.uid} ${p.code}`.toLowerCase().includes(q)) && (stage === "all" || p.state === Number(stage)) && (category === "all" || p.category === category) && (!mine || p.mine))
    .sort((a, b) => { const x = SORT[sort.by](a), y = SORT[sort.by](b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.up ? 1 : -1); });
  const at = Math.min(page, Math.max(0, Math.ceil(list.length / size) - 1));
  const filter = (set) => (value) => { set(value); setPage(0); };
  const clear = () => { setText(""); setStage("all"); setCategory("all"); setMine(false); setPage(0); };
  return (
    <section className="page">
      <title>Products · Securechain</title><h1>Products</h1>
      <div className="filters">
        <TextField id="filter-text" size="small" label="Filter by name, maker or ID" value={text} onChange={(e) => filter(setText)(e.target.value)} />
        <TextField id="filter-stage" select size="small" label="Stage" value={stage} onChange={(e) => filter(setStage)(e.target.value)}><MenuItem value="all">All stages</MenuItem>{STAGES.map((s, i) => <MenuItem key={s.label} value={String(i)}>{s.label}</MenuItem>)}</TextField>
        <TextField id="filter-category" select size="small" label="Category" value={category} onChange={(e) => filter(setCategory)(e.target.value)}><MenuItem value="all">All categories</MenuItem>{categories.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</TextField>
        {address && <label className="check"><input type="checkbox" checked={mine} onChange={(e) => filter(setMine)(e.target.checked)} />Only products I have handled</label>}
      </div>
      {!list.length ? <div className="empty"><h2>{products.length ? "No products match" : "No products yet"}</h2><p>{products.length ? "Try a shorter name, or clear the filters." : "They appear here once a manufacturer registers one."}</p>{products.length > 0 && <Button variant="outlined" onClick={clear}>Clear filters</Button>}</div> : (
        <>
          <table className="work list">
            <thead><tr><Heading name="uid" sort={sort} onSort={setSort}>Product</Heading><th>Category</th><Heading name="state" sort={sort} onSort={setSort}>Stage</Heading><th>Owner</th><Heading name="price" sort={sort} onSort={setSort} right>Price</Heading><Heading name="last" sort={sort} onSort={setSort} right>Last step</Heading></tr></thead>
            <tbody>{list.slice(at * size, at * size + size).map((p) => (
              <tr key={p.uid}><td data-l="Product"><ProductName product={p} /></td><td data-l="Category">{p.category}</td><td data-l="Stage"><span className="stagecell"><MiniRail state={p.state} />{p.stage.label}</span></td><td data-l="Owner"><Address value={p.owner} /></td><td data-l="Price" className="r">{num(p.price)}</td><td data-l="Last step" className="r">{p.late ? <Waited product={p} /> : ago(p.waited)}</td></tr>
            ))}</tbody>
          </table>
          <TablePagination component="div" rowsPerPageOptions={[10, 25, 50]} count={list.length} rowsPerPage={size} page={at} onPageChange={(_, n) => setPage(n)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} />
        </>
      )}
    </section>
  );
}

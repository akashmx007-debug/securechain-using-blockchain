import { Suspense, useCallback } from "react";
import Button from "@mui/material/Button";
import { Link, NavLink, Outlet, useSearchParams } from "react-router";
import { useChain } from "../context/useChain";
import { NETWORK } from "../config";
import { num } from "../utils/format";
import { AccountMenu } from "./AccountMenu";
import { Finder } from "./Finder";
import { AddIcon, OverviewIcon, ProductsIcon, RolesIcon, TasksIcon, TraceIcon, TransactionsIcon } from "./icons";
import { Banners, Gate } from "./Notices";
import { ProductPanel } from "./ProductPanel";
import { RegisterDialog } from "./RegisterDialog";
import { ReviewDialog } from "./ReviewDialog";
import { Toast } from "./Toast";
import { Wordmark } from "./Wordmark";

const NAV = [["/", "Overview", OverviewIcon], ["/tasks", "Tasks", TasksIcon], ["/products", "Products", ProductsIcon], ["/trace", "Trace", TraceIcon], ["/transactions", "Transactions", TransactionsIcon], ["/roles", "Roles", RolesIcon]];

export function Layout() {
  const { role, tasks, block, status } = useChain();
  const [params, setParams] = useSearchParams(), maker = role === "manufacturer";
  const register = useCallback(() => setParams((p) => { p.set("register", "1"); return p; }), [setParams]);
  const closeRegister = useCallback(() => setParams((p) => { p.delete("register"); return p; }, { replace: true }), [setParams]);
  const pages = NAV.filter(([to]) => !(to === "/tasks" && role === "admin"));
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="app">
        <aside className="side">
          <Link className="home" to="/"><Wordmark /></Link>
          {maker && <Button className="newbtn" variant="contained" disableElevation startIcon={<AddIcon />} onClick={register}>Register product</Button>}
          <nav aria-label="Main">{pages.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={to === "/roles" && role !== "admin" ? "offphone" : undefined}><Icon /><span>{label}</span>{to === "/tasks" && tasks.length > 0 && <b aria-label={`${tasks.length} waiting`}>{tasks.length}</b>}</NavLink>
          ))}</nav>
          <footer><p><i className={status === "ready" ? "live" : "live down"} />{NETWORK.name}{block > 0 && `, block ${num(block)}`}</p></footer>
        </aside>
        <main id="main">
          <div className="bar"><Link className="home small" to="/"><Wordmark /></Link><Finder /><AccountMenu /></div>
          <Banners />
          <Gate><Suspense fallback={<p className="quiet page">Loading…</p>}><Outlet context={{ register }} /></Suspense></Gate>
        </main>
        {maker && <Button className="fab" variant="contained" startIcon={<AddIcon />} onClick={register}>Register</Button>}
      </div>
      <ProductPanel /><RegisterDialog open={maker && params.has("register")} onClose={closeRegister} /><ReviewDialog /><Toast />
    </>
  );
}

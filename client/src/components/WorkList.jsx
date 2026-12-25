// What this account can do next, and what is running late elsewhere.
import Button from "@mui/material/Button";
import { Link, useNavigate } from "react-router";
import { useChain } from "../context/useChain";
import { plural, word } from "../utils/format";
import { LateTable, WorkTable } from "./work";

const heading = (n) => (n ? `${plural(n, "product")} ${n === 1 ? "needs" : "need"} you` : "Nothing is waiting for you");

const Late = ({ items, title }) => items.length > 0 && <><header className="sec gap"><h2>{title}</h2></header><LateTable items={items} /></>;

export function WorkList({ brief }) {
  const { tasks, market, late, role } = useChain(), navigate = useNavigate();
  const elsewhere = late.filter((p) => !p.task), cut = (list, n) => (brief ? list.slice(0, n) : list);
  if (role === "admin") return (
    <>
      <div className="empty"><h2>Administrators do not handle products</h2><p>Your part is deciding who can. Grant the four operating roles, then each account sees its own work here.</p><Button variant="contained" disableElevation onClick={() => navigate("/roles")}>Manage roles</Button></div>
      <Late items={elsewhere} title={`${plural(elsewhere.length, "product")} running late`} />
    </>
  );
  if (!role) return (
    <>
      <div className="empty"><h2>You are looking as a visitor</h2><p>Every product and its history is open to read. Connect an account with a role to sign steps.</p></div>
      <Late items={elsewhere} title={`${plural(elsewhere.length, "product")} running late`} />
    </>
  );
  const buys = role === "thirdParty" || role === "customer";
  return (
    <>
      <header className="sec"><h2>{heading(tasks.length)}</h2>{brief && tasks.length > 5 && <Link className="link" to="/tasks">See all {tasks.length}</Link>}</header>
      {tasks.length ? <WorkTable items={cut(tasks, 5)} /> : <p className="quiet">You are up to date. New work appears here as soon as the step before it is confirmed.</p>}
      {buys && <>
        <header className="sec gap"><h2>{market.length ? `${plural(market.length, "product")} you can buy` : "Nothing is on sale right now"}</h2>{brief && market.length > 3 && <Link className="link" to="/tasks">See all {market.length}</Link>}</header>
        {market.length > 0 && <WorkTable items={cut(market, 3)} market />}
      </>}
      {brief && <Late items={elsewhere} title={`${word(elsewhere.length)} running late ${elsewhere.length === 1 ? "is" : "are"} with someone else`} />}
    </>
  );
}

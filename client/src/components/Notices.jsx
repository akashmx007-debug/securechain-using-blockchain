// What to say when something outside the app needs attention.
import { useState } from "react";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import { useChain } from "../context/useChain";
import { IS_LOCAL, NETWORK, RPC_URL } from "../config";
import { Address } from "./Address";

const State = ({ title, children }) => <section className="state" role="status"><h1>{title}</h1>{children}</section>;

function Loading() {
  return (
    <section aria-busy="true" aria-label="Loading products from the chain">
      <div className="field loading"><h1>Loading products from the chain…</h1><Skeleton variant="rounded" height={190} /></div>
      <div className="loadinglist">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} />)}</div>
    </section>
  );
}

// Replaces the page when there is nothing useful to show yet.
export function Gate({ children }) {
  const { status, products, refresh } = useChain();
  if (status === "not-deployed") return (
    <State title={`The contract is not on ${NETWORK.name} yet`}>
      {IS_LOCAL ? <p>In a second terminal, run <code>npm run deploy:local</code>. Add sample products with <code>npm run demo</code>. This page updates by itself.</p> : <p>The site is looking for the contract on the wrong network, or it has not been deployed.</p>}
    </State>
  );
  if (products.length || status === "ready") return children;
  if (status === "offline") return (
    <State title="Cannot reach the blockchain">
      {IS_LOCAL ? <p>Nothing is answering at <code>{RPC_URL}</code>. Start a local chain with <code>npm run dev</code>.</p> : <p>The network is not answering. It may be busy, or your connection may be down.</p>}
      <Button variant="contained" disableElevation onClick={() => refresh()}>Try again</Button>
    </State>
  );
  if (status === "unreadable") return (
    <State title="The contract gave an unexpected answer">
      <p>The contract on {NETWORK.name} does not match this version of the app.{IS_LOCAL && <> Start over with <code>npm run dev</code>, or run <code>npm run deploy:local</code> again.</>}</p>
      <Button variant="contained" disableElevation onClick={() => refresh()}>Try again</Button>
    </State>
  );
  return <Loading />;
}

export function Banners() {
  const { status, products, account, role, members, wrongNetwork, fixNetwork } = useChain();
  const [problem, setProblem] = useState("");
  const fix = async () => { try { setProblem(""); await fixNetwork(); } catch { setProblem("The wallet did not switch. You can change the network in the wallet itself."); } };
  return (
    <>
      {["offline", "unreadable"].includes(status) && products.length > 0 && <div className="banner warn" role="status"><p>The blockchain is not answering. This is the last known state, and the app keeps trying.</p></div>}
      {wrongNetwork && <div className="banner warn" role="status"><p>{problem || `Your wallet is on another network. Switch to ${NETWORK.name} to sign.`}</p><Button size="small" variant="outlined" color="inherit" onClick={fix}>Switch network</Button></div>}
      {account && !role && status === "ready" && <div className="banner" role="status"><p>This account has no role yet, so it can look but not sign. The administrator can grant one: <Address value={members.admin[0]} /></p></div>}
    </>
  );
}

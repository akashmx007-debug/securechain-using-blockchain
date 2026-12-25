// Who you are signed in as, and how to change that.
import { useState } from "react";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useChain } from "../context/useChain";
import { ROLES } from "../chain/lifecycle";
import { short } from "../utils/format";
import { Identicon } from "./Address";

export function AccountMenu() {
  const { account, address, role, roles, setRole, wallets, demoAccounts, members, products, connect, openDemo, disconnect } = useChain();
  const [anchor, setAnchor] = useState(null), [problem, setProblem] = useState(""), [copied, setCopied] = useState(false);
  const close = () => { setAnchor(null); setProblem(""); setCopied(false); };
  const demos = Object.keys(ROLES).flatMap((r) => members[r].filter((a) => demoAccounts.includes(a)).map((a) => [r, a]));
  const company = (a) => products.findLast((p) => p.manufacturer.address === a)?.manufacturer.name;
  const pick = async (wallet) => {
    try { await connect(wallet); close(); } catch (error) { setProblem(error.code === 4001 ? "You closed the wallet before connecting." : error.code === -32002 ? "Your wallet is already asking. Open it to continue." : "The wallet did not connect. Try again."); }
  };
  return (
    <>
      {account ? (
        <button type="button" className="as" aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)}>
          <Identicon value={address} size={30} /><span><small>{account.kind === "demo" ? "Viewing as" : short(address)}</small>{" "}<b>{role ? ROLES[role] : "No role yet"}</b></span>
        </button>
      ) : <Button variant="contained" disableElevation aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>Connect wallet</Button>}
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={close} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ paper: { className: "accountmenu" } }}>
        {demos.length > 0 && <li className="menuhead" role="presentation">Demo accounts on this local chain</li>}
        {demos.map(([r, a]) => <MenuItem key={r + a} selected={a === address && r === role} onClick={() => { openDemo(a); setRole(r); close(); }}><Identicon value={a} size={24} /><span>{ROLES[r]} <small>{[short(a), r === "manufacturer" && company(a)].filter(Boolean).join(", ")}</small></span></MenuItem>)}
        {demos.length > 0 && <Divider />}
        {account?.kind === "wallet" && roles.length > 1 && [<li key="h" className="menuhead" role="presentation">Act as</li>, ...roles.map((r) => <MenuItem key={r} selected={r === role} onClick={() => { setRole(r); close(); }}>{ROLES[r]}</MenuItem>), <Divider key="d" />]}
        <li className="menuhead" role="presentation">Your own wallet</li>
        {wallets.map((w) => <MenuItem key={w.id} selected={account?.wallet?.id === w.id} onClick={() => pick(w)}>{account?.wallet?.id === w.id ? `${w.name}, connected` : `Connect ${w.name}`}</MenuItem>)}
        {!wallets.length && <MenuItem component="a" href="https://metamask.io/download" target="_blank" rel="noreferrer">No wallet found. Get MetaMask</MenuItem>}
        {problem && <li className="menuproblem" role="alert">{problem}</li>}
        {account && <Divider />}
        {account && <MenuItem onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true), () => {})}>{copied ? "Address copied" : "Copy my address"}</MenuItem>}
        {account && <MenuItem onClick={() => { disconnect(); close(); }}>Browse without an account</MenuItem>}
      </Menu>
    </>
  );
}

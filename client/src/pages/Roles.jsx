import { useState } from "react";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { getAddress } from "ethers";
import { useChain } from "../context/useChain";
import { OPERATING_ROLES, ROLES } from "../chain/lifecycle";
import { plural } from "../utils/format";
import { addressError } from "../utils/validate";
import { Address } from "../components/Address";

export default function Roles() {
  const { members, products, demoAccounts, role, ask, pending } = useChain(), admin = role === "admin";
  const unused = demoAccounts.filter((a) => !Object.values(members).some((list) => list.includes(a)));
  const [form, setForm] = useState({ role: "manufacturer", address: "" }), [error, setError] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const problem = addressError(form.address, members[form.role], ROLES[form.role]);
    setError(problem);
    if (!problem) ask({ kind: "grant", role: form.role, address: getAddress(form.address.trim()), onSent: () => setForm((f) => ({ ...f, address: "" })) });
  };
  const handled = (r, address) => products.filter((p) => p[r]?.address === address).length;
  return (
    <section className="page">
      <title>Roles · Securechain</title><h1>Roles</h1><p className="lead">A role decides which steps an account may sign.</p>
      {admin ? (
        <form className="grant" onSubmit={submit} noValidate>
          <TextField id="grant-role" select size="small" label="Role" value={form.role} onChange={(e) => { setForm({ ...form, role: e.target.value }); setError(""); }}>{OPERATING_ROLES.map((r) => <MenuItem key={r} value={r}>{ROLES[r]}</MenuItem>)}</TextField>
          <TextField id="grant-address" size="small" label="Account address" autoComplete="off" value={form.address} onChange={(e) => { setForm({ ...form, address: e.target.value }); setError(""); }} error={Boolean(error)} helperText={error || (unused.length > 0 && `This local chain has ${plural(unused.length, "unused demo account")}. Click the box to pick one.`)} slotProps={{ htmlInput: { list: "unused-accounts" } }} />
          <datalist id="unused-accounts">{unused.map((a) => <option key={a} value={a} />)}</datalist>
          <Button type="submit" variant="contained" disableElevation disabled={Boolean(pending.grant)}>{pending.grant ? "Confirming" : "Grant role"}</Button>
        </form>
      ) : <div className="notice"><p>Only the administrator can grant or remove roles. The administrator is <Address value={members.admin[0]} /></p></div>}
      <table className="work list roles">
        <thead><tr><th>Account</th><th>Role</th><th className="r">Products handled</th>{admin && <th><span className="sr">Action</span></th>}</tr></thead>
        <tbody>{OPERATING_ROLES.flatMap((r) => members[r].map((address) => (
          <tr key={r + address}><td data-l="Account"><Address value={address} /></td><td data-l="Role">{ROLES[r]}</td><td data-l="Products handled" className="r">{handled(r, address)}</td>{admin && <td className="act"><Button size="small" variant="outlined" color="inherit" disabled={Boolean(pending.revoke)} aria-label={`Remove the ${ROLES[r].toLowerCase()} role from ${address}`} onClick={() => ask({ kind: "revoke", role: r, address })}>Remove</Button></td>}</tr>
        )))}</tbody>
      </table>
    </section>
  );
}

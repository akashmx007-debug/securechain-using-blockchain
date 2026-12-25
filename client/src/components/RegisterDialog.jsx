// Registering a product. What was typed stays put until it is sent, and comes back if the chain refuses it.
import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import TextField from "@mui/material/TextField";
import { useChain } from "../context/useChain";
import { productErrors } from "../utils/validate";

const BLANK = { name: "", code: "", price: "", category: "", makerName: "", makerDetails: "", longitude: "", latitude: "" };

export function RegisterDialog({ open, onClose }) {
  const { products, address, ask } = useChain();
  const last = products.filter((p) => p.manufacturer.address === address).at(-1)?.manufacturer;
  const known = last && { makerName: last.name, makerDetails: last.details, longitude: String(last.longitude), latitude: String(last.latitude) };
  const [form, setForm] = useState(BLANK), [touched, setTouched] = useState({}), [tried, setTried] = useState(false);
  const values = { ...form, ...Object.fromEntries(Object.entries(known || {}).filter(([k]) => !touched[k])) };
  const errors = productErrors(values), categories = [...new Set(products.map((p) => p.category))].sort();

  const fillIn = (next, mark) => { setForm(next); setTouched(mark); setTried(false); };
  useEffect(() => fillIn(BLANK, {}), [address]);
  const submit = (event) => {
    event.preventDefault();
    if (errors) { setTried(true); return; }
    const everyField = Object.fromEntries(Object.keys(BLANK).map((key) => [key, true]));
    ask({ kind: "register", form: values, onSent: () => { fillIn(BLANK, {}); onClose(); }, onFailed: () => fillIn(values, everyField) });
  };

  const field = (key, label, more = {}) => (
    <TextField id={`register-${key}`} label={label} size="small" value={values[key]} onChange={(e) => { setTouched({ ...touched, [key]: true }); setForm({ ...form, [key]: e.target.value }); }} error={tried && Boolean(errors?.[key])} helperText={tried ? errors?.[key] : ""} {...more} />
  );
  const number = { slotProps: { htmlInput: { inputMode: "numeric" } } }, decimal = { slotProps: { htmlInput: { inputMode: "decimal" } } };
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="register-title" slotProps={{ paper: { className: "register" } }}>
      <form noValidate onSubmit={submit}>
        <h2 id="register-title">Register a product</h2>
        <fieldset><legend>Product</legend>
          {field("name", "Product name", { className: "wide", autoFocus: true })}{field("code", "Product code", number)}{field("price", "Price", number)}{field("category", "Category", { className: "wide", slotProps: { htmlInput: { list: "categories" } } })}
          <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </fieldset>
        <fieldset><legend>Where it was made</legend>
          {known && <p className="hint wide">Filled in from your last registration.</p>}
          {field("makerName", "Manufacturer name", { className: "wide" })}{field("makerDetails", "Manufacturer details", { className: "wide" })}{field("longitude", "Longitude", decimal)}{field("latitude", "Latitude", decimal)}
        </fieldset>
        <div className="buttons"><Button variant="outlined" color="inherit" onClick={onClose}>Cancel</Button><Button type="submit" variant="contained" disableElevation>Review and sign</Button></div>
      </form>
    </Dialog>
  );
}

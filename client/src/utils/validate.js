// Every rule the contract enforces is checked here first, so nobody pays a fee to learn about a typo.
import { isAddress } from "ethers";

const MAX_TEXT = 160;
const text = (v) => (!v.trim() ? "Required" : v.trim().length > MAX_TEXT ? `Keep this under ${MAX_TEXT} characters` : "");
const whole = (v, what) => (!String(v).trim() ? "Required" : /^\d{1,15}$/.test(String(v).trim()) ? "" : `${what} must be a whole number of up to 15 digits`);

export function placeError(kind, value) {
  const v = String(value).trim(), max = kind === "longitude" ? 180 : 90;
  if (!v) return "Required";
  if (!/^-?\d+(\.\d+)?$/.test(v)) return "Use a decimal number, such as 73.8630";
  return Math.abs(Number(v)) > max ? `Must be between -${max} and ${max}` : "";
}

const found = (errors) => (Object.values(errors).some(Boolean) ? errors : null);

export const placeErrors = (place) => found({ longitude: placeError("longitude", place.longitude), latitude: placeError("latitude", place.latitude) });

export const productErrors = (f) => found({
  name: text(f.name), code: whole(f.code, "Product code"), price: whole(f.price, "Price"), category: text(f.category),
  makerName: text(f.makerName), makerDetails: text(f.makerDetails), longitude: placeError("longitude", f.longitude), latitude: placeError("latitude", f.latitude),
});

export function addressError(value, members, roleName) {
  const v = value.trim();
  if (!v) return "Required";
  if (!/^0x[0-9a-fA-F]{40}$/.test(v)) return "An address starts with 0x and has 40 characters after it.";
  if (!isAddress(v)) return "This address has a typo. Copy it again from the wallet.";
  return members.some((m) => m.toLowerCase() === v.toLowerCase()) ? `This account is already a ${roleName.toLowerCase()}.` : "";
}

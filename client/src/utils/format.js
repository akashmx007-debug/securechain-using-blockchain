import { DAY } from "../chain/lifecycle";

const date = (options) => new Intl.DateTimeFormat("en-GB", options);
const DATE_TIME = date({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const SHORT_DAY = date({ day: "numeric", month: "short" });
const LONG_DAY = date({ weekday: "long", day: "numeric", month: "long" });

export const dateTime = (t) => DATE_TIME.format(t);
export const day = (t) => SHORT_DAY.format(t);
export const longDay = (t) => LONG_DAY.format(t);
export const num = (n) => n.toLocaleString("en-US");
export const short = (address) => (address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "");
export const shortHash = (hash) => (hash ? `${hash.slice(0, 10)}…${hash.slice(-4)}` : "");
export const uidText = (uid) => String(uid).padStart(4, "0");
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const word = (n) => WORDS[n] || String(n);

export function span(ms) {
  if (ms < 3_600_000) return `${Math.max(1, Math.round(ms / 60_000))} min`;
  if (ms < DAY) return `${Math.round(ms / 3_600_000)} h`;
  const days = (ms / DAY).toFixed(1).replace(".0", "");
  return `${days} ${days === "1" ? "day" : "days"}`;
}
export const ago = (ms) => (ms < 60_000 ? "just now" : `${span(ms)} ago`);

export const place = ({ longitude, latitude }) => `${Math.abs(latitude)}° ${latitude < 0 ? "S" : "N"}, ${Math.abs(longitude)}° ${longitude < 0 ? "W" : "E"}`;

// Distance over the ground between two places, in kilometres.
export function km(a, b) {
  const r = (x) => (x * Math.PI) / 180, dLat = r(b.latitude - a.latitude), dLon = r(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return Math.round(12_742 * Math.asin(Math.sqrt(h)));
}

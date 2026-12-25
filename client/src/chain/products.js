// Turns what the contract returns into named, plain objects. The rest of the app never sees raw contract data.
import { ZeroAddress, ZeroHash, getAddress, id } from "ethers";
import { OPERATING_ROLES } from "./lifecycle";

export const ROLE_IDS = { manufacturer: id("MANUFACTURER_ROLE"), thirdParty: id("THIRD_PARTY_ROLE"), deliveryHub: id("DELIVERY_HUB_ROLE"), customer: id("CUSTOMER_ROLE"), admin: ZeroHash };
const PAGE = 50;

// The contract stores places as whole millionths of a degree.
export const toMicro = (degrees) => BigInt(Math.round(Number(degrees) * 1e6));
const toDegrees = (micro) => Number(micro) / 1e6;

export function toProduct({ uid, owner, product: p, steps: signed }) {
  const steps = Array.from(signed); // the raw list throws when it is read past its end
  const place = (step) => (steps[step] ? { longitude: toDegrees(steps[step].longitude), latitude: toDegrees(steps[step].latitude) } : {});
  const party = (address, step) => (address === ZeroAddress ? null : { address, ...place(step) });
  return {
    uid: Number(uid), owner, state: Number(p.state),
    name: p.productName, category: p.productCategory, code: p.productCode, price: p.productPrice,
    manufacturer: { address: p.manufacturer, name: p.manufacturerName, details: p.manufacturerDetails, ...place(0) },
    thirdParty: party(p.thirdParty, 3), deliveryHub: party(p.deliveryHub, 6), customer: party(p.customer),
    history: steps.map((s, step) => ({ step, from: s.actor, ts: Number(s.timestamp) * 1000 })),
  };
}

export async function readProducts(contract) {
  const count = Number(await contract.productCount());
  const pages = await Promise.all(Array.from({ length: Math.ceil(count / PAGE) }, (_, i) => contract.getProducts(1 + i * PAGE, PAGE)));
  return pages.flatMap((page) => Array.from(page, toProduct));
}

export async function readMembers(contract) {
  const roles = [...OPERATING_ROLES, "admin"];
  const lists = await Promise.all(roles.map((role) => contract.getRoleMembers(ROLE_IDS[role])));
  return Object.fromEntries(roles.map((role, i) => [role, Array.from(lists[i], (a) => getAddress(a))]));
}

export const UNREACHABLE = ["ECONNREFUSED", "NETWORK_ERROR", "TIMEOUT", "SERVER_ERROR"];

// Finds the transaction behind every step. Some public nodes refuse long ranges of blocks, so a refused range is halved and retried.
export async function readTransactions(contract, from, to) {
  if (from > to) return {};
  try {
    const logs = await contract.queryFilter(contract.filters.StepRecorded(), from, to);
    return Object.fromEntries(logs.map((l) => [`${l.args.uid}:${l.args.state}`, { hash: l.transactionHash, block: l.blockNumber }]));
  } catch (error) {
    if (to - from < 500 || UNREACHABLE.includes(error.code)) throw error;
    const middle = Math.floor((from + to) / 2);
    return { ...(await readTransactions(contract, from, middle)), ...(await readTransactions(contract, middle + 1, to)) };
  }
}

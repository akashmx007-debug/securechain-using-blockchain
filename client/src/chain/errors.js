// Turns any failure into a title and one sentence that says what to do next.
import { Interface } from "ethers";
import abi from "./abi.json";
import { OPERATING_ROLES, ROLES, STAGES } from "./lifecycle";
import { ROLE_IDS, UNREACHABLE } from "./products";
import { short } from "../utils/format";

const iface = new Interface(abi);

function refusal(error) {
  if (error?.revert?.name) return error.revert;
  const data = [error?.data, error?.info?.error?.data, error?.info?.error?.data?.data, error?.error?.data].find((d) => typeof d === "string" && d.length >= 10);
  try { return data ? iface.parseError(data) : null; } catch { return null; }
}

const REASONS = {
  WrongStep: ([, current]) => ["This product has already moved on", `It is now at “${STAGES[Number(current)].label}”, so this step cannot be signed.`],
  NotYourProduct: ([, responsible]) => ["This step belongs to another account", `Only ${short(responsible)} can sign it.`],
  ProductNotFound: ([uid]) => ["Product not found", `There is no product with ID ${uid} on this chain.`],
  TextRequired: () => ["Some details are missing", "Names, maker details and category are all required."],
  InvalidLocation: () => ["That place is not on the map", "Longitude runs from -180 to 180 and latitude from -90 to 90."],
  AccessControlUnauthorizedAccount: ([, role]) => {
    const name = OPERATING_ROLES.find((r) => ROLE_IDS[r] === role);
    return name ? ["Your account does not have this role", `The administrator can grant it the ${ROLES[name].toLowerCase()} role.`] : ["Only the administrator can do this", "Switch to the administrator's account and try again."];
  },
};

export function explain(error) {
  const code = error?.code ?? error?.info?.error?.code;
  if (code === "ACTION_REJECTED" || code === 4001 || error?.info?.error?.code === 4001) return { rejected: true, title: "You rejected the request", text: "Nothing was recorded, and nothing has changed." };
  const known = refusal(error);
  if (known && REASONS[known.name]) { const [title, text] = REASONS[known.name](known.args); return { title, text }; }
  if (code === "SLOW") return { title: "Still not confirmed", text: "The network is slow, or the wallet dropped the request. Check the wallet before you try again." };
  if (code === "TRANSACTION_REPLACED") return { title: "The transaction was cancelled", text: "Your wallet replaced it before it was confirmed, so nothing was recorded." };
  if (code === "INSUFFICIENT_FUNDS") return { title: "Not enough ETH for the network fee", text: "Add some ETH to this account, then try again." };
  if (UNREACHABLE.includes(code)) return { title: "Cannot reach the blockchain", text: "Check the connection, then try again." };
  if (code === "CALL_EXCEPTION") return { title: "The contract refused this step", text: "Refresh the page to see the product's latest step." };
  return { title: "Something went wrong", text: String(error?.shortMessage || error?.message || "Please try again.").slice(0, 160) };
}

// The nine steps, in words. The order and the names of the calls mirror contracts/SupplyChain.sol.

export const ROLES = { manufacturer: "Manufacturer", thirdParty: "Third party", deliveryHub: "Delivery hub", customer: "Customer", admin: "Administrator" };
export const OPERATING_ROLES = ["manufacturer", "thirdParty", "deliveryHub", "customer"];

// Where a product can be. The index is the contract's State. `next` is the one step that may follow.
export const STAGES = [
  { label: "Manufactured", short: "Made", owner: "manufacturer", next: { role: "thirdParty", verb: "Buy", todo: "Third party buys it", waits: "A third party to buy it", call: "purchaseByThirdParty" } },
  { label: "Sold to third party", short: "Sold", owner: "manufacturer", next: { role: "manufacturer", verb: "Ship", todo: "Ship to the third party", waits: "The manufacturer to ship it", call: "shipToThirdParty" } },
  { label: "On the way to third party", short: "In transit", owner: "manufacturer", moving: true, next: { role: "thirdParty", verb: "Receive", todo: "Confirm it arrived", waits: "The third party to confirm arrival", call: "receiveByThirdParty", place: true } },
  { label: "At third party", short: "At third party", owner: "thirdParty", next: { role: "customer", verb: "Buy", todo: "Customer buys it", waits: "A customer to buy it", call: "purchaseByCustomer" } },
  { label: "Sold to customer", short: "Sold", owner: "thirdParty", next: { role: "thirdParty", verb: "Ship", todo: "Ship to a delivery hub", waits: "The third party to ship it", call: "shipByThirdParty" } },
  { label: "On the way to hub", short: "In transit", owner: "thirdParty", moving: true, next: { role: "deliveryHub", verb: "Receive", todo: "Confirm it arrived", waits: "A delivery hub to confirm arrival", call: "receiveByDeliveryHub", place: true } },
  { label: "At delivery hub", short: "At hub", owner: "deliveryHub", next: { role: "deliveryHub", verb: "Ship", todo: "Send out for delivery", waits: "The hub to send it out", call: "shipByDeliveryHub" } },
  { label: "Out for delivery", short: "Out for delivery", owner: "deliveryHub", moving: true, next: { role: "customer", verb: "Receive", todo: "Confirm it arrived", waits: "The customer to confirm arrival", call: "receiveByCustomer" } },
  { label: "Delivered", short: "Delivered", owner: "customer", next: null },
];
export const DELIVERED = STAGES.length - 1;

// How each step reads once it has been signed.
export const STEPS = [
  { done: "Registered", by: "manufacturer" },
  { done: "Bought by third party", by: "thirdParty" },
  { done: "Shipped by manufacturer", by: "manufacturer" },
  { done: "Received by third party", by: "thirdParty" },
  { done: "Bought by customer", by: "customer" },
  { done: "Shipped by third party", by: "thirdParty" },
  { done: "Received at delivery hub", by: "deliveryHub" },
  { done: "Shipped by delivery hub", by: "deliveryHub" },
  { done: "Received by customer", by: "customer" },
];

// The time between one step and the next.
export const HANDOVERS = [
  "Waiting for a third party to buy", "Waiting for the manufacturer to ship", "Travelling to the third party", "Waiting for a customer to buy",
  "Waiting for the third party to ship", "Travelling to the delivery hub", "Waiting at the delivery hub", "Out for delivery",
];

export const DAY = 86_400_000;
export const LATE_AFTER = 3 * DAY;

// "task": this product is waiting for this account. "market": anyone with the role may buy it.
export function taskFor(role, address, product) {
  const next = STAGES[product.state].next;
  if (!address || !next || next.role !== role) return null;
  if (next.verb === "Buy") return "market";
  if (product.state === 5) return "task"; // any delivery hub may receive a parcel in transit
  return product[role]?.address === address ? "task" : null;
}

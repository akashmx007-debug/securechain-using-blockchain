// Puts nine sample products on a public test network, so that visitors see something and every step is tried for real.
// The deploying wallet signs everything, so it first gives itself the four roles. Can be run again if it was interrupted.
const { ethers } = require("hardhat");
const { MAKERS, THIRD_PARTIES, DELIVERY_HUBS, PRODUCTS } = require("./demo-products");
const deployments = require("../client/src/chain/deployments.json");

// Name in demo-products.js, and the step each one reaches (0 is registered, 8 is delivered).
const SAMPLES = [
  ["Coffee parchment, 45 kg", 8], ["Servo motor 750 W", 8], ["Roller chain 12B-1", 8], ["Orthodox tea, 25 kg chest", 8], ["Cardamom, 10 kg carton", 8],
  ["White tea, 5 kg tin", 7], ["Line filter LF-16", 5], ["Drive shaft DS-12", 3], ["Relay board 8 channel", 0],
];
const STEPS = ["Registered", "Bought by third party", "Shipped by manufacturer", "Received by third party", "Bought by customer", "Shipped by third party", "Received at delivery hub", "Shipped by delivery hub", "Received by customer"];
const micro = ([longitude, latitude]) => [Math.round(longitude * 1e6), Math.round(latitude * 1e6)];

const pause = () => new Promise((r) => setTimeout(r, 4000));

// Public nodes are often a block behind each other, so a refusal may only mean "not seen yet".
async function patiently(send, tries = 8) {
  try { return await send(); } catch (error) {
    if (tries === 1) throw error;
    await pause();
    return patiently(send, tries - 1);
  }
}

async function main() {
  const { chainId } = await ethers.provider.getNetwork(), [me] = await ethers.getSigners(), live = deployments[chainId];
  if (chainId === 31337n) throw new Error("This is for a public test network. On your own computer, use `npm run demo`.");
  if (!me || !live) throw new Error("Deploy the contract first, with `npm run deploy:sepolia`.");
  const chain = await ethers.getContractAt("SupplyChain", live.address);

  // Transactions of an interrupted run may still be on their way. Let them land before looking at what is there.
  for (let tries = 0; (await me.getNonce("pending")) !== (await me.getNonce("latest")); tries++) {
    if (tries > 60) throw new Error("Earlier transactions of this wallet are still waiting. Try again later.");
    await pause();
  }

  const existing = Array.from(await chain.getProducts(1, SAMPLES.length)), at = SAMPLES.map((_, i) => (existing[i] ? Number(existing[i].product.state) : -1));
  if (existing.some((p, i) => p.product.productName !== SAMPLES[i][0])) throw new Error("This contract already has other products, so nothing was added.");

  // Everything in one round is sent at once and confirmed together, in the order it was sent.
  let nonce = await me.getNonce(), signed = 0;
  const round = async (what, calls) => {
    if (!calls.length) return;
    const sent = [];
    for (const call of calls) sent.push(await patiently(() => call({ nonce: nonce + sent.length })));
    nonce += sent.length;
    for (const tx of sent) if ((await tx.wait()).status !== 1) throw new Error(`${what} failed in transaction ${tx.hash}.`);
    signed += sent.length; console.log(`${what}: ${sent.length}`);
  };

  const roles = await Promise.all([chain.MANUFACTURER_ROLE(), chain.THIRD_PARTY_ROLE(), chain.DELIVERY_HUB_ROLE(), chain.CUSTOMER_ROLE()]), held = await Promise.all(roles.map((role) => chain.hasRole(role, me.address)));
  await round("Roles", roles.filter((_, i) => !held[i]).map((role) => (options) => chain.grantRole(role, me.address, options)));

  const products = SAMPLES.map(([name]) => PRODUCTS.find((p) => p[1] === name)), calls = (i) => {
    const [maker, name, code, price, category, , , third, hub] = products[i], m = MAKERS[maker], uid = i + 1;
    return [
      (o) => chain.manufactureProduct(m.name, m.details, ...micro(m.place), name, code, price, category, o), (o) => chain.purchaseByThirdParty(uid, o), (o) => chain.shipToThirdParty(uid, o),
      (o) => chain.receiveByThirdParty(uid, ...micro(THIRD_PARTIES[third]), o), (o) => chain.purchaseByCustomer(uid, o), (o) => chain.shipByThirdParty(uid, o),
      (o) => chain.receiveByDeliveryHub(uid, ...micro(DELIVERY_HUBS[hub]), o), (o) => chain.shipByDeliveryHub(uid, o), (o) => chain.receiveByCustomer(uid, o),
    ];
  };
  for (let step = 0; step < STEPS.length; step++) {
    const due = SAMPLES.map(([, reached], i) => (reached >= step && at[i] === step - 1 ? i : -1)).filter((i) => i >= 0);
    await round(STEPS[step], due.map((i) => calls(i)[step])); due.forEach((i) => { at[i] = step; });
  }
  console.log(signed ? `Done: ${SAMPLES.length} products, ${signed} transactions.` : "All sample products are already there.");
}

main().catch((error) => { console.error(error.shortMessage || error.message); process.exitCode = 1; });

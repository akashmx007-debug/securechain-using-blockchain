// Fills a freshly deployed local chain with 28 products and about three weeks of history.
// Only for local chains: it signs as several demo accounts and sets the time of each block.
const { ethers, network } = require("hardhat");
const { MAKERS, THIRD_PARTIES, DELIVERY_HUBS, PRODUCTS } = require("./demo-products");
const deployments = require("../client/src/chain/deployments.json");

const DAY = 86_400_000;
const micro = ([longitude, latitude]) => [Math.round(longitude * 1e6), Math.round(latitude * 1e6)];

// Shortest and longest wait, in days, between each step and the next.
const WAITS = [[0.6, 2.8], [0.3, 1.8], [1.6, 3.2], [1.2, 5.5], [0.3, 1.4], [1, 2.4], [0.2, 1], [0.5, 1.6]];

// A small seeded generator, so every run tells the same story.
let seed = 20261225;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Days are counted in working hours, 08:00 to 20:00, so nothing is signed at three in the morning.
const midnight = new Date().setHours(0, 0, 0, 0);
const hours = (Date.now() - midnight) / 3_600_000;
const today = hours < 8 ? -0.001 : Math.min(0.999, (hours - 8) / 12);
const clock = (v) => { const d = Math.floor(v); return midnight + d * DAY + (8 + 12 * (v - d)) * 3_600_000; };

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  if (chainId !== 31337n) throw new Error("Demo data is only for a local chain.");
  const chain = await ethers.getContractAt("SupplyChain", deployments["31337"].address);
  if (await chain.productCount()) { console.log("This chain already has products, so nothing was added."); return; }

  const [, maker1, third1, hub1, customer1, maker2, third2, hub2, customer2, maker3] = await ethers.getSigners();
  const makers = [maker1, maker2, maker3], thirds = [third1, third2], hubs = [hub1, hub2], customers = [customer1, customer2];
  const roles = [["MANUFACTURER_ROLE", makers], ["THIRD_PARTY_ROLE", thirds], ["DELIVERY_HUB_ROLE", hubs], ["CUSTOMER_ROLE", customers]];
  for (const [name, accounts] of roles) for (const account of accounts) await (await chain.grantRole(await chain[name](), account)).wait();

  // Lay every step of every product on one timeline, then sign them in that order.
  const timeline = PRODUCTS.flatMap(([maker, name, code, price, category, reached, since, t, h, c]) => {
    const at = [today - since];
    for (let step = reached - 1; step >= 0; step--) at.unshift(at[0] - (WAITS[step][0] + random() * (WAITS[step][1] - WAITS[step][0])));
    const product = { uid: 0 }, m = MAKERS[maker];
    const sign = [
      () => chain.connect(makers[maker]).manufactureProduct(m.name, m.details, ...micro(m.place), name, code, price, category),
      () => chain.connect(thirds[t]).purchaseByThirdParty(product.uid),
      () => chain.connect(makers[maker]).shipToThirdParty(product.uid),
      () => chain.connect(thirds[t]).receiveByThirdParty(product.uid, ...micro(THIRD_PARTIES[t])),
      () => chain.connect(customers[c]).purchaseByCustomer(product.uid),
      () => chain.connect(thirds[t]).shipByThirdParty(product.uid),
      () => chain.connect(hubs[h]).receiveByDeliveryHub(product.uid, ...micro(DELIVERY_HUBS[h])),
      () => chain.connect(hubs[h]).shipByDeliveryHub(product.uid),
      () => chain.connect(customers[c]).receiveByCustomer(product.uid),
    ];
    return at.map((v, step) => ({ time: Math.floor((clock(v) + random() * 50_000) / 1000), step, product, sign: sign[step] }));
  }).sort((a, b) => a.time - b.time);

  let last = (await ethers.provider.getBlock("latest")).timestamp, uid = 0;
  for (const { time, step, product, sign } of timeline) {
    last = Math.max(last + 1, time);
    await network.provider.send("evm_setNextBlockTimestamp", [last]);
    if (step === 0) product.uid = ++uid;
    await (await sign()).wait();
  }
  // Bring the chain's clock up to the present.
  await network.provider.send("evm_setNextBlockTimestamp", [Math.max(last + 1, Math.floor(Date.now() / 1000))]);
  await network.provider.send("evm_mine");
  console.log(`Added ${uid} products and ${timeline.length} signed steps.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });

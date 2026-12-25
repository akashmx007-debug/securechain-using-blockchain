// A stand-in for the blockchain, for situations that are hard to create on a real one.
import { DAY } from "../src/chain/lifecycle";

export const WHO = {
  admin: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", maker: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", third: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  hub: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", buyer: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", stranger: "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
};
const SIGNED_BY = [WHO.maker, WHO.third, WHO.maker, WHO.third, WHO.buyer, WHO.third, WHO.hub, WHO.hub, WHO.buyer];
const PLACE = { longitude: 73.863, latitude: 18.7606 };

// A product at a given step. Its last step was signed `age` days ago and the earlier ones a day apart.
export function product(uid, state, { name = `Product ${uid}`, age = 1 } = {}) {
  const last = Date.now() - age * DAY;
  return {
    uid, state, name, owner: SIGNED_BY[state], category: "Industrial", code: BigInt(1000 + uid), price: 4200n,
    manufacturer: { address: WHO.maker, name: "Anvaya Components", details: "Chakan, Pune", ...PLACE },
    thirdParty: state >= 1 ? { address: WHO.third, ...(state >= 3 && PLACE) } : null,
    deliveryHub: state >= 6 ? { address: WHO.hub, ...PLACE } : null, customer: state >= 4 ? { address: WHO.buyer } : null,
    history: Array.from({ length: state + 1 }, (_, step) => ({ step, from: SIGNED_BY[step], ts: last - (state - step) * DAY })),
  };
}

export const hashOf = (uid, step) => `0x${(uid * 100 + step).toString(16).padStart(8, "a")}${"0".repeat(56)}`;

export function fakeChain(products = [], { demo = Object.values(WHO) } = {}) {
  const chain = {
    products, block: 40, sent: [], loads: 0, quiet: false, receipt: {}, down: null, refuseEstimate: null, refuseSend: null, refuseConfirm: null,
    members: { manufacturer: [WHO.maker], thirdParty: [WHO.third], deliveryHub: [WHO.hub], customer: [WHO.buyer], admin: [WHO.admin] },
  };
  const unless = (problem, value) => { if (problem) throw problem; return value; };
  chain.api = {
    blockNumber: async () => unless(chain.down, chain.block),
    changed: async () => !chain.quiet,
    load: async () => ++chain.loads && unless(chain.down, { block: chain.block, time: Date.now(), products: chain.products, members: chain.members }),
    transactions: async () => Object.fromEntries(chain.products.flatMap((p) => p.history.map(({ step }) => [`${p.uid}:${step}`, { hash: hashOf(p.uid, step), block: p.uid * 10 + step }]))),
    receipt: async (hash) => ({ ok: true, block: 11, blockHash: hash, from: WHO.maker, through: null, nonce: 3, gasUsed: 260_799n, value: 0n, call: "manufactureProduct(…)", ...chain.receipt }),
    demoAccounts: async () => demo,
    estimate: async () => unless(chain.refuseEstimate, 61_889n),
    send: async (account, method, args) => { unless(chain.refuseSend); chain.sent.push({ from: account.address, method, args }); return { hash: hashOf(999, 0) }; },
    confirm: async () => { unless(chain.refuseConfirm); chain.onConfirm?.(); return { block: ++chain.block, uid: chain.registered || 1 }; },
  };
  return chain;
}

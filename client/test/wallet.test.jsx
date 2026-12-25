// The app with a person's own wallet, on a real local chain.
import { act, screen } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { WHO } from "./fake-chain";
import { rpc, simulatedWallet, startChain } from "./local-chain";

const LOCAL = "0x7a69";
let chain, wallet, uid = 0;
beforeAll(async () => { chain = await startChain(8547); }, 60_000);
afterAll(() => chain?.stop());

// Every test starts with a product of its own, already sold, that the manufacturer has to ship.
beforeEach(async () => {
  const [maker, third] = await Promise.all([chain.provider.getSigner(WHO.maker), chain.provider.getSigner(WHO.third)]);
  await (await chain.contract.connect(maker).manufactureProduct("Anvaya", "Pune", 0, 0, `Pump ${++uid}`, 1, 1, "Industrial")).wait();
  await (await chain.contract.connect(third).purchaseByThirdParty(uid)).wait();
  wallet = simulatedWallet(chain.url, WHO.maker);
});
const stateOf = async (id) => Number((await chain.contract.getProduct(id)).product.state);

async function connect(path = "/tasks") {
  const user = chain.open({ path, as: null });
  act(() => wallet.announce());
  await user.click(await chain.button("Connect wallet")); await user.click(await screen.findByRole("menuitem", { name: "Connect Test Wallet" }));
  return user;
}

describe("a person's own wallet", () => {
  it("moves to the right network, adding it if needed, and then signs", async () => {
    const user = await connect(), { button } = chain;
    await button("0x7099…79C8 Manufacturer"); await screen.findByText("Your wallet is on another network. Switch to Local chain to sign.");
    await user.click(await button(`Ship Pump ${uid}`)); await screen.findByText(/ask to switch network/);
    await user.click(await button("Continue in wallet")); await screen.findByText("Shipped by manufacturer", { selector: ".toast *" });
    expect(wallet.asked).toEqual(["eth_requestAccounts", "wallet_switchEthereumChain", "wallet_addEthereumChain", "eth_sendTransaction"]);
    expect(wallet.chainId).toBe(LOCAL); expect(await stateOf(uid)).toBe(2);
    expect(screen.queryByText(/another network/)).toBeNull();
  });

  it("changes nothing when the person says no", async () => {
    const user = await connect(), { button } = chain; await button("0x7099…79C8 Manufacturer"); act(() => wallet.move(LOCAL)); wallet.agrees = false;
    await user.click(await button(`Ship Pump ${uid}`)); await user.click(await button("Continue in wallet"));
    await screen.findByText("You rejected the request"); await screen.findByText("Nothing was recorded, and nothing has changed."); expect(await stateOf(uid)).toBe(1);
    await button(`Ship Pump ${uid}`);
  });

  it("says so when connecting is refused", async () => { wallet.agrees = false; await connect(); await screen.findByText("You closed the wallet before connecting."); });

  it("does not open for a step the contract would refuse", async () => {
    const user = await connect(), { button } = chain; await button("0x7099…79C8 Manufacturer"); act(() => wallet.move(LOCAL));
    await user.click(await button(`Ship Pump ${uid}`)); await screen.findByText("Continue in wallet");
    await (await chain.contract.connect(await chain.provider.getSigner(WHO.maker)).shipToThirdParty(uid)).wait(); // the same step, signed elsewhere
    await user.click(await button("Continue in wallet")); await screen.findByText("This product has already moved on");
    expect(wallet.asked).toEqual(["eth_requestAccounts"]);
  });

  it("is followed when it changes account or disconnects", async () => {
    await connect(); await chain.button("0x7099…79C8 Manufacturer");
    act(() => wallet.change(WHO.third)); await chain.button("0x3C44…93BC Third party");
    act(() => wallet.change(WHO.stranger)); await chain.button("0x8626…1199 No role yet"); await screen.findByText(/This account has no role yet/);
    act(() => wallet.change(null)); await chain.button("Connect wallet");
  });

  it("reconnects after a reload without asking, but not after the person left", async () => {
    const user = await connect(); await chain.button("0x7099…79C8 Manufacturer");
    expect(JSON.parse(localStorage.getItem("securechain.account"))).toEqual({ kind: "wallet", id: "test.wallet" });
    await user.click(await chain.button("0x7099…79C8 Manufacturer")); await user.click(await screen.findByRole("menuitem", { name: "Browse without an account" })); await chain.button("Connect wallet");
    act(() => wallet.announce()); await new Promise((r) => setTimeout(r, 200)); await chain.button("Connect wallet");
    expect(wallet.asked).toEqual(["eth_requestAccounts"]);
  });

  it("comes back by itself on the next visit", async () => {
    localStorage.setItem("securechain.account", JSON.stringify({ kind: "wallet", id: "test.wallet" })); wallet.connected = true;
    chain.open({ path: "/tasks" }); act(() => wallet.announce()); await chain.button("0x7099…79C8 Manufacturer"); expect(wallet.asked).toEqual([]);
  });
});

describe("confirming a transaction", () => {
  const ship = async () => (await (await chain.contract.connect(await chain.provider.getSigner(WHO.maker)).shipToThirdParty(uid)).wait());
  const replaced = (cancelled, hash) => ({ hash: `0x${"0".repeat(64)}`, wait: async () => { throw Object.assign(new Error("replaced"), { code: "TRANSACTION_REPLACED", cancelled, replacement: { hash } }); } });

  it("reports the block and the product", async () => { const { hash, blockNumber } = await ship(); expect(await chain.api.confirm({ hash })).toEqual({ block: blockNumber, uid }); });
  it("never judges by a block number it remembered, which would leave a quiet chain waiting forever", async () => {
    const before = await chain.api.blockNumber(); await rpc(chain.url, "evm_mine");
    expect(await chain.api.blockNumber()).toBe(before + 1);
  });
  it("counts one that the wallet sped up", async () => { const { hash } = await ship(); expect((await chain.api.confirm(replaced(false, hash))).uid).toBe(uid); });
  it("does not count one that the wallet cancelled", async () => { await expect(chain.api.confirm(replaced(true, (await ship()).hash))).rejects.toMatchObject({ code: "TRANSACTION_REPLACED" }); });
});

it("can tell a quiet block from one that changed something", async () => {
  const [admin, maker] = await Promise.all([chain.provider.getSigner(WHO.admin), chain.provider.getSigner(WHO.maker)]);
  const quiet = await (await admin.sendTransaction({ to: WHO.stranger, value: 1n })).wait(), step = await (await chain.contract.connect(maker).shipToThirdParty(uid)).wait();
  expect(await chain.api.changed(quiet.blockNumber, quiet.blockNumber)).toBe(false);
  expect(await chain.api.changed(step.blockNumber, step.blockNumber)).toBe(true);
});

it("reads a step that a smart account sent through another contract", async () => {
  // MetaMask can turn an account into a smart account, whose code then makes the call. This tiny one calls the address at the start of the data.
  const code = "0x60143603806014" + "5f37" + "5f5f825f5f5f35" + "60601c5af1" + "601b575f5ffd5b00", helper = `0x${"77".repeat(20)}`;
  await rpc(chain.url, "hardhat_setCode", [helper, code]); await rpc(chain.url, "hardhat_setCode", [WHO.maker, `0xef0100${helper.slice(2)}`]);
  try {
    const maker = await chain.provider.getSigner(WHO.maker), ship = chain.contract.interface.encodeFunctionData("shipToThirdParty", [uid]);
    const sent = await (await maker.sendTransaction({ to: WHO.maker, data: (await chain.contract.getAddress()) + ship.slice(2) })).wait();
    expect(await stateOf(uid)).toBe(2); expect(await chain.api.confirm({ hash: sent.hash })).toEqual({ block: sent.blockNumber, uid });
    expect(await chain.api.receipt(sent.hash)).toMatchObject({ ok: true, from: WHO.maker, through: WHO.maker, call: null });
    expect((await chain.api.transactions(sent.blockNumber, sent.blockNumber))[`${uid}:2`].hash).toBe(sent.hash);
  } finally { await rpc(chain.url, "hardhat_setCode", [WHO.maker, "0x"]); }
});

it("finds every transaction and its receipt", async () => {
  const found = await chain.api.transactions(0, await chain.provider.getBlockNumber()), products = Array.from(await chain.contract.getProducts(1, 100));
  expect(Object.keys(found)).toHaveLength(products.reduce((n, p) => n + p.steps.length, 0));
  const receipt = await chain.api.receipt(found["1:0"].hash);
  expect(receipt).toMatchObject({ ok: true, from: WHO.maker, through: null, call: "manufactureProduct(…)", block: found["1:0"].block, value: 0n }); expect(receipt.gasUsed).toBeGreaterThan(100_000n);
});

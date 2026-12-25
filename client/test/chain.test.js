import { FetchRequest, Interface, ZeroAddress, getAddress } from "ethers";
import { describe, expect, it, vi } from "vitest";
import abi from "../src/chain/abi.json";
import { explain } from "../src/chain/errors";
import { ROLE_IDS, readTransactions, toMicro, toProduct } from "../src/chain/products";

const iface = new Interface(abi);
const [maker, third, hub, buyer] = ["11", "22", "33", "44"].map((n) => getAddress(`0x${n.repeat(20)}`));

// Goes through the real encoding, so the test sees exactly what the app gets from a blockchain node.
function fromChain(state, steps) {
  const at = (i, address) => (state >= i ? address : ZeroAddress);
  const product = [maker, state, at(1, third), at(6, hub), at(4, buyer), 4501n, 9007199254740993n, "Coonoor Leaf Works", "Estate factory", "Orthodox tea", "Food"];
  const encoded = iface.encodeFunctionResult("getProducts", [[[7n, maker, product, steps]]]);
  return toProduct(iface.decodeFunctionResult("getProducts", encoded)[0][0]);
}

describe("reading a product", () => {
  it("handles a product that has only just been registered", () => {
    const p = fromChain(0, [[maker, 1_766_000_000, 76_798_700, 11_353_000]]);
    expect(p).toMatchObject({ uid: 7, state: 0, name: "Orthodox tea", category: "Food", code: 4501n, thirdParty: null, deliveryHub: null, customer: null });
    expect(p.manufacturer).toEqual({ address: maker, name: "Coonoor Leaf Works", details: "Estate factory", longitude: 76.7987, latitude: 11.353 });
    expect(p.history).toEqual([{ step: 0, from: maker, ts: 1_766_000_000_000 }]);
  });

  it("puts each place with the party that recorded it", () => {
    const step = (who, i, lon = 0, lat = 0) => [who, 1_766_000_000 + i, lon, lat];
    const p = fromChain(6, [step(maker, 0, 1_000_000, 2_000_000), step(third, 1), step(maker, 2), step(third, 3, -77_594_600, 12_971_600), step(buyer, 4), step(third, 5), step(hub, 6, 72_877_700, -19_076_000)]);
    expect(p.thirdParty).toEqual({ address: third, longitude: -77.5946, latitude: 12.9716 });
    expect(p.deliveryHub).toEqual({ address: hub, longitude: 72.8777, latitude: -19.076 });
    expect(p.history).toHaveLength(7);
  });

  it("handles a product that is bought but has not arrived, so its buyer has no place yet", () => {
    const p = fromChain(2, [maker, third, maker].map((who, i) => [who, 1_766_000_000 + i, 5_000_000, 6_000_000]));
    expect(p.thirdParty).toEqual({ address: third }); expect(p.history.map((h) => h.from)).toEqual([maker, third, maker]);
  });

  it("keeps large prices exact", () => { expect(fromChain(0, [[maker, 1, 0, 0]]).price).toBe(9007199254740993n); });

  it("writes places as whole millionths of a degree", () => {
    expect(toMicro("73.863")).toBe(73_863_000n);
    expect(toMicro("-0.000001")).toBe(-1n);
    expect(toMicro("179.9999999")).toBe(180_000_000n);
  });
});

describe("finding transactions", () => {
  const contract = (queryFilter) => ({ filters: { StepRecorded: () => "filter" }, queryFilter });

  it("splits a range of blocks the node refuses, and misses nothing", async () => {
    const query = vi.fn(async (_, from, to) => {
      if (to - from > 1000) throw Object.assign(new Error("range too large"), { code: "UNKNOWN_ERROR" });
      return [{ args: { uid: BigInt(from), state: 0n }, transactionHash: `0x${from}`, blockNumber: from }];
    });
    const found = await readTransactions(contract(query), 0, 4000);
    const ranges = query.mock.calls.map(([, from, to]) => [from, to]).filter(([from, to]) => to - from <= 1000).sort((a, b) => a[0] - b[0]);
    expect(ranges[0][0]).toBe(0); expect(ranges.at(-1)[1]).toBe(4000);
    ranges.slice(1).forEach(([from], i) => expect(from).toBe(ranges[i][1] + 1));
    expect(Object.keys(found)).toHaveLength(ranges.length);
  });

  it("does not keep asking a node that is down", async () => {
    const query = vi.fn(async () => { throw Object.assign(new Error("down"), { code: "ECONNREFUSED" }); });
    await expect(readTransactions(contract(query), 0, 1e6)).rejects.toThrow("down");
    expect(query).toHaveBeenCalledTimes(1);
  });
});

describe("explaining a failure", () => {
  const refused = (name, args) => ({ code: "CALL_EXCEPTION", data: iface.encodeErrorResult(name, args) });

  it.each([
    ["someone else moved the product first", refused("WrongStep", [7, 2, 0]), "This product has already moved on", "On the way to third party"],
    ["the step belongs to another account", refused("NotYourProduct", [7, third]), "This step belongs to another account", "0x2222…2222"],
    ["the product does not exist", refused("ProductNotFound", [99]), "Product not found", "99"],
    ["the place is impossible", refused("InvalidLocation", [181_000_000, 0]), "That place is not on the map", "-180 to 180"],
    ["a text is missing", refused("TextRequired", []), "Some details are missing", "required"],
    ["the account lacks a role", refused("AccessControlUnauthorizedAccount", [maker, ROLE_IDS.customer]), "Your account does not have this role", "customer role"],
    ["only the administrator may do it", refused("AccessControlUnauthorizedAccount", [maker, ROLE_IDS.admin]), "Only the administrator can do this", "administrator"],
    ["the node cannot be reached", { code: "ECONNREFUSED" }, "Cannot reach the blockchain", "connection"],
    ["the account has no ETH", { code: "INSUFFICIENT_FUNDS" }, "Not enough ETH for the network fee", "Add some ETH"],
    ["the network is slow", { code: "SLOW" }, "Still not confirmed", "Check the wallet"],
    ["the wallet cancelled it", { code: "TRANSACTION_REPLACED" }, "The transaction was cancelled", "nothing was recorded"],
    ["the reason is unknown", { code: "CALL_EXCEPTION" }, "The contract refused this step", "Refresh"],
    ["anything else happens", new Error("odd"), "Something went wrong", "odd"],
  ])("when %s", (_, error, title, part) => {
    const said = explain(error);
    expect(said.title).toBe(title); expect(said.text).toContain(part); expect(said.rejected).toBeUndefined();
  });

  it.each([[{ code: "ACTION_REJECTED" }], [{ code: 4001 }], [{ code: "UNKNOWN_ERROR", info: { error: { code: 4001 } } }]])("treats %o as the person's own choice", (error) => {
    expect(explain(error)).toMatchObject({ rejected: true, title: "You rejected the request" });
  });

  it("finds the reason inside a wallet's wrapped error", () => {
    const { data } = refused("WrongStep", [7, 8, 7]);
    expect(explain({ code: "UNKNOWN_ERROR", info: { error: { code: -32603, data: { data } } } }).title).toBe("This product has already moved on");
  });
});

it("recognises a lost connection in any browser", async () => {
  // Chrome says "Failed to fetch", Firefox "NetworkError when attempting to fetch resource", Safari "Load failed".
  vi.spyOn(FetchRequest, "createGetUrlFunc").mockReturnValue(async () => { throw new TypeError("Load failed"); });
  const { api } = await import("../src/chain/api"), error = await api.load().catch((e) => e);
  expect(explain(error).title).toBe("Cannot reach the blockchain");
});

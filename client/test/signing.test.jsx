import { screen, waitFor, within } from "@testing-library/react";
import { Interface } from "ethers";
import { describe, expect, it } from "vitest";
import abi from "../src/chain/abi.json";
import { WHO, fakeChain, hashOf, product } from "./fake-chain";
import { button, fill, heading, open } from "./open";

const iface = new Interface(abi);
const refusedBy = (name, args) => ({ code: "CALL_EXCEPTION", data: iface.encodeErrorResult(name, args) });
const PUMP = { "Product name": "Pump TP-1", "Product code": "9001", Price: "4200", Category: "Industrial" };

describe("registering a product", () => {
  it("does not send an incomplete form", async () => {
    const chain = fakeChain([product(1, 0)]), user = open(chain, { as: WHO.maker, path: "/?register=1" });
    await user.click(await button("Review and sign"));
    expect(screen.getAllByText("Required")).toHaveLength(4); // the maker's own details were filled in from the last product
    expect(chain.sent).toEqual([]);
  });

  it("keeps what was typed when the wallet says no", async () => {
    const chain = fakeChain([product(1, 0)]), user = open(chain, { as: WHO.maker, path: "/?register=1" });
    chain.refuseSend = { code: "ACTION_REJECTED" };
    await fill(PUMP); await user.click(await button("Review and sign")); await user.click(await button("Sign"));
    await screen.findByText("You rejected the request");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Register Pump TP-1" })).toBeNull());
    expect(screen.getByLabelText("Product name").value).toBe("Pump TP-1"); expect(screen.getByLabelText("Price").value).toBe("4200");
  });

  it("sends exactly what was typed, reports the result and empties the form", async () => {
    const chain = fakeChain([product(1, 0)]), user = open(chain, { as: WHO.maker, path: "/?register=1" });
    chain.registered = 2; chain.onConfirm = () => { chain.products = [...chain.products, product(2, 0, { name: "Pump TP-1", age: 0 })]; };
    await fill(PUMP); await user.click(await button("Review and sign"));
    const review = (await heading("Register Pump TP-1")).closest("form");
    await within(review).findByText("61,889"); for (const text of ["9001", "4,200", "Industrial", "Chakan, Pune", "18.7606° N, 73.863° E"]) within(review).getByText(text);
    await user.click(within(review).getByRole("button", { name: "Sign" }));
    await screen.findByText("Pump TP-1 is on the chain"); await screen.findByText("Product ID 2, confirmed in block 41.");
    expect(chain.sent).toEqual([{ from: WHO.maker, method: "manufactureProduct", args: ["Anvaya Components", "Chakan, Pune", 73_863_000n, 18_760_600n, "Pump TP-1", 9001n, 4200n, "Industrial"] }]);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Register a product" })).toBeNull());
    await user.click(await button("Register product")); expect((await screen.findByLabelText("Product name")).value).toBe("");
  });

  it("brings back what was typed when the chain refuses it after all", async () => {
    const chain = fakeChain([product(1, 0)]), user = open(chain, { as: WHO.maker, path: "/?register=1" });
    chain.refuseConfirm = { code: "CALL_EXCEPTION" };
    await fill(PUMP); await user.click(await button("Review and sign")); await user.click(await button("Sign"));
    await screen.findByText("The contract refused this step"); await waitFor(() => expect(screen.queryByRole("heading", { name: "Register a product" })).toBeNull());
    await user.click(await button("Register product")); expect((await screen.findByLabelText("Product name")).value).toBe("Pump TP-1");
  });

  it("can start the next product while the first is still being confirmed", async () => {
    const chain = fakeChain([product(1, 0)]), user = open(chain, { as: WHO.maker, path: "/?register=1" }), finish = [];
    let sent = 0; chain.api.send = async () => ({ hash: hashOf(50 + ++sent, 0) }); chain.api.confirm = () => new Promise((done) => { finish.push(done); });
    await fill(PUMP); await user.click(await button("Review and sign")); await user.click(await button("Sign")); await screen.findByText("Waiting for confirmation");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Register a product" })).toBeNull());
    await user.click(await button("Register product")); await fill({ ...PUMP, "Product name": "Pump TP-2" });
    finish[0]({ block: 41, uid: 2 }); await screen.findByText("Pump TP-1 is on the chain");
    expect(screen.getByLabelText("Product name").value).toBe("Pump TP-2"); // the first confirmation must not wipe the second form
    await user.click(await button("Review and sign")); await user.click(await button("Sign"));
    await waitFor(() => expect(finish).toHaveLength(2)); finish[1]({ block: 42, uid: 3 }); await screen.findByText("Pump TP-2 is on the chain");
  });
});

describe("signing a step", () => {
  it("asks where a delivery arrived and refuses an impossible place", async () => {
    const chain = fakeChain([product(1, 2)]), user = open(chain, { as: WHO.third, path: "/tasks" });
    await user.click(await button("Receive Product 1"));
    await user.click(await button("Sign")); expect(await screen.findAllByText("Required")).toHaveLength(2);
    await fill({ Longitude: "200", Latitude: "12.9716" }); await screen.findByText("Must be between -180 and 180"); expect(chain.sent).toEqual([]);
    await fill({ Longitude: "77.5946" }); await user.click(await button("Sign"));
    await screen.findByText("Received by third party", { selector: ".toast *" });
    expect(chain.sent).toEqual([{ from: WHO.third, method: "receiveByThirdParty", args: [1, 77_594_600n, 12_971_600n] }]);
  });

  it("remembers where this account last received a delivery", async () => {
    const user = open(fakeChain([product(1, 2), product(2, 3)]), { as: WHO.third, path: "/tasks" });
    await user.click(await button("Receive Product 1"));
    expect((await screen.findByLabelText("Longitude")).value).toBe("73.863"); await screen.findByText("Filled in from your last delivery.");
  });

  it("says why a step will be refused before it is signed", async () => {
    const chain = fakeChain([product(1, 1)]), user = open(chain, { as: WHO.maker, path: "/tasks" });
    chain.refuseEstimate = refusedBy("WrongStep", [1, 2, 1]);
    await user.click(await button("Ship Product 1")); await screen.findByText("This product has already moved on");
  });

  it("explains a refusal in the review, so it can be corrected or cancelled", async () => {
    const chain = fakeChain([product(1, 1)]), user = open(chain, { as: WHO.maker, path: "/tasks" });
    chain.refuseSend = refusedBy("NotYourProduct", [1, WHO.third]);
    await user.click(await button("Ship Product 1")); await user.click(await button("Sign"));
    await screen.findByText("Only 0x3C44…93BC can sign it."); await user.click(await button("Cancel"));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Ship Product 1" })).toBeNull());
  });

  it("shows when a sent transaction fails, and offers the step again", async () => {
    const chain = fakeChain([product(1, 1)]), user = open(chain, { as: WHO.maker, path: "/tasks" });
    chain.refuseConfirm = { code: "CALL_EXCEPTION" };
    await user.click(await button("Ship Product 1")); await user.click(await button("Sign"));
    await screen.findByText("The contract refused this step"); await button("Ship Product 1");
  });

  it("does not offer a step again while it is being confirmed", async () => {
    const chain = fakeChain([product(1, 1)]), user = open(chain, { as: WHO.maker, path: "/tasks" });
    let finish; chain.api.confirm = () => new Promise((done) => { finish = done; });
    await user.click(await button("Ship Product 1")); await user.click(await button("Sign"));
    await screen.findByText("Waiting for confirmation"); await screen.findByText("Confirming"); expect(screen.queryByRole("button", { name: "Ship Product 1" })).toBeNull();
    finish({ block: 41, uid: 1 }); await screen.findByText("Shipped by manufacturer", { selector: ".toast *" });
  });

  it("picks up a transaction that was still waiting when the page was reloaded", async () => {
    sessionStorage.setItem("securechain.pending", JSON.stringify({ "product-1": hashOf(1, 2) }));
    open(fakeChain([product(1, 1)]), { as: WHO.maker });
    await screen.findByText("Your request is confirmed"); expect(sessionStorage.getItem("securechain.pending")).toBe("{}");
  });
});

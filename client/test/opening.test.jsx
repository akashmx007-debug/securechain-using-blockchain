import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WHO, fakeChain, product } from "./fake-chain";
import { button, heading, open } from "./open";

describe("opening the app", () => {
  it("starts a first visit to a local chain as the demo manufacturer", async () => {
    open(fakeChain([product(1, 1), product(2, 0), product(3, 8, { age: 9 }), product(4, 3, { age: 5 })]));
    await heading("3 of 4 products are on the move. One has waited over three days.", 1);
    await button("Viewing as Manufacturer");
    await heading("1 product needs you");
    expect(screen.getAllByRole("button", { name: "Ship Product 1" })).toHaveLength(1);
  });

  it("lets a visitor to a public chain look around without an account", async () => {
    open(fakeChain([product(1, 1)], { demo: [] }));
    await heading("You are looking as a visitor"); await button("Connect wallet");
    expect(screen.queryByRole("button", { name: /^Ship/ })).toBeNull();
  });

  it("invites the manufacturer to register the first product", async () => {
    const user = open(fakeChain([]));
    await heading("No products yet"); await user.click(await button("Register a product"));
    await heading("Register a product", 2);
  });

  it.each([
    ["/explorer", "Trace a product"], ["/roleAdmin", "Roles"], ["/manufacturer/manufacture", "Register a product"], ["/manufacturer/ship", "Tasks"], ["/manufacturer/allManufacture", "Products"],
    ["/ThirdParty/allProducts", "Tasks"], ["/ThirdParty/receive", "Tasks"], ["/ThirdParty/ship", "Tasks"], ["/DeliveryHub/receive", "Tasks"], ["/DeliveryHub/ship", "Tasks"],
    ["/Customer/buy", "Tasks"], ["/Customer/receive", "Tasks"], ["/Customer/allReceived", "Products"], ["/no/such/page", "This page does not exist"],
  ])("still answers the old address %s", async (path, title) => { open(fakeChain([product(1, 1)]), { path, as: WHO.maker }); await heading(title); });
});

describe("while the app is open", () => {
  const later = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("reads everything again only when something in the contract changed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const chain = fakeChain([product(1, 1)]); open(chain, { as: WHO.maker }); await screen.findByText("Local chain, block 40");
      chain.quiet = true; const loads = chain.loads;
      chain.block = 43; await later(4500); await screen.findByText("Local chain, block 43"); expect(chain.loads).toBe(loads);
      chain.quiet = false; chain.products = [product(1, 2)]; chain.block = 44; await later(4500);
      await screen.findByText("Local chain, block 44"); await heading("Nothing is waiting for you"); expect(chain.loads).toBe(loads + 1);
    } finally { vi.useRealTimers(); }
  });
});

describe("when the blockchain is not available", () => {
  const down = Object.assign(new Error("down"), { code: "ECONNREFUSED" });

  it("says so, and continues once it is back", async () => {
    const chain = fakeChain([product(1, 1)]); chain.down = down;
    const user = open(chain); await heading("Cannot reach the blockchain", 1);
    chain.down = null; await user.click(await button("Try again")); await heading(/1 of 1 product is on the move/, 1);
  });

  it("says when the contract is missing", async () => {
    const chain = fakeChain(); chain.down = Object.assign(new Error(), { code: "NOT_DEPLOYED" });
    open(chain); await heading("The contract is not on Local chain yet", 1);
  });

  it("does not blame the connection for a different fault", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {}), chain = fakeChain(); chain.down = new RangeError("bad data");
    open(chain); await heading("The contract gave an unexpected answer", 1);
    expect(log).toHaveBeenCalled(); log.mockRestore();
  });

  it("keeps the last known state on screen when the connection drops", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const chain = fakeChain([product(1, 1)]); open(chain); await heading(/1 of 1 product/, 1);
      chain.down = down; await vi.advanceTimersByTimeAsync(4500);
      await screen.findByText(/The blockchain is not answering. This is the last known state/); await heading(/1 of 1 product/, 1);
    } finally { vi.useRealTimers(); }
  });
});

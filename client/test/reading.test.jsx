import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WHO, fakeChain, hashOf, product } from "./fake-chain";
import { button, heading, open } from "./open";

describe("roles", () => {
  const granting = async (user, address) => { fireEvent.change(await screen.findByLabelText("Account address"), { target: { value: address } }); await user.click(await button("Grant role")); };

  it("shows everyone who has a role, but lets only the administrator change it", async () => {
    open(fakeChain([product(1, 1)]), { as: WHO.maker, path: "/roles" });
    await screen.findByText(/Only the administrator can grant or remove roles/);
    expect(screen.queryByRole("button", { name: "Grant role" })).toBeNull(); expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
    expect(screen.getAllByRole("row")).toHaveLength(5);
  });

  it("checks the address before asking for a signature", async () => {
    const chain = fakeChain(), user = open(chain, { as: WHO.admin, path: "/roles" });
    await granting(user, "0x123"); await screen.findByText(/40 characters/);
    await granting(user, WHO.maker); await screen.findByText("This account is already a manufacturer."); expect(chain.sent).toEqual([]);
  });

  it("grants and removes a role", async () => {
    const chain = fakeChain(), user = open(chain, { as: WHO.admin, path: "/roles" });
    await granting(user, WHO.stranger); await user.click(await button("Sign")); await screen.findByText("Manufacturer role granted"); expect(screen.getByLabelText("Account address").value).toBe("");
    await user.click(await button(`Remove the customer role from ${WHO.buyer}`)); await user.click(await button("Sign")); await screen.findByText("Customer role removed");
    expect(chain.sent.map((s) => [s.method, s.args[1]])).toEqual([["grantRole", WHO.stranger], ["revokeRole", WHO.buyer]]);
  });

  it("suggests the demo accounts that have no role yet", async () => {
    open(fakeChain(), { as: WHO.admin, path: "/roles" }); await screen.findByText(/This local chain has 1 unused demo account\./);
    expect([...document.querySelectorAll("#unused-accounts option")].map((o) => o.value)).toEqual([WHO.stranger]);
  });

  it("offers every demo account that has a role, not only the first of each", async () => {
    const chain = fakeChain([product(1, 0)]); chain.members.manufacturer = [WHO.maker, WHO.stranger];
    const user = open(chain, { as: WHO.maker }); await user.click(await button("Viewing as Manufacturer"));
    const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items).toEqual(expect.arrayContaining(["Manufacturer 0x7099…79C8, Anvaya Components", "Manufacturer 0x8626…1199", "Administrator 0xf39F…2266"]));
    await user.click(screen.getByRole("menuitem", { name: "Manufacturer 0x8626…1199" })); await heading("Nothing is waiting for you");
  });

  it("tells an account without a role who can give it one", async () => {
    open(fakeChain([product(1, 1)]), { as: WHO.stranger });
    const note = await screen.findByText(/This account has no role yet/); expect(note.textContent).toContain("0xf39F…2266"); expect(screen.queryByRole("button", { name: /^(Ship|Buy|Receive)/ })).toBeNull();
  });
});

describe("tracing a product", () => {
  it("works without an account, and shows the receipt", async () => {
    const user = open(fakeChain([product(7, 6, { name: "Orthodox tea" })]), { as: null, path: "/trace/7" });
    await heading("Orthodox tea"); expect(document.title).toBe("Orthodox tea · Securechain");
    const steps = document.querySelectorAll(".steps li"); expect(steps).toHaveLength(9); expect(document.querySelectorAll(".steps li.done")).toHaveLength(7);
    await user.click(within(steps[0]).getByText("Receipt")); await within(steps[0]).findByText("260,799"); await within(steps[0]).findByText("Confirmed");
    expect([...steps].map((s) => s.textContent.includes("at 18.7606° N, 73.863° E"))).toEqual([true, false, false, true, false, false, true, false, false]);
    expect(screen.queryByRole("button", { name: /^(Ship|Buy|Receive)/ })).toBeNull();
  });

  it("shows the real step when a smart wallet sent it through a contract of its own", async () => {
    const chain = fakeChain([product(7, 6, { name: "Orthodox tea" })]), user = open(chain, { as: null, path: "/trace/7" }); chain.receipt = { call: null, through: WHO.stranger };
    await heading("Orthodox tea"); const steps = document.querySelectorAll(".steps li"), row = (li, name) => within(li).getByText(name).nextSibling.textContent;
    for (const [i, call] of [[1, "purchaseByThirdParty(7)"], [3, "receiveByThirdParty(7, …)"]]) {
      await user.click(within(steps[i]).getByText("Receipt")); await within(steps[i]).findByText(call);
      expect(row(steps[i], "Sent through")).toBe("0x8626…1199 (smart wallet)"); expect(row(steps[i], "To")).toBe("0x5FbD…0aa3 (contract)");
    }
  });

  it("finds a product by transaction hash, and says when nothing matches", async () => {
    const user = open(fakeChain([product(1, 0), product(7, 6, { name: "Orthodox tea" })]), { as: null, path: "/trace" });
    const box = await screen.findByLabelText("Product ID, name or transaction");
    await user.type(box, "nonsense{Enter}"); await screen.findByText(/No product matches “nonsense”/);
    await user.clear(box); await user.type(box, `${hashOf(7, 3)}{Enter}`); await heading("Orthodox tea");
  });

  it("says when the ID in the address does not exist", async () => { open(fakeChain([product(1, 0)]), { as: null, path: "/trace/99" }); await heading("There is no product with ID 99"); });
});

describe("finding products", () => {
  it("filters by text, stage and own work, and can be cleared", async () => {
    const user = open(fakeChain([product(1, 0, { name: "Pump" }), product(2, 8, { name: "Tea" }), product(3, 3, { name: "Teapot" })]), { as: WHO.buyer, path: "/products" });
    const names = () => [...document.querySelectorAll(".pname button")].map((b) => b.textContent).sort();
    await screen.findByText("Pump"); expect(names()).toEqual(["Pump", "Tea", "Teapot"]);
    await user.type(screen.getByLabelText("Filter by name, maker or ID"), "tea"); expect(names()).toEqual(["Tea", "Teapot"]);
    await user.click(screen.getByLabelText("Only products I have handled")); expect(names()).toEqual(["Tea"]);
    await user.type(screen.getByLabelText("Filter by name, maker or ID"), "zzz"); await heading("No products match");
    await user.click(await button("Clear filters")); expect(names()).toEqual(["Pump", "Tea", "Teapot"]);
  });
});

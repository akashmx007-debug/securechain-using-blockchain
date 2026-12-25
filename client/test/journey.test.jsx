// The whole app on a real local chain: one product, nine steps, five accounts, using only what is on the screen.
import { screen, waitFor, within } from "@testing-library/react";
import { afterAll, beforeAll, expect, it } from "vitest";
import { WHO } from "./fake-chain";
import { startChain } from "./local-chain";

let chain;
beforeAll(async () => { chain = await startChain(8546); }, 60_000);
afterAll(() => chain?.stop());

it("takes a product from its maker to its customer", async () => {
  const { open, button, fill, heading } = chain, user = open();
  await heading("No products yet"); await button("Viewing as Manufacturer");

  const sign = async (result) => { await user.click(await button("Sign")); await screen.findByText(result, { selector: ".toast *" }); await user.click(await button("Dismiss")); };
  const become = async (role) => { await user.click(await button(/^Viewing as/)); await user.click(await screen.findByRole("menuitem", { name: new RegExp(`^${role}`) })); await button(`Viewing as ${role}`); };

  await user.click(await button("Register a product"));
  await fill({ "Product name": "Test pump TP-1", "Product code": "9001", Price: "4200", Category: "Industrial", "Manufacturer name": "Anvaya Components", "Manufacturer details": "Chakan, Pune", Longitude: "73.863", Latitude: "18.7606" });
  await user.click(await button("Review and sign")); await sign("Test pump TP-1 is on the chain");

  await user.click(screen.getByRole("link", { name: /^Tasks/ })); await heading("Tasks", 1);
  const steps = [
    ["Third party", "Buy", "Bought by third party"], ["Manufacturer", "Ship", "Shipped by manufacturer"], ["Third party", "Receive", "Received by third party", { Longitude: "77.5946", Latitude: "12.9716" }],
    ["Customer", "Buy", "Bought by customer"], ["Third party", "Ship", "Shipped by third party"], ["Delivery hub", "Receive", "Received at delivery hub", { Longitude: "72.8777", Latitude: "19.076" }],
    ["Delivery hub", "Ship", "Shipped by delivery hub"], ["Customer", "Receive", "Received by customer"],
  ];
  for (const [role, verb, result, place] of steps) {
    await become(role); await user.click(await button(`${verb} Test pump TP-1`));
    if (place) await fill(place);
    await sign(result);
  }

  // What the contract itself says.
  const { owner, product, steps: signed } = await chain.contract.getProduct(1);
  expect(Number(product.state)).toBe(8); expect(owner).toBe(WHO.buyer);
  expect(Array.from(signed, (s) => s.actor)).toEqual([WHO.maker, WHO.third, WHO.maker, WHO.third, WHO.buyer, WHO.third, WHO.hub, WHO.hub, WHO.buyer]);
  expect([signed[0], signed[3], signed[6]].map((s) => [Number(s.longitude), Number(s.latitude)])).toEqual([[73_863_000, 18_760_600], [77_594_600, 12_971_600], [72_877_700, 19_076_000]]);

  // What anyone can read on the trace page, down to the receipt of each transaction.
  await user.click(screen.getByRole("link", { name: "Trace" })); await user.click(await screen.findByRole("link", { name: "Test pump TP-1" }));
  await heading("Test pump TP-1", 2);
  await waitFor(() => expect(document.querySelectorAll(".steps li.done")).toHaveLength(9));
  const last = document.querySelectorAll(".steps li")[8]; await user.click(within(last).getByText("Receipt"));
  await within(last).findByText("receiveByCustomer(1)"); await within(last).findByText("Confirmed");
  const [event] = await chain.contract.queryFilter(chain.contract.filters.StepRecorded(1, 8)), receipt = await chain.provider.getTransactionReceipt(event.transactionHash);
  within(last).getByText(receipt.gasUsed.toLocaleString("en-US")); within(last).getByTitle(event.transactionHash);
}, 90_000);

// Opens the app at an address, as a given account, and offers short ways to find things in it.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../src/App";
import { ChainProvider } from "../src/context/ChainProvider";

export const heading = (name, level) => screen.findByRole("heading", { name, level });
export const button = (name) => screen.findByRole("button", { name });
export async function fill(values) { for (const [label, value] of Object.entries(values)) fireEvent.change(await screen.findByLabelText(label), { target: { value } }); }

// `as`: an address opens as that demo account, null opens without an account, and leaving it out is a first visit.
export function open(chain, { path = "/", as } = {}) {
  if (as !== undefined) localStorage.setItem("securechain.account", JSON.stringify(as ? { kind: "demo", address: as } : { kind: "none" }));
  render(<ChainProvider api={chain.api}><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></ChainProvider>);
  return userEvent.setup();
}

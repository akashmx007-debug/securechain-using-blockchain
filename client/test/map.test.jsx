import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { STAGES } from "../src/chain/lifecycle";
import { product } from "./fake-chain";

const delivered = { ...product(1, 8), stage: STAGES[8] };
Object.assign(delivered.thirdParty, { longitude: 77.5946, latitude: 12.9716 }); Object.assign(delivered.deliveryHub, { longitude: 72.8777, latitude: 19.076 });

async function show(key, shown = delivered) {
  vi.doMock("../src/config", async (original) => ({ ...(await original()), MAPS_KEY: key }));
  const { RouteMap } = await import("../src/components/RouteMap"); render(<RouteMap product={shown} />);
}
const drawn = () => screen.findByRole("img", { name: "Route: Manufacturer, then Third party, then Delivery hub" });

// Stands in for Google's script, and notes what the app asks of it.
function googleArrives() {
  const calls = { markers: [], path: null, fitted: false };
  window.google = { maps: {
    Map: class { fitBounds() { calls.fitted = true; } }, LatLngBounds: class { extend() {} },
    Marker: class { constructor(o) { calls.markers.push([o.title, o.position.lat, o.position.lng]); } }, Polyline: class { constructor(o) { calls.path = o.path.length; } },
  } };
  act(() => window.__securechainMap()); return calls;
}

beforeEach(() => vi.resetModules());
afterEach(() => { document.head.querySelectorAll("script").forEach((s) => s.remove()); delete window.google; });

it("draws the route itself when there is no key", async () => {
  await show(""); await drawn(); expect(document.head.querySelector("script[src*=google]")).toBeNull();
  screen.getByText("1,602 km so far: 757 km to the third party, 845 km to the delivery hub.");
});

it("shows every stop on your Google map when there is a key", async () => {
  await show("test key"); const script = await waitFor(() => { const s = document.head.querySelector("script[src*='maps.googleapis.com']"); expect(s).not.toBeNull(); return s; });
  expect(script.src).toContain("key=test%20key"); const calls = googleArrives();
  await waitFor(() => expect(calls).toEqual({ markers: [["Manufacturer", 18.7606, 73.863], ["Third party", 12.9716, 77.5946], ["Delivery hub", 19.076, 72.8777]], path: 3, fitted: true }));
});

it.each([["refuses the key", () => window.gm_authFailure()], ["cannot be reached", () => document.head.querySelector("script[src*=google]").onerror()]])("draws the route itself when Google %s", async (_, fail) => {
  await show("bad"); await waitFor(() => expect(document.head.querySelector("script[src*=google]")).not.toBeNull()); act(fail); await drawn();
});

it("says where a product is before its first delivery", async () => {
  await show("", { ...product(1, 2), stage: STAGES[2] }); await screen.findByText("On its first trip. The route appears once it arrives.");
});

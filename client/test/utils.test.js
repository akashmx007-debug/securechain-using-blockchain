import { describe, expect, it } from "vitest";
import { search } from "../src/components/search";
import { ago, km, num, place, plural, short, span, uidText } from "../src/utils/format";
import { placeLabels, project, stopsOf } from "../src/utils/route";
import { addressError, placeErrors, productErrors } from "../src/utils/validate";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

describe("writing values", () => {
  it.each([[0, "1 min"], [59 * MIN, "59 min"], [HOUR, "1 h"], [23 * HOUR, "23 h"], [DAY, "1 day"], [4.3 * DAY, "4.3 days"], [8 * DAY, "8 days"], [21.04 * DAY, "21 days"]])("%d ms is “%s”", (ms, text) => expect(span(ms)).toBe(text));
  it("says just now, not zero minutes ago", () => { expect(ago(20_000)).toBe("just now"); expect(ago(2 * HOUR)).toBe("2 h ago"); });
  it("shortens and pads", () => {
    expect(short("0x5FbDB2315678afecb367f032d93F642f64180aa3")).toBe("0x5FbD…0aa3"); expect(short(undefined)).toBe("");
    expect(uidText(7)).toBe("0007"); expect(num(34500n)).toBe("34,500"); expect(plural(1, "product")).toBe("1 product"); expect(plural(0, "product")).toBe("0 products");
  });
  it("writes a place the way maps do", () => { expect(place({ longitude: 73.863, latitude: 18.7606 })).toBe("18.7606° N, 73.863° E"); expect(place({ longitude: -0.1276, latitude: -33.8688 })).toBe("33.8688° S, 0.1276° W"); });
  it("measures distance over the ground", () => { expect(km({ longitude: 77.5946, latitude: 12.9716 }, { longitude: 72.8777, latitude: 19.076 })).toBe(845); });
});

describe("checking a form before anything is sent", () => {
  const good = { name: "Pump", code: "9001", price: "4200", category: "Industrial", makerName: "Anvaya", makerDetails: "Pune", longitude: "73.863", latitude: "18.7606" };
  it("accepts a complete form", () => expect(productErrors(good)).toBeNull());
  it.each([
    ["name", "   ", "Required"], ["name", "x".repeat(161), "under 160"], ["code", "12a", "whole number"], ["price", "-5", "whole number"], ["price", "4.50", "whole number"], ["price", "1".repeat(16), "15 digits"],
    ["longitude", "181", "between -180 and 180"], ["latitude", "-90.5", "between -90 and 90"], ["latitude", "18,76", "decimal number"], ["longitude", "1e2", "decimal number"], ["latitude", "", "Required"],
  ])("refuses %s “%s”", (field, value, message) => expect(productErrors({ ...good, [field]: value })[field]).toContain(message));
  it("accepts places at the very edge", () => expect(placeErrors({ longitude: "-180", latitude: "90" })).toBeNull());
});

describe("checking an address before granting a role", () => {
  const member = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", other = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
  it.each([["", "Required"], ["0x123", "40 characters"], [other.replace("CdDd", "cdDd"), "typo"], [member, "already a customer"], [member.toLowerCase(), "already a customer"], [other, ""], [`  ${other}  `, ""]])("“%s”", (value, message) => {
    const said = addressError(value, [member], "Customer"); if (message) expect(said).toContain(message); else expect(said).toBe("");
  });
});

describe("the route", () => {
  const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  it("lists only the stops that have a place", () => {
    const place = { longitude: 1, latitude: 2 };
    expect(stopsOf({ manufacturer: place, thirdParty: { address: "0x1" }, deliveryHub: null }).map((s) => s.label)).toEqual(["Manufacturer"]);
    expect(stopsOf({ manufacturer: place, thirdParty: place, deliveryHub: place })).toHaveLength(3);
  });
  const at = (longitude, latitude) => ({ longitude, latitude, label: "x" });
  const inView = ({ points }) => points.every(([x, y]) => x >= 90 && x <= 470 && y >= 40 && y <= 280);

  it("draws a route over the Pacific the short way", () => {
    const drawing = project([at(121.47, 31.23), at(-118.24, 34.05), at(-87.63, 41.88)], 560, 320), [shanghai, losAngeles, chicago] = drawing.points.map(([x]) => x);
    expect(shanghai).toBeLessThan(losAngeles); expect(losAngeles).toBeLessThan(chicago); expect(inView(drawing)).toBe(true);
    drawing.meridians.forEach(({ value }) => { expect(value).toBeGreaterThanOrEqual(-180); expect(value).toBeLessThan(180); });
  });
  it("still tells stops apart within one city", () => {
    const drawing = project([at(73.8567, 18.5204), at(73.8, 18.59), at(73.91, 18.48)], 560, 320), [[ax, ay], [bx, by], [cx, cy]] = drawing.points;
    expect(Math.hypot(ax - bx, ay - by)).toBeGreaterThan(60); expect(Math.hypot(ax - cx, ay - cy)).toBeGreaterThan(60); expect(inView(drawing)).toBe(true);
  });
  it("keeps the degree labels apart at every scale", () => {
    for (const spread of [0, 0.001, 0.05, 0.4, 3, 25, 80, 179]) {
      const { meridians, parallels, points } = project([at(10, 5), at(10 + spread, 5 + spread / 3)], 560, 320), gaps = (lines) => lines.slice(1).map((l, i) => Math.abs(l.at - lines[i].at));
      expect(points.flat().filter((v) => typeof v === "number").every(Number.isFinite)).toBe(true);
      expect(Math.min(...gaps(meridians), 999), `${spread} degrees apart`).toBeGreaterThanOrEqual(65.9); expect(Math.min(...gaps(parallels), 999)).toBeGreaterThanOrEqual(45.9); expect(meridians.length).toBeGreaterThan(0);
    }
  });
  it("puts a product that has not moved in the middle", () => expect(project([at(76.8, 11.35)], 560, 320).points[0].slice(0, 2)).toEqual([280, 160]));
  it("never lets two names cover each other, even when the stops are close", () => {
    for (let i = 0; i < 400; i++) {
      const near = (n, by) => n + ((i * 37) % by) - by / 2, points = [[200, 110, "Manufacturer"], [near(200, 60), near(110, 40), "Third party"], [near(240, 90), near(90, 50), "Delivery hub"]];
      const boxes = placeLabels(points, 400, 230).map((l) => l.box);
      expect([overlap(boxes[0], boxes[1]), overlap(boxes[0], boxes[2]), overlap(boxes[1], boxes[2])], JSON.stringify(points)).toEqual([false, false, false]);
    }
  });
});

describe("search", () => {
  const products = [{ uid: 1, name: "Pump 12", manufacturer: { name: "Anvaya" }, code: 12n }, { uid: 12, name: "Tea chest", manufacturer: { name: "Coonoor" }, code: 4501n }];
  const transactions = { "12:0": { hash: "0xabc123" }, "1:3": { hash: "0xdef456" } };
  const ids = (q) => search(products, transactions, q).map((p) => p.uid);
  it.each([["12", [12]], ["0012", [12]], ["4501", [12]], ["pump", [1]], ["COONOOR", [12]], ["0xabc", [12]], ["0xDEF456", [1]], ["0x999", []], ["  ", []], ["nothing", []]])("“%s”", (q, expected) => expect(ids(q)).toEqual(expected));
});

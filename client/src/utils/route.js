// The stops a product has made, and where to write their names on the map.

export function stopsOf(product) {
  return [["Manufacturer", product.manufacturer], ["Third party", product.thirdParty], ["Delivery hub", product.deliveryHub]]
    .filter(([, party]) => party?.longitude !== undefined).map(([label, { longitude, latitude }]) => ({ label, longitude, latitude }));
}

// Stops can be close together. Every name can go to the right of its stop, to the left, above or below, so
// try all combinations and keep the one that covers the least. A route has three stops at most.
const spots = ([x, y, text]) => {
  const w = text.length * 7.9;
  return [
    { x: x + 14, y: y + 5, anchor: "start", box: [x + 11, y - 9, x + 17 + w, y + 11] },
    { x: x - 14, y: y + 5, anchor: "end", box: [x - 17 - w, y - 9, x - 11, y + 11] },
    { x, y: y - 15, anchor: "middle", box: [x - w / 2 - 3, y - 29, x + w / 2 + 3, y - 10] },
    { x, y: y + 27, anchor: "middle", box: [x - w / 2 - 3, y + 13, x + w / 2 + 3, y + 32] },
  ];
};
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const inside = (b, x, y, by = 0) => x > b[0] - by && x < b[2] + by && y > b[1] - by && y < b[3] + by;

export function placeLabels(points, width, height) {
  const choices = points.map((point, n) => spots(point).map((spot, rank) => {
    const b = spot.box;
    let cost = rank * 0.1; // all else being equal, the right-hand side reads best
    if (b[0] < 4 || b[2] > width - 4 || b[1] < 2 || b[3] > height - 22) cost += 50;
    points.forEach(([x, y], m) => { if (m !== n && inside(b, x, y, 8)) cost += 40; });
    for (let i = 1; i < points.length; i++) for (let k = 0; k <= 40; k++) {
      const f = k / 40, [ax, ay] = points[i - 1], [bx, by] = points[i];
      if (inside(b, ax + (bx - ax) * f, ay + (by - ay) * f)) cost += 1; // the route runs through the name
    }
    return { ...spot, cost };
  }));
  let best = { cost: Infinity, labels: [] };
  const tryAll = (labels, cost) => {
    if (cost >= best.cost) return;
    if (labels.length === points.length) { best = { cost, labels }; return; }
    for (const spot of choices[labels.length]) tryAll([...labels, spot], cost + spot.cost + labels.filter((l) => overlap(l.box, spot.box)).length * 1000);
  };
  tryAll([], 0);
  return best.labels;
}

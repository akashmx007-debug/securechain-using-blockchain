// The stops a product has made, and where to write their names on the map.

export function stopsOf(product) {
  return [["Manufacturer", product.manufacturer], ["Third party", product.thirdParty], ["Delivery hub", product.deliveryHub]]
    .filter(([, party]) => party?.longitude !== undefined).map(([label, { longitude, latitude }]) => ({ label, longitude, latitude }));
}

// Turns the stops into positions on a drawing. It fits a delivery across town as well as one across an ocean, and
// a route over the Pacific is drawn over the Pacific, not around the rest of the world.
export function project(stops, width, height) {
  const lons = [];
  stops.forEach(({ longitude }, i) => lons.push(i ? longitude + 360 * Math.round((lons[i - 1] - longitude) / 360) : longitude));
  const lats = stops.map((s) => s.latitude), middle = (v) => (Math.min(...v) + Math.max(...v)) / 2, spread = (v) => Math.max(...v) - Math.min(...v);
  const lon0 = middle(lons), lat0 = middle(lats), squash = Math.max(0.05, Math.cos((lat0 * Math.PI) / 180)); // degrees of longitude shrink towards the poles
  const least = stops.length > 1 ? 0.02 : 3, scale = Math.max(0.1, Math.min((width - 190) / Math.max(spread(lons) * squash, least), (height - 90) / Math.max(spread(lats), least)));
  const x = (lon) => width / 2 + (lon - lon0) * squash * scale, y = (lat) => height / 2 - (lat - lat0) * scale;

  // Grid lines at round numbers, far enough apart that their labels never touch.
  const lines = (centre, pixels, size, apart) => {
    const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 45].find((n) => n * pixels >= apart) || 90, reach = size / 2 / pixels, found = [];
    for (let n = Math.ceil((centre - reach) / step); n * step <= centre + reach; n++) found.push(Number((n * step).toFixed(2)));
    return found;
  };
  return {
    points: stops.map((s, i) => [x(lons[i]), y(lats[i]), s.label]),
    meridians: lines(lon0, squash * scale, width, 66).map((v) => ({ at: x(v), value: Number((((((v + 180) % 360) + 360) % 360) - 180).toFixed(2)) })),
    parallels: lines(lat0, scale, height, 46).filter((v) => Math.abs(v) <= 90).map((v) => ({ at: y(v), value: v })),
  };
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

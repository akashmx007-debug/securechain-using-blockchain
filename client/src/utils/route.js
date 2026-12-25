// The stops a product has made, and where to write their names on the map.

export function stopsOf(product) {
  return [["Manufacturer", product.manufacturer], ["Third party", product.thirdParty], ["Delivery hub", product.deliveryHub]]
    .filter(([, party]) => party?.longitude !== undefined).map(([label, { longitude, latitude }]) => ({ label, longitude, latitude }));
}

// Stops can be close together, so try each side of a stop and keep the spot that covers the least:
// other labels and the edge matter most, then other stops, then the route line.
export function placeLabels(points, width, height) {
  const taken = [], inside = (b, x, y) => x > b[0] && x < b[2] && y > b[1] && y < b[3];
  return points.map(([cx, cy, text], n) => {
    const tw = text.length * 7.9;
    const best = [
      { x: cx + 14, y: cy + 5, anchor: "start", box: [cx + 10, cy - 11, cx + 18 + tw, cy + 11] },
      { x: cx - 14, y: cy + 5, anchor: "end", box: [cx - 18 - tw, cy - 11, cx - 10, cy + 11] },
      { x: cx, y: cy - 15, anchor: "middle", box: [cx - tw / 2 - 4, cy - 31, cx + tw / 2 + 4, cy - 9] },
      { x: cx, y: cy + 27, anchor: "middle", box: [cx - tw / 2 - 4, cy + 11, cx + tw / 2 + 4, cy + 33] },
    ].map((spot, rank) => {
      const b = spot.box;
      let cost = rank * 0.1;
      if (b[0] < 4 || b[2] > width - 4 || b[1] < 2 || b[3] > height - 22) cost += 50;
      if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) cost += 100;
      points.forEach(([ox, oy], m) => { if (m !== n && inside([b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8], ox, oy)) cost += 40; });
      for (let i = 1; i < points.length; i++) for (let k = 0; k <= 40; k++) {
        const f = k / 40, [ax, ay] = points[i - 1], [bx, by] = points[i];
        if (inside(b, ax + (bx - ax) * f, ay + (by - ay) * f)) cost += 1;
      }
      return { ...spot, cost };
    }).reduce((a, c) => (c.cost < a.cost ? c : a));
    taken.push(best.box);
    return best;
  });
}

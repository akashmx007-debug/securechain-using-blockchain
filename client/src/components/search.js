// One search for the whole app: a product ID, a name, a maker, a product code, or a transaction hash.
export function search(products, transactions, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (/^0*\d+$/.test(q)) { const exact = products.filter((p) => p.uid === Number(q)); if (exact.length) return exact; }
  if (q.startsWith("0x")) {
    const uids = new Set(Object.entries(transactions).filter(([, t]) => t.hash.startsWith(q)).map(([key]) => Number(key.split(":")[0])));
    return products.filter((p) => uids.has(p.uid));
  }
  return products.filter((p) => `${p.name} ${p.manufacturer.name} ${p.code}`.toLowerCase().includes(q));
}

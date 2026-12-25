// Where a product has been. With a Google Maps key it shows your Google map, fitted to the route.
// Without one, or if Google refuses the key, it draws the same stops at their true positions on a grid.
import { useEffect, useRef, useState } from "react";
import { MAPS_KEY } from "../config";
import { km, num } from "../utils/format";
import { placeLabels, stopsOf } from "../utils/route";
import { useWidth } from "./useWidth";

function DrawnRoute({ stops, height }) {
  const [ref, width] = useWidth();
  const range = (key) => { const v = stops.map((s) => s[key]); return [Math.min(...v), Math.max(...v)]; };
  const [west, east] = range("longitude"), [south, north] = range("latitude");
  const lon0 = (west + east) / 2, lat0 = (south + north) / 2, squash = Math.cos((lat0 * Math.PI) / 180);
  const scale = Math.max(0.1, Math.min((width - 190) / Math.max((east - west) * squash, 3), (height - 90) / Math.max(north - south, 3)));
  const X = (lon) => width / 2 + (lon - lon0) * squash * scale, Y = (lat) => height / 2 - (lat - lat0) * scale;
  const reachLon = width / 2 / squash / scale, reachLat = height / 2 / scale, step = Math.max(reachLat, reachLon) > 9 ? 5 : 2;
  const ticks = (centre, reach) => { const out = []; for (let v = Math.ceil((centre - reach) / step) * step; v <= centre + reach; v += step) out.push(v); return out; };
  const degrees = (v, positive, negative) => `${Math.abs(v)}° ${v < 0 ? negative : positive}`;
  const labels = placeLabels(stops.map((s) => [X(s.longitude), Y(s.latitude), s.label]), width, height);
  return (
    <div ref={ref} style={{ minHeight: height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Route: ${stops.map((s) => s.label).join(", then ")}`}>
          <g className="grid">
            {ticks(lon0, reachLon).map((v) => <line key={`x${v}`} x1={X(v)} x2={X(v)} y1="0" y2={height} />)}
            {ticks(lat0, reachLat).map((v) => <line key={`y${v}`} y1={Y(v)} y2={Y(v)} x1="0" x2={width} />)}
          </g>
          <g className="ticks">
            {ticks(lat0, reachLat).filter((v) => Y(v) > 20 && Y(v) < height - 26).map((v) => <text key={v} x="8" y={Y(v) - 5}>{degrees(v, "N", "S")}</text>)}
            {ticks(lon0, reachLon).filter((v) => X(v) > 60 && X(v) < width - 40).map((v) => <text key={v} x={X(v) + 5} y={height - 8}>{degrees(v, "E", "W")}</text>)}
          </g>
          {stops.slice(1).map((s, i) => <line key={s.label} className="leg" x1={X(stops[i].longitude)} y1={Y(stops[i].latitude)} x2={X(s.longitude)} y2={Y(s.latitude)} />)}
          {stops.map((s, i) => { const last = i === stops.length - 1; return <g key={s.label} className={last ? "stop here" : "stop"}><circle cx={X(s.longitude)} cy={Y(s.latitude)} r={last ? 7 : 5} /><text x={labels[i].x} y={labels[i].y} textAnchor={labels[i].anchor}>{s.label}</text></g>; })}
        </svg>
      )}
    </div>
  );
}

let loading;
function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    window.__securechainMap = () => resolve(window.google.maps);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&loading=async&callback=__securechainMap`;
    script.onerror = () => { loading = undefined; reject(new Error("Google Maps did not load")); };
    document.head.append(script);
  });
  return loading;
}

function GoogleRoute({ stops, height, onFail }) {
  const box = useRef(null), key = JSON.stringify(stops);
  useEffect(() => {
    let live = true;
    window.gm_authFailure = () => live && onFail(); // Google calls this by name when it refuses a key
    loadGoogle().then((maps) => {
      if (!live) return;
      const path = JSON.parse(key).map((s) => ({ lat: s.latitude, lng: s.longitude, label: s.label })), bounds = new maps.LatLngBounds();
      const map = new maps.Map(box.current, { mapTypeControl: false, streetViewControl: false, fullscreenControl: true, zoom: 6, center: path[0] });
      path.forEach((p) => { bounds.extend(p); new maps.Marker({ map, position: p, title: p.label, label: p.label[0] }); });
      new maps.Polyline({ map, path, strokeColor: "#0b6a8a", strokeWeight: 3 });
      if (path.length > 1) map.fitBounds(bounds, 48);
    }).catch(() => live && onFail());
    return () => { live = false; };
  }, [key, onFail]);
  return <div ref={box} style={{ height }} role="application" aria-label="Map of the route" />;
}

export function RouteMap({ product, height = 230 }) {
  const [failed, setFailed] = useState(false), [fail] = useState(() => () => setFailed(true));
  const stops = stopsOf(product);
  const legs = stops.slice(1).map((s, i) => ({ to: s.label.toLowerCase(), distance: km(stops[i], s) }));
  const total = legs.reduce((n, l) => n + l.distance, 0);
  return (
    <figure className="route">
      {MAPS_KEY && !failed ? <GoogleRoute stops={stops} height={height} onFail={fail} /> : <DrawnRoute stops={stops} height={height} />}
      <figcaption>{legs.length ? `${num(total)} km so far: ${legs.map((l) => `${num(l.distance)} km to the ${l.to}`).join(", ")}.` : product.stage.moving ? "On its first trip. The route appears once it arrives." : "Still with the manufacturer. The route starts at the first delivery."}</figcaption>
    </figure>
  );
}

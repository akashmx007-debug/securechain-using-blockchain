// Where a product has been. With a Google Maps key it shows your Google map, fitted to the route.
// Without one, or if Google refuses the key, it draws the same stops at their true positions on a grid.
import { useEffect, useRef, useState } from "react";
import { MAPS_KEY } from "../config";
import { km, num } from "../utils/format";
import { placeLabels, project, stopsOf } from "../utils/route";
import { useWidth } from "./useWidth";

function DrawnRoute({ stops, height }) {
  const [ref, width] = useWidth();
  const { points, meridians, parallels } = project(stops, Math.max(width, 240), height), labels = placeLabels(points, width, height);
  const degrees = (v, positive, negative) => `${Math.abs(v)}°${v % 180 ? ` ${v < 0 ? negative : positive}` : ""}`; // 0° and 180° have no side
  return (
    <div ref={ref} style={{ minHeight: height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Route: ${stops.map((s) => s.label).join(", then ")}`}>
          <g className="grid">
            {meridians.map(({ at }) => <line key={`x${at}`} x1={at} x2={at} y1="0" y2={height} />)}
            {parallels.map(({ at }) => <line key={`y${at}`} y1={at} y2={at} x1="0" x2={width} />)}
          </g>
          <g className="ticks">
            {parallels.filter(({ at }) => at > 20 && at < height - 26).map(({ at, value }) => <text key={at} x="8" y={at - 5}>{degrees(value, "N", "S")}</text>)}
            {meridians.filter(({ at }) => at > 60 && at < width - 56).map(({ at, value }) => <text key={at} x={at + 5} y={height - 8}>{degrees(value, "E", "W")}</text>)}
          </g>
          {points.slice(1).map(([x, y, label], i) => <line key={label} className="leg" x1={points[i][0]} y1={points[i][1]} x2={x} y2={y} />)}
          {points.map(([x, y, label], i) => { const last = i === points.length - 1; return <g key={label} className={last ? "stop here" : "stop"}><circle cx={x} cy={y} r={last ? 7 : 5} /><text x={labels[i].x} y={labels[i].y} textAnchor={labels[i].anchor}>{label}</text></g>; })}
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
      new maps.Polyline({ map, path, geodesic: true, strokeColor: "#0b6a8a", strokeWeight: 3 });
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

import { useRef } from "react";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import { useChain } from "../context/useChain";
import { CloseIcon } from "./icons";
import { Facts, RecordHead, Timeline } from "./ProductRecord";
import { RouteMap } from "./RouteMap";
import { useProductPanel } from "./useProductPanel";

export function ProductPanel() {
  const { find } = useChain(), { uid, close } = useProductPanel();
  const last = useRef(null);
  const product = uid ? find(uid) : null;
  if (product) last.current = product; // keeps the content in place while the panel slides shut
  const shown = product || last.current;
  return (
    <Drawer anchor="right" open={Boolean(product)} onClose={close} slotProps={{ paper: { className: "panel", "aria-labelledby": "panel-title" } }}>
      {shown && <>
        <IconButton className="x" aria-label="Close" onClick={close}><CloseIcon /></IconButton>
        <RecordHead product={shown} id="panel-title" /><h3>History</h3><Timeline product={shown} /><h3>Route</h3><RouteMap product={shown} /><h3>Details</h3><Facts product={shown} />
      </>}
    </Drawer>
  );
}

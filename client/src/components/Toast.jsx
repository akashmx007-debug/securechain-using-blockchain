import { useRef } from "react";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Snackbar from "@mui/material/Snackbar";
import { useChain } from "../context/useChain";
import { CheckIcon, CloseIcon, ErrorIcon } from "./icons";
import { useProductPanel } from "./useProductPanel";

export function Toast() {
  const { toast, closeToast } = useChain(), { open } = useProductPanel(), last = useRef(null);
  if (toast) last.current = toast;
  const shown = toast || last.current;
  if (!shown) return null;
  const Icon = shown.tone === "good" ? CheckIcon : ErrorIcon;
  return (
    <Snackbar key={shown.id} open={Boolean(toast)} autoHideDuration={shown.tone === "busy" ? null : 7000} onClose={(_, why) => why !== "clickaway" && closeToast()} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
      <div className={`toast ${shown.tone}`} role={shown.tone === "bad" ? "alert" : "status"}>
        <span className="tone">{shown.tone === "busy" ? <CircularProgress size={18} thickness={5} color="inherit" /> : <Icon fontSize="small" />}</span>
        <div><strong>{shown.title}</strong><p>{shown.text}</p></div>
        {shown.uid ? <Button size="small" color="inherit" onClick={() => { closeToast(); open(shown.uid); }}>Open</Button> : <span />}
        <IconButton size="small" color="inherit" aria-label="Dismiss" onClick={closeToast}><CloseIcon fontSize="small" /></IconButton>
      </div>
    </Snackbar>
  );
}

import { createTheme } from "@mui/material/styles";

// The Arctic theme. Colours used outside Material UI's own parts are in styles.css.
export const theme = createTheme({
  palette: { primary: { main: "#0b6a8a" }, secondary: { main: "#0b6a8a" }, text: { primary: "#0d2b3c", secondary: "#547080" }, error: { main: "#b42318" } },
  typography: { fontFamily: '"Figtree Variable", Figtree, system-ui, "Segoe UI", sans-serif', button: { textTransform: "none", fontWeight: 600, fontSize: 15 } },
  shape: { borderRadius: 6 },
  components: { MuiButtonBase: { defaultProps: { disableRipple: true } } },
});

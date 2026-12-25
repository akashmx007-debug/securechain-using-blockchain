import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import CssBaseline from "@mui/material/CssBaseline";
import { StyledEngineProvider, ThemeProvider } from "@mui/material/styles";
import "@fontsource-variable/figtree";
import "@fontsource/jetbrains-mono/latin-500.css";
import App from "./App";
import { ChainProvider } from "./context/ChainProvider";
import { theme } from "./theme";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}><CssBaseline /><ChainProvider><App /></ChainProvider></ThemeProvider>
    </StyledEngineProvider>
  </StrictMode>,
);

// Everything a screen needs, in one call: products, roles, the current account, and how to sign.
import { createContext, useContext } from "react";

export const ChainContext = createContext(null);
export const useChain = () => useContext(ChainContext);

// Settings that differ between a local chain and a public one. Copy .env.example to .env.local to change them.
import deployments from "./chain/deployments.json";

const env = import.meta.env;

const NETWORKS = {
  31337: { name: "Local chain", rpc: "http://127.0.0.1:8545" },
  11155111: { name: "Sepolia", rpc: "https://ethereum-sepolia-rpc.publicnode.com", explorer: "https://sepolia.etherscan.io" },
};

export const CHAIN_ID = Number(env.VITE_CHAIN_ID || 31337);
export const NETWORK = NETWORKS[CHAIN_ID] || { name: `Chain ${CHAIN_ID}` };
export const RPC_URL = env.VITE_RPC_URL || NETWORK.rpc;
export const DEPLOYMENT = deployments[CHAIN_ID];
export const IS_LOCAL = CHAIN_ID === 31337;
export const MAPS_KEY = env.VITE_GOOGLE_MAPS_API_KEY || "";

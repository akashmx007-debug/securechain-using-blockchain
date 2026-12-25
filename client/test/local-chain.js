// Starts a private local chain for one test file, with the contract on it, and opens the real app against it.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ContractFactory, JsonRpcProvider } from "ethers";
import { vi } from "vitest";
import { ROLE_IDS } from "../src/chain/products";
import { HARDHAT, ROOT } from "./compile";
import { WHO } from "./fake-chain";

export async function rpc(url, method, params = []) {
  const reply = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const { result, error } = await reply.json();
  if (error) throw Object.assign(new Error(error.message), error);
  return result;
}

export async function startChain(port) {
  const url = `http://127.0.0.1:${port}`, node = spawn(process.execPath, [HARDHAT, "node", "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let tries = 0; ; tries++) {
    try { await rpc(url, "eth_chainId"); break; } catch (error) { if (tries > 300 || node.exitCode !== null) throw error; await new Promise((r) => setTimeout(r, 100)); }
  }
  const provider = new JsonRpcProvider(url, 31337, { staticNetwork: true, pollingInterval: 50, cacheTimeout: -1 }), admin = await provider.getSigner(WHO.admin);
  const { abi, bytecode } = JSON.parse(readFileSync(path.join(ROOT, "artifacts/contracts/SupplyChain.sol/SupplyChain.json"), "utf8"));
  const contract = await new ContractFactory(abi, bytecode, admin).deploy(); await contract.waitForDeployment();
  for (const [role, who] of [["manufacturer", WHO.maker], ["thirdParty", WHO.third], ["deliveryHub", WHO.hub], ["customer", WHO.buyer]]) await (await contract.grantRole(ROLE_IDS[role], who)).wait();

  const address = await contract.getAddress();
  vi.stubEnv("VITE_RPC_URL", url); vi.doMock("../src/chain/deployments.json", () => ({ default: { 31337: { address, block: 1 } } }));
  const { open, ...find } = await import("./open"), { api } = await import("../src/chain/api");
  return { url, provider, contract, api, open: (options) => open({}, options), ...find, stop: () => { provider.destroy(); node.kill(); } };
}

const no = () => Object.assign(new Error("User rejected the request."), { code: 4001 });

// Behaves like a browser wallet with one account: it asks before connecting, switching or signing.
export function simulatedWallet(url, account) {
  const listeners = { accountsChanged: new Set(), chainChanged: new Set() }, emit = (event, value) => listeners[event].forEach((f) => f(value));
  const wallet = {
    account, chainId: "0x1", knows: ["0x1"], agrees: true, connected: false, asked: [],
    announce: () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { rdns: "test.wallet", name: "Test Wallet" }, provider: wallet.provider } })),
    change(next) { wallet.account = next; wallet.connected = Boolean(next); emit("accountsChanged", next ? [next.toLowerCase()] : []); },
    move(chainId) { wallet.chainId = chainId; emit("chainChanged", chainId); },
  };
  wallet.provider = {
    on: (event, f) => listeners[event]?.add(f), removeListener: (event, f) => listeners[event]?.delete(f),
    async request({ method, params = [] }) {
      const prompts = ["wallet_switchEthereumChain", "wallet_addEthereumChain", "eth_sendTransaction"];
      if (prompts.includes(method) || (method === "eth_requestAccounts" && !wallet.connected)) { wallet.asked.push(method); if (!wallet.agrees) throw no(); }
      switch (method) {
        case "eth_requestAccounts": wallet.connected = true; return [wallet.account.toLowerCase()];
        case "eth_accounts": return wallet.connected ? [wallet.account.toLowerCase()] : [];
        case "eth_chainId": return wallet.chainId;
        case "wallet_addEthereumChain": wallet.knows.push(params[0].chainId); wallet.move(params[0].chainId); return null;
        case "wallet_switchEthereumChain":
          if (!wallet.knows.includes(params[0].chainId)) throw Object.assign(new Error("Unrecognized chain ID"), { code: 4902 });
          wallet.move(params[0].chainId); return null;
        default: return rpc(url, method, params);
      }
    },
  };
  return wallet;
}

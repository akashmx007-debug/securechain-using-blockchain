import { toQuantity } from "ethers";
import { CHAIN_ID, NETWORK, RPC_URL } from "../config";

// Lists installed wallets. Modern ones announce themselves (EIP-6963); older ones only set window.ethereum.
export function watchWallets(onChange) {
  const found = new Map();
  const publish = () => onChange([...found.values()]);
  const announce = ({ detail }) => { found.set(detail.info.rdns, { id: detail.info.rdns, name: detail.info.name, provider: detail.provider }); publish(); };
  window.addEventListener("eip6963:announceProvider", announce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  const legacy = window.setTimeout(() => {
    if (!found.size && window.ethereum) { found.set("injected", { id: "injected", name: window.ethereum.isMetaMask ? "MetaMask" : "Browser wallet", provider: window.ethereum }); publish(); }
  }, 300);
  return () => { window.removeEventListener("eip6963:announceProvider", announce); window.clearTimeout(legacy); };
}

export async function switchNetwork(wallet) {
  const chainId = toQuantity(CHAIN_ID);
  try {
    await wallet.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (error) {
    const unknown = error.code === 4902 || error.data?.originalError?.code === 4902;
    if (!unknown) throw error;
    await wallet.provider.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId, chainName: NETWORK.name, rpcUrls: [RPC_URL], nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, blockExplorerUrls: NETWORK.explorer ? [NETWORK.explorer] : undefined }],
    });
  }
}

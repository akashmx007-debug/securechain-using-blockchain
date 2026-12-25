// Who is using the app: a wallet account, a local demo account, or nobody. The browser remembers only which
// one was used last. What that account may do always comes from the contract.
import { useCallback, useEffect, useState } from "react";
import { getAddress } from "ethers";
import { CHAIN_ID } from "../config";
import { switchNetwork, watchWallets } from "../chain/wallet";

const KEY = "securechain.account";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (choice) => localStorage.setItem(KEY, JSON.stringify(choice));

export function useConnection(api) {
  const [wallets, setWallets] = useState([]);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [account, setAccount] = useState(null);
  const [walletChain, setWalletChain] = useState(CHAIN_ID);
  const [firstVisit] = useState(() => !read().kind);

  useEffect(() => watchWallets(setWallets), []);
  useEffect(() => { api.demoAccounts().then(setDemoAccounts); }, [api]);

  const openDemo = useCallback((address) => { save({ kind: "demo", address }); setAccount({ kind: "demo", address }); }, []);
  const disconnect = useCallback(() => { save({ kind: "none" }); setAccount(null); }, []);

  // `ask: false` restores an earlier connection without opening the wallet.
  const connect = useCallback(async (wallet, ask = true) => {
    const accounts = await wallet.provider.request({ method: ask ? "eth_requestAccounts" : "eth_accounts" });
    if (!accounts.length) return;
    setWalletChain(Number(await wallet.provider.request({ method: "eth_chainId" })));
    save({ kind: "wallet", id: wallet.id });
    setAccount({ kind: "wallet", address: getAddress(accounts[0]), wallet });
  }, []);

  useEffect(() => {
    if (account) return;
    const saved = read(); // read again each time, so someone who has disconnected stays disconnected
    if (saved.kind === "demo" && demoAccounts.includes(saved.address)) setAccount({ kind: "demo", address: saved.address });
    const wallet = saved.kind === "wallet" && wallets.find((w) => w.id === saved.id);
    if (wallet) connect(wallet, false).catch(() => {});
  }, [demoAccounts, wallets]); // eslint-disable-line react-hooks/exhaustive-deps -- only while restoring

  const wallet = account?.wallet;
  useEffect(() => {
    if (!wallet?.provider.on) return undefined;
    const accountsChanged = ([next]) => (next ? setAccount({ kind: "wallet", address: getAddress(next), wallet }) : disconnect());
    const chainChanged = (id) => setWalletChain(Number(id));
    wallet.provider.on("accountsChanged", accountsChanged);
    wallet.provider.on("chainChanged", chainChanged);
    return () => { wallet.provider.removeListener?.("accountsChanged", accountsChanged); wallet.provider.removeListener?.("chainChanged", chainChanged); };
  }, [wallet, disconnect]);

  const wrongNetwork = account?.kind === "wallet" && walletChain !== CHAIN_ID;
  const fixNetwork = useCallback(async () => { if (wallet) { await switchNetwork(wallet); setWalletChain(CHAIN_ID); } }, [wallet]);

  return { account, wallets, demoAccounts, firstVisit, wrongNetwork, connect, openDemo, disconnect, fixNetwork };
}

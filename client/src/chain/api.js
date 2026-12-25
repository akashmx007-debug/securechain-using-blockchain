// The only file that talks to the blockchain. Reads go through a public connection, so they work
// without a wallet. Signatures go through the person's own wallet, or a demo account on a local chain.
import { BrowserProvider, Contract, FetchRequest, JsonRpcProvider, getAddress } from "ethers";
import abi from "./abi.json";
import { CHAIN_ID, DEPLOYMENT, IS_LOCAL, RPC_URL } from "../config";
import { readMembers, readProducts, readTransactions } from "./products";

// How often to look for a confirmation. ethers would also reuse the last block number for a moment, and a confirmation
// judged by an old number waits for the next block, which may never come on a quiet local chain. So that is off.
const TIMING = { pollingInterval: IS_LOCAL ? 500 : 4000, cacheTimeout: -1 };
const PATIENCE = 180_000; // how long to wait for a confirmation
const failure = (code) => Object.assign(new Error(code), { code });

// Every browser words a lost connection differently and gives it no code, so it gets one here.
const request = new FetchRequest(RPC_URL), fetchUrl = FetchRequest.createGetUrlFunc();
request.getUrlFunc = async (...args) => { try { return await fetchUrl(...args); } catch (error) { throw error.code ? error : failure("NETWORK_ERROR"); } };

const provider = new JsonRpcProvider(request, CHAIN_ID, { staticNetwork: true, batchMaxCount: IS_LOCAL ? 100 : 10, ...TIMING });
const contract = DEPLOYMENT && new Contract(DEPLOYMENT.address, abi, provider);
let found = false;

async function requireContract() {
  if (found) return;
  if (!contract || (await provider.getCode(DEPLOYMENT.address)) === "0x") throw failure("NOT_DEPLOYED");
  found = true;
}

const signerFor = ({ kind, address, wallet }) => (kind === "demo" ? provider.getSigner(address) : new BrowserProvider(wallet.provider, "any", TIMING).getSigner(address));

export const api = {
  blockNumber: () => provider.getBlockNumber(),

  // Whether these blocks hold anything from the contract: a signed step, or a change of roles.
  changed: async (from, to) => (await contract.queryFilter("*", from, to)).length > 0,

  async load() {
    await requireContract();
    try {
      const [block, products, members] = await Promise.all([provider.getBlock("latest"), readProducts(contract), readMembers(contract)]);
      return { block: block.number, time: block.timestamp * 1000, products, members };
    } catch (error) {
      if (error.code === "BAD_DATA") { found = false; await requireContract(); } // a restarted local chain has lost the contract
      throw error;
    }
  },

  transactions: (from, to) => readTransactions(contract, from, to),

  async receipt(hash) {
    const [tx, receipt] = await Promise.all([provider.getTransaction(hash), provider.getTransactionReceipt(hash)]);
    // A smart wallet sends a step to a contract of its own, which then calls ours.
    const direct = tx.to === contract.target, call = direct && contract.interface.parseTransaction(tx);
    return {
      ok: receipt.status === 1, block: receipt.blockNumber, blockHash: receipt.blockHash, from: tx.from, through: direct ? null : tx.to,
      nonce: tx.nonce, gasUsed: receipt.gasUsed, value: tx.value, call: call ? `${call.name}(${call.args.length > 3 ? "…" : call.args.join(", ")})` : null,
    };
  },

  // A local chain unlocks its own test accounts, which makes it possible to try every role without a wallet.
  async demoAccounts() {
    if (!IS_LOCAL) return [];
    try { return (await provider.send("eth_accounts", [])).map((a) => getAddress(a)); } catch { return []; }
  },

  // Fails with the contract's own reason when the call would be refused.
  estimate: (account, method, args) => contract[method].estimateGas(...args, { from: account.address }),

  async send(account, method, args) {
    await contract[method].staticCall(...args, { from: account.address }); // surfaces a refusal before the wallet opens
    return contract.connect(await signerFor(account))[method](...args);
  },

  // Waits for the wallet's node and then for ours, so the next read is sure to include the change.
  // Returns the block, and the product concerned, as the transaction itself reports them.
  async confirm(tx) {
    let { hash } = tx;
    try {
      if (tx.wait) await tx.wait(1, PATIENCE);
    } catch (error) {
      if (error.code === "TIMEOUT") throw failure("SLOW");
      if (error.code !== "TRANSACTION_REPLACED" || error.cancelled) throw error;
      hash = error.replacement.hash; // the same request with a higher fee, sent with the wallet's "speed up"
    }
    const receipt = await provider.waitForTransaction(hash, 1, PATIENCE).catch((error) => { throw error.code === "TIMEOUT" ? failure("SLOW") : error; });
    if (receipt.status !== 1) throw failure("CALL_EXCEPTION");
    const step = receipt.logs.map((log) => contract.interface.parseLog(log)).find((event) => event?.name === "StepRecorded");
    return { block: receipt.blockNumber, uid: step && Number(step.args.uid) };
  },
};

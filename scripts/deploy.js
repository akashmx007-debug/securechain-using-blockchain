// Deploys the contract and tells the app where to find it.
// Local: npm run deploy:local   Public test network: npm run deploy:sepolia
const fs = require("fs");
const path = require("path");
const { artifacts, ethers, network } = require("hardhat");

const CHAIN_DIR = path.join(__dirname, "..", "client", "src", "chain");
const DEPLOYMENTS = path.join(CHAIN_DIR, "deployments.json");
const save = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No wallet key is set. Run `npx hardhat vars set DEPLOYER_PRIVATE_KEY` first.");
  const { chainId } = await ethers.provider.getNetwork();
  const known = fs.existsSync(DEPLOYMENTS) ? JSON.parse(fs.readFileSync(DEPLOYMENTS, "utf8")) : {}, live = known[chainId];
  if (chainId !== 31337n) {
    if (live && (await ethers.provider.getCode(live.address)) !== "0x") throw new Error(`The contract is already on ${network.name}, at ${live.address}. To start over with an empty one, first remove that entry from client/src/chain/deployments.json.`);
    if (!(await ethers.provider.getBalance(deployer.address))) throw new Error(`The wallet ${deployer.address} has no ETH for the network fee yet. A Sepolia faucet gives test ETH for free.`);
  }

  const contract = await ethers.deployContract("SupplyChain"), transaction = contract.deploymentTransaction();
  if (chainId !== 31337n) console.log(`Sent in transaction ${transaction.hash}. Waiting for the network…`);
  const { blockNumber } = await transaction.wait(), address = await contract.getAddress();

  // The app needs only the interface and the address, not the whole compiled artifact.
  const { abi } = await artifacts.readArtifact("SupplyChain");
  fs.mkdirSync(CHAIN_DIR, { recursive: true });
  save(path.join(CHAIN_DIR, "abi.json"), abi);
  save(DEPLOYMENTS, { ...known, [chainId]: { address, block: blockNumber } });

  console.log(`SupplyChain deployed to ${address} on ${network.name} (chain ${chainId}), block ${blockNumber}`);
  console.log(`Administrator: ${deployer.address}`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });

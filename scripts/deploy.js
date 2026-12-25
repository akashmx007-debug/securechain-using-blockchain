// Deploys the contract and tells the app where to find it.
// Local: npm run deploy:local   Public testnet: npm run deploy:sepolia
const fs = require("fs");
const path = require("path");
const { artifacts, ethers, network } = require("hardhat");

const CHAIN_DIR = path.join(__dirname, "..", "client", "src", "chain");
const DEPLOYMENTS = path.join(CHAIN_DIR, "deployments.json");
const save = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");

async function main() {
  const [deployer] = await ethers.getSigners();
  const contract = await ethers.deployContract("SupplyChain");
  const { blockNumber } = await contract.deploymentTransaction().wait();
  const address = await contract.getAddress();
  const chainId = String((await ethers.provider.getNetwork()).chainId);

  // The app needs only the interface and the address, not the whole compiled artifact.
  const { abi } = await artifacts.readArtifact("SupplyChain");
  const known = fs.existsSync(DEPLOYMENTS) ? JSON.parse(fs.readFileSync(DEPLOYMENTS, "utf8")) : {};
  fs.mkdirSync(CHAIN_DIR, { recursive: true });
  save(path.join(CHAIN_DIR, "abi.json"), abi);
  save(DEPLOYMENTS, { ...known, [chainId]: { address, block: blockNumber } });

  console.log(`SupplyChain deployed to ${address} on ${network.name} (chain ${chainId}), block ${blockNumber}`);
  console.log(`Administrator: ${deployer.address}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });

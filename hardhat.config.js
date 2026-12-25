require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
const { vars } = require("hardhat/config");

// The key of the deploying wallet lives outside this folder. Set it once with:
//   npx hardhat vars set DEPLOYER_PRIVATE_KEY
// The network is reached through a public address, unless you also set SEPOLIA_RPC_URL.
const sepolia = {
  url: vars.get("SEPOLIA_RPC_URL", "https://ethereum-sepolia-rpc.publicnode.com"),
  accounts: vars.has("DEPLOYER_PRIVATE_KEY") ? [vars.get("DEPLOYER_PRIVATE_KEY")] : [],
};

/** @type {import("hardhat/config").HardhatUserConfig} */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  networks: {
    // The local chain starts four weeks back, so the demo data can have a believable history.
    hardhat: { initialDate: new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString() },
    localhost: { url: "http://127.0.0.1:8545" },
    sepolia,
  },
};

// Keeps the app and the contract in agreement, so a change to one cannot quietly break the other.
const { expect } = require("chai");
const { artifacts, ethers } = require("hardhat");

describe("The app and the contract", () => {
  it("use the same interface", async () => {
    const { abi } = await artifacts.readArtifact("SupplyChain");
    expect(require("../client/src/chain/abi.json"), "run `npm run deploy:local` to refresh the app's copy").to.deep.equal(abi);
  });

  it("agree on who may sign each step", async () => {
    const { DELIVERED, OPERATING_ROLES, STAGES, taskFor } = await import("../client/src/chain/lifecycle.js");
    const contract = await ethers.deployContract("SupplyChain"), signers = (await ethers.getSigners()).slice(1);
    const ids = { manufacturer: "MANUFACTURER_ROLE", thirdParty: "THIRD_PARTY_ROLE", deliveryHub: "DELIVERY_HUB_ROLE", customer: "CUSTOMER_ROLE" };
    // Two accounts per role: the one that handles the product, and a colleague with the same role.
    const team = Object.fromEntries(OPERATING_ROLES.map((role, i) => [role, signers.slice(i * 2, i * 2 + 2)]));
    for (const role of OPERATING_ROLES) for (const s of team[role]) await contract.grantRole(ethers.id(ids[role]), s.address);
    await contract.connect(team.manufacturer[0]).manufactureProduct("Maker", "Details", 0, 0, "Pump", 1, 1, "Industrial");

    let checked = 0;
    for (let state = 0; state <= DELIVERED; state++) {
      const { product: p } = await contract.getProduct(1), next = STAGES[state].next, place = next?.place ? [0, 0] : [];
      expect(Number(p.state)).to.equal(state);
      const product = { state, ...Object.fromEntries(OPERATING_ROLES.map((role) => [role, { address: p[role] }])) };
      for (const role of OPERATING_ROLES) for (const signer of team[role]) {
        const offered = taskFor(role, signer.address, product) !== null;
        const accepted = next ? await contract.connect(signer)[next.call].staticCall(1, ...place).then(() => true, () => false) : false;
        expect(offered, `${STAGES[state].label}: ${role} ${signer === team[role][0] ? "(handles it)" : "(colleague)"}`).to.equal(accepted);
        checked++;
      }
      if (next) await contract.connect(team[next.role][0])[next.call](1, ...place);
    }
    expect(checked).to.equal(72);
  });
});

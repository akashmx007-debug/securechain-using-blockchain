const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");

const STATES = [
  "Manufactured", "PurchasedByThirdParty", "ShippedByManufacturer", "ReceivedByThirdParty", "PurchasedByCustomer",
  "ShippedByThirdParty", "ReceivedByDeliveryHub", "ShippedByDeliveryHub", "ReceivedByCustomer",
];
const PUNE = [73_863_000, 18_760_600], BENGALURU = [77_594_600, 12_971_600], MUMBAI = [72_877_700, 19_076_000];
const DRIVE_SHAFT = ["Anvaya Components", "Unit 14, Chakan, Pune", ...PUNE, "Drive shaft DS-12", 1212, 9800, "Industrial"];

// NEXT[state] is the only call the contract may accept from that state.
const NEXT = [
  { call: "purchaseByThirdParty", by: "thirdParty", args: [] },
  { call: "shipToThirdParty", by: "manufacturer", args: [] },
  { call: "receiveByThirdParty", by: "thirdParty", args: BENGALURU },
  { call: "purchaseByCustomer", by: "customer", args: [] },
  { call: "shipByThirdParty", by: "thirdParty", args: [] },
  { call: "receiveByDeliveryHub", by: "deliveryHub", args: MUMBAI },
  { call: "shipByDeliveryHub", by: "deliveryHub", args: [] },
  { call: "receiveByCustomer", by: "customer", args: [] },
];
const ROLE_OF = { manufacturer: "MANUFACTURER_ROLE", thirdParty: "THIRD_PARTY_ROLE", deliveryHub: "DELIVERY_HUB_ROLE", customer: "CUSTOMER_ROLE" };

async function deploy() {
  const [admin, manufacturer, thirdParty, deliveryHub, customer, manufacturer2, thirdParty2, deliveryHub2, customer2, stranger] = await ethers.getSigners();
  const who = { admin, manufacturer, thirdParty, deliveryHub, customer, manufacturer2, thirdParty2, deliveryHub2, customer2, stranger };
  const chain = await (await ethers.getContractFactory("SupplyChain")).deploy();
  const role = {};
  for (const [name, constant] of Object.entries(ROLE_OF)) {
    role[name] = await chain[constant]();
    await chain.grantRole(role[name], who[name]);
    await chain.grantRole(role[name], who[name + "2"]);
  }
  const step = (uid, state) => chain.connect(who[NEXT[state].by])[NEXT[state].call](uid, ...NEXT[state].args);
  const productAt = async (state) => {
    await chain.connect(manufacturer).manufactureProduct(...DRIVE_SHAFT);
    const uid = await chain.productCount();
    for (let s = 0; s < state; s++) await step(uid, s);
    return uid;
  };
  return { chain, who, role, step, productAt };
}
const setup = () => loadFixture(deploy);

describe("Roles", () => {
  it("makes the deployer the administrator, with no operating role", async () => {
    const { chain, who, role } = await setup();
    expect(await chain.hasRole(await chain.DEFAULT_ADMIN_ROLE(), who.admin)).to.equal(true);
    for (const r of Object.values(role)) expect(await chain.hasRole(r, who.admin)).to.equal(false);
  });

  it("stops everyone except the administrator from granting or revoking a role", async () => {
    const { chain, who, role } = await setup();
    for (const caller of [who.stranger, who.manufacturer, who.customer]) {
      for (const r of Object.values(role)) {
        await expect(chain.connect(caller).grantRole(r, caller)).to.be.revertedWithCustomError(chain, "AccessControlUnauthorizedAccount");
        await expect(chain.connect(caller).revokeRole(r, who.manufacturer)).to.be.revertedWithCustomError(chain, "AccessControlUnauthorizedAccount");
      }
    }
  });

  it("records grants and removals, and lists who holds each role", async () => {
    const { chain, who, role } = await setup();
    await expect(chain.grantRole(role.customer, who.stranger)).to.emit(chain, "RoleGranted").withArgs(role.customer, who.stranger, who.admin);
    expect(await chain.getRoleMembers(role.customer)).to.deep.equal([who.customer, who.customer2, who.stranger].map((s) => s.address));
    await expect(chain.revokeRole(role.customer, who.stranger)).to.emit(chain, "RoleRevoked").withArgs(role.customer, who.stranger, who.admin);
    expect(await chain.getRoleMembers(role.customer)).to.not.include(who.stranger.address);
  });

  it("stops an account from signing as soon as its role is removed", async () => {
    const { chain, who, role, productAt, step } = await setup();
    const uid = await productAt(1);
    await chain.revokeRole(role.manufacturer, who.manufacturer);
    await expect(step(uid, 1)).to.be.revertedWithCustomError(chain, "AccessControlUnauthorizedAccount").withArgs(who.manufacturer, role.manufacturer);
  });

  it("lets a delivery hub also be a customer", async () => {
    const { chain, who, role } = await setup();
    await chain.grantRole(role.customer, who.deliveryHub);
    expect(await chain.hasRole(role.customer, who.deliveryHub)).to.equal(true);
  });
});

describe("Registering a product", () => {
  it("stores every detail and makes the manufacturer the owner", async () => {
    const { chain, who } = await setup();
    await expect(chain.connect(who.manufacturer).manufactureProduct(...DRIVE_SHAFT))
      .to.emit(chain, "StepRecorded").withArgs(1, 0, who.manufacturer, ...PUNE);
    const { uid, owner, product, steps } = await chain.getProduct(1);
    expect([uid, owner, product.state]).to.deep.equal([1n, who.manufacturer.address, 0n]);
    expect([product.manufacturerName, product.manufacturerDetails, product.productName, product.productCode, product.productPrice, product.productCategory])
      .to.deep.equal(["Anvaya Components", "Unit 14, Chakan, Pune", "Drive shaft DS-12", 1212n, 9800n, "Industrial"]);
    expect([steps.length, steps[0].longitude, steps[0].latitude]).to.deep.equal([1, BigInt(PUNE[0]), BigInt(PUNE[1])]);
  });

  it("refuses accounts that are not manufacturers", async () => {
    const { chain, who } = await setup();
    for (const name of ["admin", "thirdParty", "deliveryHub", "customer", "stranger"])
      await expect(chain.connect(who[name]).manufactureProduct(...DRIVE_SHAFT)).to.be.revertedWithCustomError(chain, "AccessControlUnauthorizedAccount");
  });

  it("refuses missing text in any of the four text fields", async () => {
    const { chain, who } = await setup();
    for (const field of [0, 1, 4, 7]) {
      const details = [...DRIVE_SHAFT]; details[field] = "";
      await expect(chain.connect(who.manufacturer).manufactureProduct(...details)).to.be.revertedWithCustomError(chain, "TextRequired");
    }
  });

  it("accepts places up to the edge of the map and refuses anything beyond", async () => {
    const { chain, who } = await setup();
    const at = (lon, lat) => { const d = [...DRIVE_SHAFT]; d[2] = lon; d[3] = lat; return chain.connect(who.manufacturer).manufactureProduct(...d); };
    for (const [lon, lat] of [[180e6, 90e6], [-180e6, -90e6], [0, 0]]) await expect(at(lon, lat)).to.not.be.reverted;
    for (const [lon, lat] of [[180e6 + 1, 0], [-180e6 - 1, 0], [0, 90e6 + 1], [0, -90e6 - 1], [0, 999e6]])
      await expect(at(lon, lat)).to.be.revertedWithCustomError(chain, "InvalidLocation").withArgs(lon, lat);
  });
});

describe("The nine steps", () => {
  it("carries a product from manufacturer to customer, passing ownership on at each delivery", async () => {
    const { chain, who, productAt, step } = await setup();
    const uid = await productAt(0), signers = ["manufacturer", ...NEXT.map((n) => n.by)];
    const owners = ["manufacturer", "manufacturer", "manufacturer", "thirdParty", "thirdParty", "thirdParty", "deliveryHub", "deliveryHub", "customer"];
    for (let s = 0; s < 9; s++) {
      expect(await chain.ownerOf(uid)).to.equal(who[owners[s]].address);
      if (s < 8) { await time.increase(3600); await expect(step(uid, s)).to.emit(chain, "StepRecorded").withArgs(uid, s + 1, who[NEXT[s].by], ...(NEXT[s].args.length ? NEXT[s].args : [0, 0])); }
    }
    const { product, steps } = await chain.getProduct(uid);
    expect(STATES[Number(product.state)]).to.equal("ReceivedByCustomer");
    expect(steps.map((x) => x.actor)).to.deep.equal(signers.map((n) => who[n].address));
    for (let i = 1; i < 9; i++) expect(steps[i].timestamp).to.be.at.least(steps[i - 1].timestamp + 3600n);
    expect((await chain.queryFilter(chain.filters.StepRecorded(uid))).length).to.equal(9);
  });

  for (let state = 0; state < 9; state++) {
    it(`accepts only the right step from ${STATES[state]}`, async () => {
      const { chain, productAt, step } = await setup();
      const uid = await productAt(state);
      for (let tried = 0; tried < 8; tried++)
        if (tried !== state) await expect(step(uid, tried), NEXT[tried].call).to.be.revertedWithCustomError(chain, "WrongStep").withArgs(uid, state, tried);
      if (state < 8) await expect(step(uid, state)).to.not.be.reverted;
    });
  }

  it("refuses every step from an account without the role for it", async () => {
    const { chain, who, productAt } = await setup();
    for (let s = 0; s < 8; s++) {
      const uid = await productAt(s);
      for (const name of ["admin", "manufacturer", "thirdParty", "deliveryHub", "customer", "stranger"].filter((n) => n !== NEXT[s].by))
        await expect(chain.connect(who[name])[NEXT[s].call](uid, ...NEXT[s].args), `${name} ${NEXT[s].call}`).to.be.revertedWithCustomError(chain, "AccessControlUnauthorizedAccount");
    }
  });

  it("refuses a company with the right role but someone else's product", async () => {
    const { chain, who, productAt } = await setup();
    for (const s of [1, 2, 4, 6, 7]) {
      const uid = await productAt(s), { call, by, args } = NEXT[s];
      await expect(chain.connect(who[by + "2"])[call](uid, ...args), call).to.be.revertedWithCustomError(chain, "NotYourProduct").withArgs(uid, who[by]);
    }
  });

  it("refuses impossible places when a delivery is confirmed", async () => {
    const { chain, who, productAt } = await setup();
    await expect(chain.connect(who.thirdParty).receiveByThirdParty(await productAt(2), 0, 91e6)).to.be.revertedWithCustomError(chain, "InvalidLocation");
    await expect(chain.connect(who.deliveryHub).receiveByDeliveryHub(await productAt(5), 181e6, 0)).to.be.revertedWithCustomError(chain, "InvalidLocation");
  });
});

describe("Faults found in the original contract", () => {
  it("a stranger cannot become a manufacturer", async () => {
    const { chain, who, role } = await setup();
    await expect(chain.connect(who.stranger).grantRole(role.manufacturer, who.stranger)).to.be.reverted;
    await expect(chain.connect(who.stranger).manufactureProduct(...DRIVE_SHAFT)).to.be.reverted;
  });
  it("a delivered product cannot be shipped again or taken back", async () => {
    const { chain, who, productAt } = await setup();
    const uid = await productAt(8);
    await expect(chain.connect(who.manufacturer).shipToThirdParty(uid)).to.be.revertedWithCustomError(chain, "WrongStep");
    expect(await chain.ownerOf(uid)).to.equal(who.customer.address);
  });
  it("a product cannot be shipped before it is sold", async () => {
    const { chain, who, productAt } = await setup();
    await expect(chain.connect(who.manufacturer).shipToThirdParty(await productAt(0))).to.be.revertedWithCustomError(chain, "WrongStep");
    await expect(chain.connect(who.thirdParty).shipByThirdParty(await productAt(3))).to.be.revertedWithCustomError(chain, "WrongStep");
  });
  it("no function can rewrite a recorded transaction", async () => {
    const { chain } = await setup();
    expect(chain.interface.fragments.filter((f) => f.type === "function" && /transaction|hash/i.test(f.name))).to.deep.equal([]);
  });
  it("each step keeps its own time", async () => {
    const { chain, productAt, step } = await setup();
    const uid = await productAt(0);
    await time.increase(86400); await step(uid, 0);
    const { steps } = await chain.getProduct(uid);
    expect(steps[1].timestamp - steps[0].timestamp).to.be.at.least(86400n);
  });
});

describe("Reading products", () => {
  it("returns pages in ID order and stops at the end", async () => {
    const { chain, productAt } = await setup();
    for (let i = 0; i < 5; i++) await productAt(i);
    const ids = async (first, limit) => (await chain.getProducts(first, limit)).map((p) => Number(p.uid));
    expect(await ids(1, 2)).to.deep.equal([1, 2]);
    expect(await ids(3, 2)).to.deep.equal([3, 4]);
    expect(await ids(5, 50)).to.deep.equal([5]);
    expect(await ids(6, 10)).to.deep.equal([]);
    expect(await ids(0, 10)).to.deep.equal([]);
    expect(await ids(1, ethers.MaxUint256)).to.deep.equal([1, 2, 3, 4, 5]);
    expect((await chain.getProducts(1, 5)).map((p) => p.steps.length)).to.deep.equal([1, 2, 3, 4, 5]);
  });
  it("says so when a product does not exist", async () => {
    const { chain, who } = await setup();
    for (const uid of [0, 1, 999]) {
      await expect(chain.getProduct(uid)).to.be.revertedWithCustomError(chain, "ProductNotFound").withArgs(uid);
      await expect(chain.ownerOf(uid)).to.be.revertedWithCustomError(chain, "ProductNotFound").withArgs(uid);
      await expect(chain.connect(who.thirdParty).purchaseByThirdParty(uid)).to.be.revertedWithCustomError(chain, "ProductNotFound").withArgs(uid);
    }
  });
});

describe("Cost", () => {
  it("completes a journey for under 850,000 gas (the original needed 5,174,652)", async () => {
    const { chain, who, step } = await setup();
    const used = [["manufactureProduct", (await (await chain.connect(who.manufacturer).manufactureProduct("Acme", "Plant 1", 73_850_000, 18_520_000, "Bearing", 101, 1200, "Industrial")).wait()).gasUsed]];
    for (let s = 0; s < 8; s++) used.push([NEXT[s].call, (await (await step(1, s)).wait()).gasUsed]);
    const total = used.reduce((n, [, g]) => n + g, 0n);
    if (process.env.SHOW_GAS) console.log(used.map(([n, g]) => `        ${n.padEnd(22)}${String(g).padStart(8)}`).join("\n") + `\n        ${"total".padEnd(22)}${String(total).padStart(8)}`);
    expect(total).to.be.below(850_000n);
  });
});

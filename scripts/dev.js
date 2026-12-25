// npm run dev: starts a local chain, deploys the contract, adds demo data and opens the app.
const { spawn } = require("child_process");
const path = require("path");

const root = path.join(__dirname, "..");
const children = [];
const start = (command, options = {}) => { const child = spawn(command, { cwd: root, shell: true, stdio: "inherit", ...options }); children.push(child); return child; };
const run = (command) => new Promise((done, fail) => start(command).on("exit", (code) => (code ? fail(new Error(`"${command}" stopped with code ${code}`)) : done())));
const stop = (code = 0) => { for (const c of children) if (c.exitCode === null) { if (process.platform === "win32") spawn("taskkill", ["/pid", c.pid, "/t", "/f"]); else c.kill(); } process.exitCode = code; };

async function chainReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const reply = await fetch("http://127.0.0.1:8545", { method: "POST", headers: { "content-type": "application/json" }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' });
      if (reply.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("The local chain did not start. Is something else using port 8545?");
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

(async () => {
  console.log("Starting a local chain…");
  start("npx hardhat node", { stdio: "ignore" });
  await chainReady();
  await run("npx hardhat run scripts/deploy.js --network localhost");
  await run("npx hardhat run scripts/demo.js --network localhost");
  console.log("Starting the app…");
  start("npm run dev --prefix client").on("exit", () => stop());
})().catch((error) => { console.error(error.message); stop(1); });

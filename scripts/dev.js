// npm run dev: starts a local chain, deploys the contract, adds sample products and opens the app.
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, ".."), app = path.join(root, "client");
const HARDHAT = path.join(root, "node_modules/hardhat/internal/cli/bootstrap.js"), VITE = path.join(app, "node_modules/vite/bin/vite.js");

// The tools are started directly instead of through npx, which takes several seconds longer each time.
const children = [];
const start = (args, options) => { const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit", ...options }); children.push(child); return child; };
const run = (script) => new Promise((done, fail) => start([HARDHAT, "run", script, "--network", "localhost"]).on("exit", (code) => (code ? fail(new Error(`${script} stopped with code ${code}.`)) : done())));
const stop = (code = 0) => { children.forEach((child) => child.kill()); process.exitCode = code; };

async function chainAnswers() {
  try {
    return (await fetch("http://127.0.0.1:8545", { method: "POST", headers: { "content-type": "application/json" }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' })).ok;
  } catch { return false; }
}

async function main() {
  if (![HARDHAT, VITE].every(fs.existsSync)) throw new Error("Some packages are missing. Run `npm run setup` first.");
  if (await chainAnswers()) throw new Error("A local chain is already running on port 8545. Stop it first, for example with Ctrl+C in the window where it runs.");

  console.log("Starting a local chain…");
  const chain = start([HARDHAT, "node"], { stdio: "ignore" });
  for (let tries = 0; !(await chainAnswers()); tries++) {
    if (tries > 150 || chain.exitCode !== null) throw new Error("The local chain did not start. Run `npm run chain` to see why.");
    await new Promise((r) => setTimeout(r, 200));
  }
  await run("scripts/deploy.js");
  await run("scripts/demo.js");

  console.log("Starting the app…");
  start([VITE], { cwd: app }).on("exit", () => stop());
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
main().catch((error) => { console.error(error.message); stop(1); });

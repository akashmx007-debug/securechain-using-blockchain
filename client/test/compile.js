// Runs once before the tests, so they always use the contract as it is now.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const HARDHAT = path.join(ROOT, "node_modules/hardhat/internal/cli/cli.js");

export default function setup() {
  if (!existsSync(HARDHAT)) throw new Error("The contract tools are not installed. Run `npm run setup` in the main folder first.");
  execFileSync(process.execPath, [HARDHAT, "compile", "--quiet"], { cwd: ROOT, stdio: "inherit" });
}

/**
 * Local setup routine: install dependencies, typecheck, and build the skill.
 * Safe to run repeatedly. Exits non-zero on any step failure.
 * Usage: node scripts/setup.js
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

function run(cmd, args, label) {
  console.log(`\n[${label}] ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) {
    console.error(`[${label}] failed with exit code ${res.status}`);
    process.exit(res.status ?? 1);
  }
}

console.log("Finance Consultant Skill - local setup");

if (!existsSync("node_modules")) {
  run(process.platform === "win32" ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund"], "install");
}
run("npx", ["tsc", "-p", "tsconfig.json", "--noEmit"], "typecheck");
run("npx", ["tsc", "-p", "tsconfig.json"], "build");
run("node", ["scripts/validate-skill.js"], "validate");

console.log("\nSetup complete. Try: node scripts/demo.js");

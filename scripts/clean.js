/**
 * Remove build artifacts and caches. Does NOT touch source or config.
 * Usage: node scripts/clean.js
 */
import { rmSync, existsSync } from "node:fs";

const targets = ["dist", "node_modules", "demo-err.txt"];
let removed = 0;
for (const t of targets) {
  if (existsSync(t)) {
    rmSync(t, { recursive: true, force: true });
    console.log(`removed ${t}`);
    removed++;
  }
}
if (removed === 0) console.log("nothing to clean");
console.log("clean done");

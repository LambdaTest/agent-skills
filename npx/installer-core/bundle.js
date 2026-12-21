// Copies a skill folder from the repository root, and the shared installer, into a package folder.
// Runs before npm pack and npm publish, so the copies are never edited by hand.
import { cpSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const core = fileURLToPath(new URL("./installer.js", import.meta.url));

export function bundle(packageRoot, skillNames) {
  const pkg = fileURLToPath(packageRoot);
  rmSync(join(pkg, "skills"), { recursive: true, force: true });
  rmSync(join(pkg, "lib"), { recursive: true, force: true });
  for (const name of skillNames) cpSync(join(repo, name), join(pkg, "skills", name), { recursive: true });
  cpSync(core, join(pkg, "lib", "installer.js"));
  console.error(`Bundled ${skillNames.join(", ")} and the installer into ${pkg}`);
}

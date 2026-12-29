import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const outDir = join(root, "dist-ipk");
const stage = join(outDir, "app");

if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, "appinfo.json"))) {
  console.error("Build the web app before packaging. Expected dist/index.html and dist/appinfo.json.");
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(dist, stage, { recursive: true });

const ares = join(root, "node_modules", ".bin", "ares-package");
const result = spawnSync(ares, ["--no-minify", stage, "-o", outDir], {
  stdio: "inherit",
  cwd: root,
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const ipk = readdirSync(outDir).find((name) => name.endsWith(".ipk"));
if (!ipk) {
  console.error("ares-package did not produce an .ipk file.");
  process.exit(1);
}

console.log(`Packaged ${join(outDir, ipk)}`);

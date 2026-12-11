#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  HOST_PATCH_SPECS,
  PLUGIN_DEST_REL_DIR,
  PLUGIN_FILES,
  stripPluginHooks,
} from "./patchHooks.mjs";

function printUsage() {
  console.log(`Usage:
  node scripts/remove.mjs <t3code-dir> [--dry-run]
`);
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const help = args.includes("-h") || args.includes("--help");
  const targetArg = args.find((arg) => !arg.startsWith("-"));

  if (help || !targetArg) {
    printUsage();
    process.exit(help ? 0 : 1);
  }

  const targetDir = path.resolve(targetArg);
  const destPluginDir = path.join(targetDir, PLUGIN_DEST_REL_DIR);
  if (!fs.existsSync(destPluginDir)) {
    throw new Error(
      `Not a valid t3code checkout (missing ${PLUGIN_DEST_REL_DIR}): ${targetDir}`,
    );
  }

  for (const spec of HOST_PATCH_SPECS) {
    const filePath = path.join(targetDir, spec.file);
    if (!fs.existsSync(filePath)) continue;
    const current = fs.readFileSync(filePath, "utf8");
    const next = stripPluginHooks(current);
    const changed = next !== current;
    if (!dryRun && changed) {
      fs.writeFileSync(filePath, next, "utf8");
    }
    console.log(`  ${dryRun ? "[dry-run] " : ""}${changed ? "revert" : "clean"} ${spec.file}`);
  }

  for (const file of PLUGIN_FILES) {
    const destPath = path.join(destPluginDir, file);
    if (!fs.existsSync(destPath)) continue;
    if (!dryRun) {
      fs.unlinkSync(destPath);
    }
    console.log(
      `  ${dryRun ? "[dry-run] " : ""}delete ${PLUGIN_DEST_REL_DIR}/${file}`,
    );
  }

  console.log(
    dryRun
      ? "\nDry run completed. No files were changed."
      : "\nRemoved t3code-bubble-screenshot cleanly.",
  );
}

try {
  main();
} catch (error) {
  console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyHostSpec,
  hasPluginHooks,
  HOST_PATCH_SPECS,
  PLUGIN_DEST_REL_DIR,
  PLUGIN_FILES,
} from "./patchHooks.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(REPO_ROOT, "src");

function printUsage() {
  console.log(`Usage:
  node scripts/apply.mjs <t3code-dir> [options]

Options:
  --check           Verify installation status without modifying files
  --dry-run         Preview changes without writing files
  --build           Run \`vp build\` in apps/web after applying
  --clone           Clone https://github.com/pingdotgg/t3code.git into <t3code-dir> first
  --tag <git-tag>   Checkout a specific upstream release tag when using --clone
  -h, --help        Show this help message
`);
}

function parseArgs(argv) {
  const options = {
    targetDir: null,
    check: false,
    dryRun: false,
    build: false,
    clone: false,
    tag: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--check") options.check = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--build") options.build = true;
    else if (arg === "--clone") options.clone = true;
    else if (arg === "--tag") {
      options.tag = argv[i + 1] ?? null;
      i += 1;
    } else if (!arg.startsWith("-") && options.targetDir === null) {
      options.targetDir = arg;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function runCommand(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${command} ${args.join(" ")}`);
  }
}

function ensureCloned(targetDir, tag) {
  if (fs.existsSync(targetDir)) {
    throw new Error(`Target directory already exists: ${targetDir}`);
  }
  const cloneArgs = ["clone", "--depth", "1"];
  if (tag) cloneArgs.push("--branch", tag);
  cloneArgs.push("https://github.com/pingdotgg/t3code.git", targetDir);
  console.log(`Cloning pingdotgg/t3code${tag ? ` (${tag})` : ""} into ${targetDir}...`);
  runCommand("git", cloneArgs, process.cwd());
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help || !options.targetDir) {
    printUsage();
    process.exit(options.help ? 0 : 1);
  }

  const targetDir = path.resolve(options.targetDir);
  if (options.clone) {
    ensureCloned(targetDir, options.tag);
  }

  const destPluginDir = path.join(targetDir, PLUGIN_DEST_REL_DIR);
  if (!fs.existsSync(destPluginDir)) {
    throw new Error(
      `Not a valid t3code checkout (missing ${PLUGIN_DEST_REL_DIR}): ${targetDir}`,
    );
  }

  if (options.check) {
    let allInstalled = true;
    for (const file of PLUGIN_FILES) {
      const destPath = path.join(destPluginDir, file);
      const exists = fs.existsSync(destPath);
      const same =
        exists &&
        fs.readFileSync(destPath, "utf8") === fs.readFileSync(path.join(SRC_DIR, file), "utf8");
      console.log(`  ${same ? "✓" : exists ? "~" : "✗"} ${PLUGIN_DEST_REL_DIR}/${file}`);
      if (!same) allInstalled = false;
    }
    for (const spec of HOST_PATCH_SPECS) {
      const filePath = path.join(targetDir, spec.file);
      const content = fs.readFileSync(filePath, "utf8");
      const patched = hasPluginHooks(content);
      console.log(`  ${patched ? "✓" : "✗"} ${spec.file}`);
      if (!patched) allInstalled = false;
    }
    process.exit(allInstalled ? 0 : 1);
  }

  // Validate all host patches in memory before writing anything.
  const plannedHostWrites = HOST_PATCH_SPECS.map((spec) => {
    const filePath = path.join(targetDir, spec.file);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing host file: ${spec.file}`);
    }
    const current = fs.readFileSync(filePath, "utf8");
    const next = applyHostSpec(current, spec);
    return { relPath: spec.file, filePath, changed: next !== current, next };
  });

  for (const file of PLUGIN_FILES) {
    const srcPath = path.join(SRC_DIR, file);
    const destPath = path.join(destPluginDir, file);
    const next = fs.readFileSync(srcPath, "utf8");
    const changed = !fs.existsSync(destPath) || fs.readFileSync(destPath, "utf8") !== next;
    if (!options.dryRun && changed) {
      fs.writeFileSync(destPath, next, "utf8");
    }
    console.log(
      `  ${options.dryRun ? "[dry-run] " : ""}${changed ? "write" : "unchanged"} ${PLUGIN_DEST_REL_DIR}/${file}`,
    );
  }

  for (const write of plannedHostWrites) {
    if (!options.dryRun && write.changed) {
      fs.writeFileSync(write.filePath, write.next, "utf8");
    }
    console.log(
      `  ${options.dryRun ? "[dry-run] " : ""}${write.changed ? "patch" : "unchanged"} ${write.relPath}`,
    );
  }

  if (options.dryRun) {
    console.log("\nDry run completed. No files were written.");
    return;
  }

  console.log("\nApplied t3code-bubble-screenshot successfully.");

  if (options.build) {
    const webDir = path.join(targetDir, "apps/web");
    if (!fs.existsSync(path.join(targetDir, "node_modules"))) {
      console.log("\nInstalling dependencies with `vp i`...");
      runCommand("vp", ["i"], targetDir);
    }
    console.log("\nBuilding custom frontend with `vp build`...");
    runCommand("vp", ["build"], webDir);
    const distDir = path.join(webDir, "dist");
    console.log(`\nBuild ready: ${distDir}`);
    console.log("In T3 Code Desktop: View → Use Custom Frontend… → select the dist folder above.");
  } else {
    console.log(`\nNext step: build apps/web and point T3 Code Desktop to apps/web/dist:`);
    console.log(`  cd "${path.join(targetDir, "apps/web")}" && vp build`);
  }
}

try {
  main();
} catch (error) {
  console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

// Regenerates the extension's skills and subagents from pstack in cursor/plugins,
// and gives the package pstack's version.
//
//   node scripts/sync.ts               Sync from `main` and update pstack.lock.json.
//   node scripts/sync.ts --ref <ref>   Sync from a branch, tag, or commit.
//   node scripts/sync.ts --check       Fail when the committed files differ from a fresh render of the locked commit.

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { parseArgs } from "node:util";
import { GENERATED_ROOTS, render, type Tree, type TreeFile } from "./render.ts";

const ROOT = join(import.meta.dirname, "..");
const LOCK_PATH = join(ROOT, "pstack.lock.json");
const ADAPTER_PATH = join(ROOT, "extension/instructions.md");
const REPOSITORY = "https://github.com/cursor/plugins.git";
const PSTACK = "pstack";
// The package takes pstack's version, so a sync that brings a new pstack version releases it:
// the Publish workflow publishes whatever version package.json has when npm lacks it.
const VERSIONED_FILES = ["package.json", "package-lock.json"] as const;
// The Publish workflow publishes under the `latest` tag, which npm refuses for a prerelease.
const RELEASE_VERSION = /^\d+\.\d+\.\d+$/;

interface Lock {
  /** The last cursor/plugins commit that changed `pstack/`. */
  readonly commit: string;
  /** The git tree of `pstack/` at `commit`. */
  readonly tree: string;
  /** The version in pstack's `plugin.json`. */
  readonly version: string;
}

function readLock(): Lock | undefined {
  if (!existsSync(LOCK_PATH)) return undefined;
  const lock: unknown = JSON.parse(readFileSync(LOCK_PATH, "utf8"));
  if (typeof lock !== "object" || lock === null) throw new Error("pstack.lock.json is not an object");
  const { commit, tree, version } = lock as Record<string, unknown>;
  if (typeof commit !== "string" || typeof tree !== "string" || typeof version !== "string") {
    throw new Error("pstack.lock.json needs the strings `commit`, `tree`, and `version`");
  }
  return { commit, tree, version };
}

function readTree(root: string): Map<string, TreeFile> {
  const tree = new Map<string, TreeFile>();
  if (!existsSync(root)) return tree;
  for (const name of readdirSync(root, { recursive: true, encoding: "utf8" }).sort()) {
    const parts = name.split(sep);
    if (parts.includes("node_modules") || parts.includes(".DS_Store")) continue;
    const stat = statSync(join(root, name));
    if (!stat.isFile()) continue;
    tree.set(parts.join("/"), { bytes: readFileSync(join(root, name)), executable: (stat.mode & 0o111) !== 0 });
  }
  return tree;
}

// Fetches the history of `ref` and the blobs under pstack/ into `dir`, then checks out the last commit that
// changed pstack/. cursor/plugins holds many other plugins, and a commit to one of them must not change the lock.
function fetchUpstream(dir: string, ref: string): { commit: string; tree: string } {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("remote", "add", "origin", REPOSITORY);
  git("sparse-checkout", "set", PSTACK);
  git("fetch", "--quiet", "--filter=blob:none", "origin", ref);
  const commit = git("log", "-1", "--format=%H", "FETCH_HEAD", "--", PSTACK);
  if (commit === "") throw new Error(`${ref} has no commit that changed ${PSTACK}/`);
  git("checkout", "--quiet", commit);
  return { commit, tree: git("rev-parse", `${commit}:${PSTACK}`) };
}

// Returns `path` with `version` as the version of the package. package-lock.json holds the version twice.
function withVersion(path: string, version: string): TreeFile {
  const json = JSON.parse(readFileSync(join(ROOT, path), "utf8")) as {
    version?: string;
    packages?: Record<string, { version?: string }>;
  };
  json.version = version;
  const root = json.packages?.[""];
  if (root) root.version = version;
  return { bytes: Buffer.from(`${JSON.stringify(json, null, 2)}\n`), executable: false };
}

function readGenerated(): Tree {
  const tree = new Map<string, TreeFile>();
  for (const root of GENERATED_ROOTS) {
    for (const [path, file] of readTree(join(ROOT, root))) tree.set(`${root}/${path}`, file);
  }
  for (const path of VERSIONED_FILES) tree.set(path, { bytes: readFileSync(join(ROOT, path)), executable: false });
  return tree;
}

function writeGenerated(tree: Tree): void {
  for (const root of GENERATED_ROOTS) rmSync(join(ROOT, root), { recursive: true, force: true });
  for (const [path, { bytes, executable }] of tree) {
    const target = join(ROOT, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    chmodSync(target, executable ? 0o755 : 0o644);
  }
}

function drift(want: Tree, have: Tree): string[] {
  return [...new Set([...want.keys(), ...have.keys()])].sort().filter((path) => {
    const [wanted, found] = [want.get(path), have.get(path)];
    return !wanted || !found || !wanted.bytes.equals(found.bytes) || wanted.executable !== found.executable;
  });
}

function main(): void {
  const { values } = parseArgs({ options: { check: { type: "boolean", default: false }, ref: { type: "string" } } });
  if (values.check && values.ref !== undefined) throw new Error("--check renders the commit in pstack.lock.json, so it takes no --ref");
  const locked = values.check ? readLock() : undefined;
  if (values.check && !locked) throw new Error("pstack.lock.json is missing. Run `npm run sync` first.");

  const dir = mkdtempSync(join(tmpdir(), "pstack-"));
  try {
    const fetched = fetchUpstream(dir, locked?.commit ?? values.ref ?? "main");
    const files = readTree(join(dir, PSTACK));
    const plugin: unknown = JSON.parse(files.get("plugin.json")?.bytes.toString("utf8") ?? "null");
    const version = (plugin as { version?: unknown } | null)?.version;
    if (typeof version !== "string" || !RELEASE_VERSION.test(version)) {
      throw new Error(`${PSTACK}/plugin.json has version ${JSON.stringify(version)}, which is not a release version such as 1.2.3`);
    }
    const lock: Lock = { ...fetched, version };

    const rendered = new Map(render({ files, commit: lock.commit }, readFileSync(ADAPTER_PATH, "utf8")));
    const count = (file: RegExp) => [...rendered.keys()].filter((path) => file.test(path)).length;
    const summary = `pstack ${version} at ${lock.commit.slice(0, 12)}: ${count(/^extension\/skills\/[^/]+\/SKILL\.md$/)} skills, ${count(/^extension\/subagents\/[^/]+\/agent\.ts$/)} subagents`;
    for (const path of VERSIONED_FILES) rendered.set(path, withVersion(path, version));

    if (locked) {
      if (lock.commit !== locked.commit || lock.tree !== locked.tree || lock.version !== locked.version) {
        throw new Error(`pstack.lock.json does not match cursor/plugins at ${locked.commit}. The lock should be ${JSON.stringify(lock)}`);
      }
      const drifted = drift(rendered, readGenerated());
      for (const path of drifted.slice(0, 20)) console.log(path);
      if (drifted.length > 0) {
        console.log(`${drifted.length} generated files are out of date. Run \`npm run sync -- --ref ${locked.commit}\` and commit the result.`);
        process.exitCode = 1;
        return;
      }
      console.log(`Up to date with ${summary}.`);
      return;
    }

    writeGenerated(rendered);
    writeFileSync(LOCK_PATH, `${JSON.stringify(lock, null, 2)}\n`);
    console.log(`Synced ${summary}.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main();

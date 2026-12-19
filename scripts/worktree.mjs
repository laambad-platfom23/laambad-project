#!/usr/bin/env node
/**
 * One worktree per ticket, set up and taken down the same way every time.
 *
 *   npm run worktree -- add <id> <branch>   new branch from origin/main in ../laambad-<id>, its node_modules a
 *                                           junction to the main checkout's, and its own test database
 *   npm run worktree -- remove <id>         the junction first (so git never empties the shared node_modules),
 *                                           then the test database, the worktree and the merged local branch
 *
 * Run it from any checkout of this repository. `remove` refuses a worktree with uncommitted changes. The
 * remote branch is left alone: delete it with `git push origin --delete <branch>` once the PR is merged.
 */
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, rmdirSync, symlinkSync, unlinkSync } from "node:fs";
import path from "node:path";
import { worktreePlan } from "./worktree-plan.mjs";

const CONTAINER = process.env.TEST_DB_CONTAINER || "laambad-test-db";

function fail(msg) {
  console.error(`[worktree] STOPPED: ${msg}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: "utf8", shell: false, ...opts });
}

function git(args, opts = {}) {
  const r = run("git", args, opts);
  if (r.status !== 0 && !opts.allowFail) fail(`git ${args.join(" ")}: ${(r.stderr || r.stdout).trim()}`);
  return r;
}

/** The main checkout: the first entry of `git worktree list`. */
function mainCheckout() {
  const first = git(["worktree", "list", "--porcelain"]).stdout.split("\n").find((l) => l.startsWith("worktree "));
  if (!first) fail("not inside a git checkout");
  return path.resolve(first.slice("worktree ".length).trim());
}

function isRegistered(dir) {
  const listed = git(["worktree", "list", "--porcelain"]).stdout.split("\n").filter((l) => l.startsWith("worktree "));
  return listed.some((l) => path.resolve(l.slice("worktree ".length).trim()) === path.resolve(dir));
}

function add(id, branch) {
  if (!branch) fail("usage: npm run worktree -- add <id> <branch>");
  const main = mainCheckout();
  const { dir, testDatabase } = worktreePlan(main, id);
  if (existsSync(dir)) fail(`${dir} already exists`);
  git(["-C", main, "fetch", "--quiet", "origin"]);
  git(["-C", main, "worktree", "add", "--quiet", dir, "-b", branch, "origin/main"]);
  git(["-C", dir, "branch", "--unset-upstream"], { allowFail: true });
  symlinkSync(path.join(main, "node_modules"), path.join(dir, "node_modules"), "junction");
  console.log(`[worktree] ${dir} on ${branch}; node_modules -> ${path.join(main, "node_modules")}`);
  const db = run(process.execPath, [path.join(dir, "scripts", "test-db.mjs")], { cwd: dir, stdio: "inherit" });
  if (db.status !== 0) console.warn(`[worktree] the test database ${testDatabase} was not made: run \`npm run test:db\` in ${dir}`);
  console.log(`[worktree] ready. A schema change there? Its \`npx prisma generate\` replaces the shared client: run it again in ${main} afterwards.`);
}

function remove(id) {
  const main = mainCheckout();
  const { dir, testDatabase } = worktreePlan(main, id);
  const registered = isRegistered(dir);
  if (!registered && !existsSync(dir)) fail(`no worktree at ${dir}`);

  let branch = "";
  if (registered && existsSync(dir)) {
    const dirty = git(["-C", dir, "status", "--porcelain"]).stdout.trim();
    if (dirty) fail(`${dir} has uncommitted changes; commit or discard them first:\n${dirty}`);
    branch = git(["-C", dir, "branch", "--show-current"]).stdout.trim();
  }

  // 1. the junction, never what it points at
  const nm = path.join(dir, "node_modules");
  if (existsSync(nm) || isLink(nm)) {
    if (isLink(nm)) {
      unlinkSync(nm);
      console.log("[worktree] node_modules junction removed");
    } else {
      console.log("[worktree] node_modules is the worktree's own install: removed with the worktree");
    }
  }

  // 2. the test database (named from safe characters only, see worktree-plan.mjs)
  const drop = run("docker", ["exec", CONTAINER, "sh", "-c", `psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS ${testDatabase} WITH (FORCE)"`]);
  if (drop.status === 0) console.log(`[worktree] test database ${testDatabase} dropped`);
  else console.warn(`[worktree] test database ${testDatabase} not dropped (is Docker running?): ${(drop.stderr || "").trim()}`);

  // 3. the worktree
  if (registered) {
    const r = git(["-C", main, "worktree", "remove", dir], { allowFail: true });
    if (r.status !== 0 && isRegistered(dir)) fail(`git worktree remove: ${r.stderr.trim()}`);
  }
  if (existsSync(dir)) {
    if (readdirSync(dir).length === 0) rmdirSync(dir);
    else fail(`${dir} is still there (a file in it is open: close editors and terminals there, then run remove again)`);
  }
  console.log(`[worktree] ${dir} removed`);

  // 4. the local branch, only once merged (git branch -d refuses otherwise)
  if (branch) {
    const b = git(["-C", main, "branch", "-d", branch], { allowFail: true });
    if (b.status === 0) console.log(`[worktree] local branch ${branch} deleted`);
    else console.warn(`[worktree] local branch ${branch} kept: ${b.stderr.trim()}`);
  }
}

function isLink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

const [cmd, id, branch] = process.argv.slice(2);
if (cmd === "add") add(id ?? "", branch);
else if (cmd === "remove") remove(id ?? "");
else fail("usage: npm run worktree -- add <id> <branch> | remove <id>");

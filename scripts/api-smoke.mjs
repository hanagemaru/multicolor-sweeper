import { mkdirSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const persistDir = ".wrangler/api-test";
const port = 8789;
const baseUrl = `http://127.0.0.1:${port}`;

function run(args) {
  const result = spawnSync(npx, args, { stdio: "inherit", env: { ...process.env, NO_COLOR: "1" } });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Wrangler dev server did not start");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function stopWorker(worker) {
  if (worker.exitCode !== null || !worker.pid) return;

  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(worker.pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }

  const exited = once(worker, "exit").catch(() => undefined);
  try {
    process.kill(-worker.pid, "SIGTERM");
  } catch {
    worker.kill("SIGTERM");
  }

  await Promise.race([
    exited,
    new Promise((resolve) => setTimeout(resolve, 2000))
  ]);

  if (worker.exitCode === null) {
    try {
      process.kill(-worker.pid, "SIGKILL");
    } catch {}
  }
}

rmSync(persistDir, { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
run(["wrangler", "d1", "migrations", "apply", "multicolor-sweeper-ranking", "--local", `--persist-to=${persistDir}`]);
run(["wrangler", "d1", "execute", "multicolor-sweeper-ranking", "--local", `--persist-to=${persistDir}`, "--file", "scripts/api-seed.sql"]);

const worker = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "dev", "--local", "--port", String(port), `--persist-to=${persistDir}`], {
  stdio: ["ignore", "pipe", "pipe"],
  detached: process.platform !== "win32",
  env: { ...process.env, NO_COLOR: "1" }
});
let logs = "";
worker.stdout.on("data", (chunk) => { logs += chunk.toString(); });
worker.stderr.on("data", (chunk) => { logs += chunk.toString(); });

try {
  await waitForServer();

  const health = await fetch(`${baseUrl}/api/health`);
  assert(health.status === 200, "health endpoint failed");

  const ranking20 = await fetch(`${baseUrl}/api/rankings?mineCount=20&limit=50`);
  assert(ranking20.status === 200, "20-bomb ranking failed");
  const ranking20Body = await ranking20.json();
  assert(JSON.stringify(ranking20Body.entries.map((entry) => entry.timeMs)) === JSON.stringify([10000, 11000, 12000]), "ranking order is wrong");
  assert(JSON.stringify(ranking20Body.entries.map((entry) => entry.colorCount)) === JSON.stringify([4, 3, 3]), "3/4-color mixing is wrong");

  for (const mineCount of [15, 25]) {
    const response = await fetch(`${baseUrl}/api/rankings?mineCount=${mineCount}&limit=50`);
    const body = await response.json();
    assert(response.status === 200 && body.entries.length === 1, `${mineCount}-bomb ranking failed`);
  }

  const auth = { Authorization: `Bearer p-self.${"a".repeat(64)}` };
  const ownRanking = await fetch(`${baseUrl}/api/rankings?mineCount=20&limit=50`, { headers: auth });
  const ownBody = await ownRanking.json();
  assert(ownRanking.status === 200, "authenticated ranking failed");
  assert(ownBody.yourRank === 2, "own rank is wrong");
  assert(ownBody.entries.some((entry) => entry.playerId === "p-self" && entry.isPlayer), "player row was not marked");

  for (const [colorCount, expected] of [[3, [11000, 12000]], [4, [10000]]]) {
    const result = await fetch(`${baseUrl}/api/rankings?mineCount=20&colorCount=${colorCount}&limit=1`, { headers: auth });
    const body = await result.json();
    assert(result.status === 200, "color ranking failed");
    assert(body.entries.every((entry) => entry.colorCount === colorCount), "wrong color included");
    assert(body.entries[0]?.timeMs === expected[0] && body.entries[0]?.rank === 1, "color-specific ranking order is wrong");
    assert(body.yourRank === (colorCount === 3 ? 1 : null), "own color rank is wrong");
    assert(colorCount === 3 ? body.yourBest?.colorCount === 3 : body.yourBest === null, "own color best is wrong");
  }
  const invalidColor = await fetch(`${baseUrl}/api/rankings?mineCount=20&colorCount=2`);
  assert(invalidColor.status === 400, "invalid color filter was not rejected");

  const rename = await fetch(`${baseUrl}/api/player`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: "SELF2" })
  });
  assert(rename.status === 200, "name update failed");
  const renamedRanking = await fetch(`${baseUrl}/api/rankings?mineCount=20&limit=50`);
  const renamedBody = await renamedRanking.json();
  assert(renamedBody.entries.some((entry) => entry.playerId === "p-self" && entry.name === "SELF2"), "renamed player not reflected");

  const badCategory = await fetch(`${baseUrl}/api/rankings?mineCount=30`);
  assert(badCategory.status === 400, "invalid ranking category was not rejected");

  const unauthenticatedSubmit = await fetch(`${baseUrl}/api/records`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  assert(unauthenticatedSubmit.status === 401, "unauthenticated submit was not rejected");

  const invalidSubmit = await fetch(`${baseUrl}/api/records`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ mineCount: 30 })
  });
  assert(invalidSubmit.status === 400, "invalid submit values were not rejected");

  console.log("Ranking API smoke test passed");
} catch (error) {
  console.error(error);
  console.error(logs);
  process.exitCode = 1;
} finally {
  await stopWorker(worker);
}

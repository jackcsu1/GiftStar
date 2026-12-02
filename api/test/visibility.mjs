// Local visibility checks for name drawings and own-list claims.
// Uses a throwaway D1 directory and a temporary wrangler dev server.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const persist = mkdtempSync(path.join(tmpdir(), "giftstar-"));
const extraDirs = [persist];
const port = 8791;
const base = `http://127.0.0.1:${port}`;
const family = "local-family";
const adminPass = "local-admin";

const devVars = `FAMILY_PASSCODE=${family}
ADMIN_PASSCODE=${adminPass}
`;
writeFileSync(path.join(root, ".dev.vars"), devVars);

function run(args, { allowFail = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", ["wrangler", ...args], {
      cwd: root,
      env: { ...process.env, CI: "1" },
    });
    let out = "";
    child.stdout.on("data", (b) => (out += b));
    child.stderr.on("data", (b) => (out += b));
    child.on("close", (code) => {
      if (code !== 0 && !allowFail) reject(new Error(`wrangler ${args.join(" ")} failed (${code})\n${out}`));
      else resolve({ code, out });
    });
  });
}

function sqlFile(name, sql) {
  const file = path.join(persist, name);
  writeFileSync(file, sql);
  return file;
}

async function query(command) {
  const { out } = await run(["d1", "execute", "giftstar", "--local", "--persist-to", persist, "--json", "--command", command]);
  const start = out.indexOf("[");
  const parsed = JSON.parse(out.slice(start));
  return parsed[0].results;
}

let dev;
let devLog = "";
function stopDev() {
  if (!dev || dev.killed) return;
  try {
    process.kill(-dev.pid, "SIGKILL");
  } catch {
    dev.kill("SIGKILL");
  }
}
async function startDev() {
  devLog = "";
  dev = spawn(
    "npx",
    ["wrangler", "dev", "--port", String(port), "--persist-to", persist, "--show-interactive-dev-session", "false", "--var", `FAMILY_PASSCODE:${family}`, "--var", `ADMIN_PASSCODE:${adminPass}`],
    { cwd: root, env: { ...process.env, CI: "1" }, detached: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`wrangler dev did not start\n${devLog}`)), 40000);
    const onData = (b) => {
      devLog += b;
      if (/Ready on|\[wrangler:info\] Ready/.test(devLog)) {
        clearTimeout(timer);
        resolve();
      }
    };
    dev.stdout.on("data", onData);
    dev.stderr.on("data", onData);
    dev.on("close", (code) => {
      clearTimeout(timer);
      reject(new Error(`wrangler dev exited ${code}\n${devLog}`));
    });
  });
}

async function api(method, pathname, { token, person, admin, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (person) headers["X-Person"] = person;
  if (admin) headers["X-Admin"] = adminPass;
  const res = await fetch(`${base}/api${pathname}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status >= 500) console.error(devLog.slice(-4000));
  return { status: res.status, data };
}

async function signIn(personId) {
  const res = await api("POST", "/pick", { body: { passcode: family, personId } });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data.token;
}

try {
  await run(["d1", "migrations", "apply", "giftstar", "--local", "--persist-to", persist]);
  const people = sqlFile(
    "people.sql",
    `INSERT INTO people (id, name, household, is_kid, sort, in_drawing) VALUES
      ('chelsea', 'Chelsea', 'Hodge', 0, 1, 0),
      ('allison', 'Allison', 'Wittern', 0, 2, 0),
      ('britt', 'Britt', 'Hodge', 0, 3, 0),
      ('matt', 'Matt', 'Wittern', 0, 4, 1),
      ('roger', 'Grandpa Roger', 'Wittern', 0, 5, 0),
      ('kaley', 'Kaley', 'Hodge', 0, 6, 1),
      ('evan', 'Evan', 'Wittern', 1, 7, 0);
     INSERT INTO assignments (occasion, giver_id, recipient_id) VALUES ('christmas-2026', 'matt', 'kaley');`,
  );
  await run(["d1", "execute", "giftstar", "--local", "--persist-to", persist, "--file", people]);
  await run(["d1", "execute", "giftstar", "--local", "--persist-to", persist, "--file", path.join(root, "migrations/0009_name_drawing.sql")]);

  const pairs = await query(
    "SELECT g.name AS giver, r.name AS recipient FROM draw_assignments a JOIN people g ON g.id = a.giver_id JOIN people r ON r.id = a.recipient_id WHERE a.draw_id = 'christmas-2026-names' ORDER BY g.name",
  );
  assert.deepEqual(
    pairs.map((p) => `${p.giver}->${p.recipient}`),
    ["Allison->Britt", "Britt->Matt", "Chelsea->Allison", "Grandpa Roger->Chelsea", "Matt->Grandpa Roger"],
  );
  const excluded = await query("SELECT person_a, person_b FROM draw_exclusions WHERE draw_id = 'christmas-2026-names' ORDER BY person_a");
  assert.deepEqual(excluded, [
    { person_a: "allison", person_b: "matt" },
    { person_a: "britt", person_b: "chelsea" },
  ]);

  const badPersist = mkdtempSync(path.join(tmpdir(), "giftstar-bad-"));
  extraDirs.push(badPersist);
  await run(["d1", "migrations", "apply", "giftstar", "--local", "--persist-to", badPersist]);
  const badPeople = sqlFile(
    "bad-people.sql",
    `INSERT INTO people (id, name, household, is_kid, sort) VALUES
      ('chelsea', 'Chelsea', 'Hodge', 0, 1),
      ('allison', 'Allison', 'Wittern', 0, 2),
      ('britt', 'Britt', 'Hodge', 0, 3),
      ('matt', 'Matt', 'Wittern', 0, 4),
      ('roger', 'Roger', 'Wittern', 0, 5);`,
  );
  await run(["d1", "execute", "giftstar", "--local", "--persist-to", badPersist, "--file", badPeople]);
  const failed = await run(["d1", "execute", "giftstar", "--local", "--persist-to", badPersist, "--file", path.join(root, "migrations/0009_name_drawing.sql")], { allowFail: true });
  assert.notEqual(failed.code, 0, "a person named only Roger must not be treated as Grandpa Roger");
  const { out: badOut } = await run(["d1", "execute", "giftstar", "--local", "--persist-to", badPersist, "--json", "--command", "SELECT COUNT(*) AS n FROM draws"]);
  const badDraws = JSON.parse(badOut.slice(badOut.indexOf("[")))[0].results[0].n;
  assert.equal(badDraws, 0);

  await startDev();

  const tokens = {};
  for (const id of ["chelsea", "allison", "britt", "matt", "roger", "kaley", "evan"]) tokens[id] = await signIn(id);

  const anon = await api("GET", "/home");
  assert.equal(anon.status, 401);
  assert.equal(JSON.stringify(anon.data).includes("Allison"), false);

  const noAdmin = await api("GET", "/admin/draws", { token: tokens.matt, person: "matt" });
  assert.equal(noAdmin.status, 403);
  assert.equal(JSON.stringify(noAdmin.data).includes("giver_id"), false);

  const spoof = await api("GET", "/home", { token: tokens.chelsea, person: "matt" });
  assert.equal(spoof.status, 401);

  const expectRecipient = {
    chelsea: "Allison",
    allison: "Britt",
    britt: "Matt",
    matt: "Grandpa Roger",
    roger: "Chelsea",
  };
  for (const [id, recipient] of Object.entries(expectRecipient)) {
    const home = await api("GET", "/home", { token: tokens[id], person: id });
    assert.equal(home.status, 200, JSON.stringify(home.data));
    assert.equal(home.data.my_draws.length, 1, id);
    assert.equal(home.data.my_draws[0].recipient.name, recipient);
    assert.equal(home.data.my_draws[0].name, "Christmas 2026");
    assert.equal(JSON.stringify(home.data.my_draws).includes("giver"), false);
    const others = Object.values(expectRecipient).filter((name) => name !== recipient);
    for (const name of others) assert.equal(home.data.my_draws.some((d) => d.recipient.name === name), false);
  }

  const matt = await api("GET", "/home", { token: tokens.matt, person: "matt" });
  assert.equal(matt.data.assignment.name, "Kaley");
  assert.equal(matt.data.assignment.household, "Hodge");
  assert.equal(matt.data.my_draws[0].recipient.name, "Grandpa Roger");
  assert.equal(matt.data.my_draws[0].recipient.household, "Wittern");

  const evan = await api("GET", "/home", { token: tokens.evan, person: "evan" });
  assert.equal(evan.data.assignment, null);
  assert.deepEqual(evan.data.my_draws, []);

  const chelseaHome = await api("GET", "/home", { token: tokens.chelsea, person: "chelsea" });
  assert.equal(chelseaHome.data.assignment, null);

  const admin = await api("GET", "/admin/draws", { admin: true });
  assert.equal(admin.status, 200);
  assert.equal(admin.data.draws[0].assignments.length, 5);

  const invalid = await api("PUT", "/admin/draws", {
    admin: true,
    body: {
      id: "christmas-2026-names",
      name: "Christmas 2026",
      assignments: [
        { giver_id: "chelsea", recipient_id: "britt" },
        { giver_id: "britt", recipient_id: "allison" },
        { giver_id: "allison", recipient_id: "roger" },
        { giver_id: "roger", recipient_id: "matt" },
        { giver_id: "matt", recipient_id: "chelsea" },
      ],
      exclusions: [
        { person_a: "chelsea", person_b: "britt" },
        { person_a: "allison", person_b: "matt" },
      ],
    },
  });
  assert.equal(invalid.status, 400);
  assert.match(invalid.data.error, /can't draw each other/);
  const still = await query("SELECT recipient_id FROM draw_assignments WHERE draw_id = 'christmas-2026-names' AND giver_id = 'chelsea'");
  assert.equal(still[0].recipient_id, "allison");

  const selfDraw = await api("PUT", "/admin/draws", {
    admin: true,
    body: { name: "Bad", assignments: [{ giver_id: "matt", recipient_id: "matt" }, { giver_id: "kaley", recipient_id: "roger" }], exclusions: [] },
  });
  assert.equal(selfDraw.status, 400);

  const created = await api("POST", "/items", { token: tokens.matt, person: "matt", body: { title: "Sled", priority: 1, qty: 1 } });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const itemId = created.data.id;
  const claim = await api("POST", `/items/${itemId}/claim`, { token: tokens.chelsea, person: "chelsea", body: { status: "reserved" } });
  assert.equal(claim.status, 200, JSON.stringify(claim.data));
  const idea = await api("POST", "/ideas", { token: tokens.chelsea, person: "chelsea", body: { targetId: "matt", title: "Wool socks" } });
  assert.equal(idea.status, 200, JSON.stringify(idea.data));
  const question = await api("POST", "/questions", { token: tokens.chelsea, person: "chelsea", body: { targetId: "matt", question: "What size?" } });
  assert.equal(question.status, 200);
  const group = await api("POST", `/items/${itemId}/group`, { token: tokens.chelsea, person: "chelsea", body: { total_cents: 2000, note: "Venmo me" } });
  assert.equal(group.status, 200, JSON.stringify(group.data));

  const own = await api("GET", "/people/matt", { token: tokens.matt, person: "matt" });
  assert.equal(own.status, 200);
  assert.equal(own.data.isMe, true);
  assert.equal(own.data.ideas, undefined);
  const ownJson = JSON.stringify(own.data);
  assert.equal(ownJson.includes("claimer"), false);
  assert.equal(ownJson.includes("reserved"), false);
  assert.equal(ownJson.includes("bought"), false);
  assert.equal(ownJson.includes("suggested_by"), false);
  assert.equal(ownJson.includes("asker"), false);
  assert.equal(ownJson.includes("Wool socks"), false);
  assert.equal(ownJson.includes("Venmo"), false);
  assert.equal(own.data.items.some((item) => item.claims || item.group), false);

  const theirs = await api("GET", "/people/matt", { token: tokens.chelsea, person: "chelsea" });
  assert.equal(theirs.data.isMe, false);
  assert.equal(theirs.data.items[0].claims.length, 1);
  assert.equal(theirs.data.items[0].claims[0].status, "reserved");
  assert.equal(theirs.data.ideas.length, 1);
  assert.equal(theirs.data.items[0].group.note, "Venmo me");

  const ownClaim = await api("POST", `/items/${itemId}/claim`, { token: tokens.matt, person: "matt", body: { status: "bought" } });
  assert.equal(ownClaim.status, 403);

  console.log("visibility checks passed");
} finally {
  stopDev();
  for (const dir of extraDirs) rmSync(dir, { recursive: true, force: true });
}

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await fn();
    if (value) return value;
    await sleep(100);
  }
  throw new Error("waitFor timeout");
}

test("本地 HTTP 后端：鉴权、咒语 CRUD、配置与插入队列", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-spells-http-"));
  const portFile = path.join(dir, "port.json");
  const child = spawn(process.execPath, ["sidecars/spells-drawer/server.mjs"], {
    cwd: ROOT_DIR,
    env: { ...process.env, AGY_SPELLS_HOME: dir, AGY_SPELLS_PORT: "0", AGY_SPELLS_PORT_FILE: portFile },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += String(d); });

  try {
    const config = await waitFor(() => {
      try {
        const data = JSON.parse(fs.readFileSync(portFile, "utf8"));
        return data.token && data.port > 0 ? data : null;
      } catch {
        return null;
      }
    });
    const base = `http://127.0.0.1:${config.port}`;
    const headers = {
      "Content-Type": "application/json",
      "X-Agy-Spells-Token": config.token,
    };

    const status = await (await fetch(base + "/api/status")).json();
    assert.equal(status.ok, true);
    assert.equal(status.service, "agy-spells");

    const denied = await fetch(base + "/api/spells");
    assert.equal(denied.status, 401);

    const preflight = await fetch(base + "/api/spells", { method: "OPTIONS" });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
    assert.match(preflight.headers.get("access-control-allow-headers") || "", /X-Agy-Spells-Token/);

    const listed = await (await fetch(base + "/api/spells?limit=100", { headers })).json();
    assert.equal(listed.ok, true);
    assert.ok(listed.spells.some((s) => s.name === "只改这处"));

    const added = await (await fetch(base + "/api/spells", {
      method: "POST", headers, body: JSON.stringify({ name: "T", trigger: "tt", text: "临时咒语" }),
    })).json();
    assert.equal(added.ok, true);
    assert.equal(added.spell.text, "临时咒语");

    const searched = await (await fetch(base + "/api/spells?q=tt", { headers })).json();
    assert.equal(searched.spells[0].id, added.spell.id);

    const updated = await (await fetch(base + "/api/spells/" + added.spell.id, {
      method: "PUT", headers, body: JSON.stringify({ text: "已更新" }),
    })).json();
    assert.equal(updated.spell.text, "已更新");

    const cfg = await (await fetch(base + "/api/config", {
      method: "PUT", headers, body: JSON.stringify({ prefix: "::", maxResults: 5 }),
    })).json();
    assert.equal(cfg.settings.prefix, "::");
    assert.equal(cfg.settings.maxResults, 5);

    const inserted = await (await fetch(base + "/api/inserts", {
      method: "POST", headers, body: JSON.stringify({ text: "MCP 上屏", source: "mcp" }),
    })).json();
    assert.equal(inserted.insert.seq, 1);
    assert.equal(inserted.insert.send, false);

    const queuedSend = await (await fetch(base + "/api/inserts", {
      method: "POST", headers, body: JSON.stringify({ text: "面板发送", source: "panel", send: true }),
    })).json();
    assert.equal(queuedSend.insert.seq, 2);
    assert.equal(queuedSend.insert.send, true);

    const queuedStrFalse = await (await fetch(base + "/api/inserts", {
      method: "POST", headers, body: JSON.stringify({ text: "不发送", source: "panel", send: "false" }),
    })).json();
    assert.equal(queuedStrFalse.insert.send, false);

    const badUri = await fetch(base + "/api/spells/%E0%A4%A", { method: "DELETE", headers });
    assert.equal(badUri.status, 400);

    const queue = await (await fetch(base + "/api/inserts?since=0", { headers })).json();
    assert.equal(queue.inserts.length, 3);
    assert.equal(queue.inserts[0].text, "MCP 上屏");
    assert.equal(queue.inserts[1].send, true);
    assert.equal(queue.inserts[2].send, false);
    assert.equal(queue.lastSeq, 3);
    const head = await (await fetch(base + "/api/inserts?since=3", { headers })).json();
    assert.equal(head.inserts.length, 0);
    assert.equal(head.lastSeq, 3);

    const deleted = await (await fetch(base + "/api/spells/" + added.spell.id, {
      method: "DELETE", headers,
    })).json();
    assert.equal(deleted.ok, true);

    const reset = await (await fetch(base + "/api/spells/reset", {
      method: "POST", headers, body: "{}",
    })).json();
    assert.ok(reset.spells.length >= 10);

    assert.equal(stderr.includes("server error"), false);
  } finally {
    child.kill("SIGTERM");
    await sleep(200);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

#!/usr/bin/env node
/**
 * server.mjs — agy-spells 本地回环 HTTP 后端
 * 提供咒语 CRUD、配置、插入队列；除 /api/status 外强制 token 鉴权。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { SpellStore, defaultDataDir } from "../../lib/store.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT_FILE = process.env.AGY_SPELLS_PORT_FILE || path.join(__dirname, "port.json");
const VERSION = "1.1.0";
const API_TOKEN = process.env.AGY_SPELLS_TOKEN || randomBytes(24).toString("hex");
const PORT = process.env.AGY_SPELLS_PORT !== undefined
  ? Number(process.env.AGY_SPELLS_PORT)
  : 18762;

const store = new SpellStore(defaultDataDir()).init();

function send(res, status, body) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Agy-Spells-Token",
  };
  if (status === 204) {
    res.writeHead(204, headers);
    res.end();
    return;
  }
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...headers,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks = [];
    const done = (err, val) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(val);
    };
    req.on("data", (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > 1024 * 1024) {
        done(new Error("请求体超过 1 MiB"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return done(null, {});
      try {
        done(null, JSON.parse(raw));
      } catch {
        done(new Error("请求体不是合法 JSON"));
      }
    });
    req.on("error", (err) => done(err));
  });
}

function authorized(req) {
  return req.headers["x-agy-spells-token"] === API_TOKEN;
}

function notFound(res) {
  send(res, 404, { ok: false, error: "Not found" });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const pathname = url.pathname;

  if (req.method === "OPTIONS") {
    return send(res, 204, null);
  }

  if (pathname === "/api/status" && req.method === "GET") {
    return send(res, 200, {
      ok: true,
      service: "agy-spells",
      version: VERSION,
      count: store.spells.length,
      prefix: store.settings.prefix,
      pid: process.pid,
    });
  }

  if (!authorized(req)) {
    return send(res, 401, { ok: false, error: "Unauthorized" });
  }

  try {
    // 配置
    if (pathname === "/api/config" && req.method === "GET") {
      return send(res, 200, { ok: true, settings: store.getSettings() });
    }
    if (pathname === "/api/config" && req.method === "PUT") {
      return send(res, 200, { ok: true, settings: store.setSettings(await readBody(req)) });
    }

    // 咒语列表 / 新增 / 恢复默认
    if (pathname === "/api/spells" && req.method === "GET") {
      const query = url.searchParams.get("q") || "";
      const limit = Number(url.searchParams.get("limit")) || 100;
      return send(res, 200, {
        ok: true,
        spells: store.list(query, { limit }),
        total: store.spells.length,
      });
    }
    if (pathname === "/api/spells" && req.method === "POST") {
      return send(res, 200, { ok: true, spell: store.add(await readBody(req)) });
    }
    if (pathname === "/api/spells/reset" && req.method === "POST") {
      return send(res, 200, { ok: true, spells: store.reset() });
    }

    // 单条咒语：更新 / 删除
    const spellMatch = pathname.match(/^\/api\/spells\/([^/]+)$/);
    if (spellMatch) {
      let id;
      try { id = decodeURIComponent(spellMatch[1]); }
      catch { return send(res, 400, { ok: false, error: "Invalid spell id" }); }
      if (req.method === "PUT") {
        const spell = store.update(id, await readBody(req));
        if (!spell) return send(res, 404, { ok: false, error: "Spell not found" });
        return send(res, 200, { ok: true, spell });
      }
      if (req.method === "DELETE") {
        if (!store.remove(id)) return send(res, 404, { ok: false, error: "Spell not found" });
        return send(res, 200, { ok: true });
      }
    }

    // MCP / UI 双向插入队列
    if (pathname === "/api/inserts" && req.method === "GET") {
      const since = Number(url.searchParams.get("since")) || 0;
      return send(res, 200, {
        ok: true,
        inserts: store.getInsertsSince(since),
        lastSeq: store.insertSeq,
      });
    }
    if (pathname === "/api/inserts" && req.method === "POST") {
      const body = await readBody(req);
      const text = String(body.text || "");
      if (!text.trim()) return send(res, 400, { ok: false, error: "text 不能为空" });
      return send(res, 200, { ok: true, insert: store.pushInsert(text, body.source || "mcp", body.send === true) });
    }

    return notFound(res);
  } catch (err) {
    return send(res, 400, { ok: false, error: err?.message || "Bad request" });
  }
});

function cleanupPortFile() {
  try {
    if (!fs.existsSync(PORT_FILE)) return;
    const data = JSON.parse(fs.readFileSync(PORT_FILE, "utf8"));
    if (data && data.pid === process.pid) fs.unlinkSync(PORT_FILE);
  } catch (_) {}
}

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  cleanupPortFile();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGHUP", () => shutdown("SIGHUP"));
process.on("disconnect", () => shutdown("disconnect"));

server.listen(PORT, "127.0.0.1", () => {
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : PORT;
  fs.mkdirSync(path.dirname(PORT_FILE), { recursive: true });
  fs.writeFileSync(PORT_FILE, JSON.stringify({
    port: actualPort,
    token: API_TOKEN,
    pid: process.pid,
    updatedAt: new Date().toISOString(),
  }, null, 2) + "\n", "utf8");
  console.log(`[agy-spells] HTTP API listening on 127.0.0.1:${actualPort}`);
});

server.on("error", (err) => {
  if (err?.code === "EADDRINUSE") {
    console.error(`[agy-spells] 端口 ${PORT} 已被占用，请检查是否已有残留 sidecar 进程`);
  } else {
    console.error("[agy-spells] server error:", err.message);
  }
  process.exit(1);
});

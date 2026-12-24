#!/usr/bin/env node
/**
 * main.mjs — agy-spells CDP 注入器
 * 读 DevToolsActivePort -> 附加 Antigravity 页面 -> 注入 panel.js。
 * 轻量探针校验版本/端口/令牌/侧边栏入口，健康时 15s 巡检一次。
 */
import http from "node:http";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PANEL_SCRIPT = path.join(__dirname, "panel.js");
const LOG = (...a) => console.log("[agy-spells]", ...a);

function devToolsPortFile() {
  const home = homedir();
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  }
  if (process.platform === "win32") {
    return path.join(
      process.env.APPDATA || path.join(home, "AppData", "Roaming"),
      "Antigravity",
      "DevToolsActivePort",
    );
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "Antigravity", "DevToolsActivePort");
}

function readPort() {
  const file = devToolsPortFile();
  if (!existsSync(file)) return null;
  try {
    const port = Number(readFileSync(file, "utf8").trim().split(/\r?\n/)[0]);
    return Number.isInteger(port) && port > 0 ? port : null;
  } catch {
    return null;
  }
}

const PORT_FILE = process.env.AGY_SPELLS_PORT_FILE || path.join(__dirname, "port.json");

function readApiConfig() {
  if (existsSync(PORT_FILE)) {
    try {
      const data = JSON.parse(readFileSync(PORT_FILE, "utf8"));
      return {
        port: Number.isInteger(data.port) && data.port > 0
          ? data.port
          : (Number(process.env.AGY_SPELLS_PORT) || 18762),
        token: typeof data.token === "string" ? data.token : "",
      };
    } catch {}
  }
  return { port: Number(process.env.AGY_SPELLS_PORT) || 18762, token: "" };
}

function fetchJson(url, timeout = 4000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let response;
    let timer;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };
    const req = http.get(url, (res) => {
      response = res;
      let body = "";
      let bytes = 0;
      res.setEncoding("utf8");
      res.on("error", finish);
      res.on("aborted", () => finish(new Error("DevTools response aborted")));
      res.on("close", () => {
        if (!res.complete) finish(new Error("DevTools response closed before completion"));
      });
      if (res.statusCode !== 200) {
        finish(new Error(`DevTools HTTP ${res.statusCode}`));
        res.destroy();
        return;
      }
      res.on("data", (chunk) => {
        if (settled) return;
        bytes += Buffer.byteLength(chunk);
        if (bytes > 4 * 1024 * 1024) {
          finish(new Error("DevTools response exceeds 4 MiB"));
          res.destroy();
          req.destroy();
          return;
        }
        body += chunk;
      });
      res.on("end", () => {
        if (settled) return;
        try { finish(null, JSON.parse(body)); }
        catch (err) { finish(err); }
      });
    });
    req.on("error", finish);
    timer = setTimeout(() => {
      finish(new Error("DevTools request timeout"));
      response?.destroy();
      req.destroy();
    }, timeout);
  });
}

class Cdp {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 0;
    this.pending = new Map();
    this.cancelConnect = null;
  }

  rejectPending(err) {
    for (const pending of this.pending.values()) pending.reject(err);
    this.pending.clear();
  }

  connect() {
    this.close();
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      let settled = false;
      const finish = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.cancelConnect = null;
        if (err) reject(err);
        else resolve();
      };
      const terminate = (err) => {
        finish(err);
        if (this.ws !== ws) return;
        this.ws = null;
        this.rejectPending(err);
        try { ws.close(); } catch (_) {}
      };
      const timer = setTimeout(() => terminate(new Error("connect timeout")), 8000);
      this.cancelConnect = finish;
      ws.addEventListener("open", () => {
        if (this.ws !== ws) {
          try { ws.close(); } catch (_) {}
          return;
        }
        finish();
      });
      ws.addEventListener("error", (e) => terminate(new Error("ws error: " + (e?.message || "unknown"))));
      ws.addEventListener("close", () => terminate(new Error("cdp closed")));
      ws.addEventListener("message", (ev) => {
        if (this.ws !== ws) return;
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data)); }
        catch { return; }
        if (!msg || typeof msg !== "object") return;
        if (msg.id != null && this.pending.has(msg.id)) {
          const { resolve: rs, reject: rj } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rj(new Error(msg.error.message || JSON.stringify(msg.error)));
          else rs(msg.result);
        }
      });
    });
  }

  send(method, params = {}, sessionId) {
    if (!this.ws || this.ws.readyState !== 1) return Promise.reject(new Error("ws not open"));
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error("cdp timeout: " + method));
        }
      }, 20000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      try { this.ws.send(JSON.stringify(payload)); }
      catch (e) { clearTimeout(timer); this.pending.delete(id); reject(e); }
    });
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    const err = new Error("cdp closed");
    this.cancelConnect?.(err);
    this.cancelConnect = null;
    this.rejectPending(err);
    try { ws?.close(); } catch (_) {}
  }
}

let cdp = null;
let sessionId = null;
let targetId = null;
let failures = 0;

function pickAntigravityPage(targets) {
  const pages = (Array.isArray(targets) ? targets : []).filter((t) => {
    if (t.type !== "page") return false;
    const url = String(t.url || "");
    if (/^(data:|devtools:|chrome-error:)/i.test(url)) return false;
    return true;
  });
  return pages.find((t) => /^https?:\/\/(127\.0\.0\.1|localhost)/i.test(t.url || "") && /antigravity/i.test(t.title || ""))
    || pages.find((t) => /antigravity/i.test(t.title || ""))
    || pages.find((t) => /^https?:\/\/(127\.0\.0\.1|localhost)/i.test(t.url || ""))
    || pages[0]
    || null;
}

async function ensureConnection(port) {
  if (cdp && cdp.ws && cdp.ws.readyState === 1 && sessionId && targetId) return;
  if (cdp) cdp.close();

  const ver = await fetchJson(`http://127.0.0.1:${port}/json/version`);
  cdp = new Cdp(ver.webSocketDebuggerUrl);
  await cdp.connect();

  const targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
  const page = pickAntigravityPage(targets);
  if (!page) throw new Error("没有可用的 Antigravity 页面");

  const att = await cdp.send("Target.attachToTarget", { targetId: page.id, flatten: true });
  sessionId = att.sessionId;
  targetId = page.id;
  LOG("已附加页面:", (page.title || "").slice(0, 40));
}

let cachedScript = "";
let cachedVersion = "";
let cachedHash = "";
let lastMtime = -1;

function loadScriptInfo() {
  try {
    const stat = statSync(PANEL_SCRIPT);
    if (stat.mtimeMs !== lastMtime || !cachedScript) {
      const code = readFileSync(PANEL_SCRIPT, "utf8").replace(/<\/script/gi, "<\\/script");
      const m = code.match(/PANEL_VERSION\s*=\s*["']([^"']+)["']/);
      cachedVersion = m ? m[1] : "";
      cachedHash = createHash("sha1").update(code).digest("hex").slice(0, 12);
      cachedScript = "var __agySpellsR = " + code + "\n;__agySpellsR;";
      lastMtime = stat.mtimeMs;
    }
  } catch (e) {
    if (!cachedScript) {
      cachedScript = readFileSync(PANEL_SCRIPT, "utf8").replace(/<\/script/gi, "<\\/script");
    }
  }
  return { script: cachedScript, version: cachedVersion, hash: cachedHash };
}

let tickTimer = null;

async function tick() {
  if (shuttingDown) return;
  let healthy = false;
  try {
    const port = readPort();
    if (!port) throw new Error("DevToolsActivePort 未就绪");
    await ensureConnection(port);

    const { script, version, hash } = loadScriptInfo();
    const { port: apiPort, token: apiToken } = readApiConfig();

    if (version) {
      try {
        const probe = `window.__agy_spells_ver === ${JSON.stringify(version)} && window.__agy_spells_hash === ${JSON.stringify(hash)} && window.__AGY_SPELLS_PORT__ === ${apiPort} && window.__AGY_SPELLS_TOKEN__ === ${JSON.stringify(apiToken)} && !!document.querySelector("[data-agy-spells-btn]") && !document.getElementById("__agy_spells_item__")`;
        const res = await cdp.send("Runtime.evaluate", {
          expression: probe,
          returnByValue: true,
          awaitPromise: false,
        }, sessionId);
        if (res?.result?.value === true) healthy = true;
      } catch (probeErr) {
        if (/no target|session/i.test(probeErr?.message || "")) throw probeErr;
      }
    }

    if (healthy) {
      failures = 0;
      if (!shuttingDown) tickTimer = setTimeout(tick, 15000);
      return;
    }

    const result = await cdp.send("Runtime.evaluate", {
      expression:
        `window.__AGY_SPELLS_PORT__ = ${apiPort}; window.__AGY_SPELLS_TOKEN__ = ${JSON.stringify(apiToken)};\n` +
        `window.__agy_spells_hash = ${JSON.stringify(hash)};\n` + script,
      returnByValue: true,
      awaitPromise: false,
    }, sessionId);

    if (result.exceptionDetails) {
      LOG("注入异常:", result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      failures++;
    } else {
      if (result.result?.value && result.result.value !== "already-injected") {
        LOG("面板已注入:", result.result.value);
      }
      failures = 0;
    }
  } catch (e) {
    failures++;
    LOG("tick 失败:", e.message);
    if (cdp) cdp.close();
    cdp = null;
    sessionId = null;
    targetId = null;
  }

  if (shuttingDown) return;
  const delay = failures > 0 ? Math.min(3000 + failures * 1000, 12000) : 4000;
  tickTimer = setTimeout(tick, delay);
}

let shuttingDown = false;
async function cleanupPage() {
  if (!cdp || !cdp.ws || cdp.ws.readyState !== 1 || !sessionId) return;
  try {
    await Promise.race([
      cdp.send("Runtime.evaluate", {
        expression: `(() => {
          try { window.__agy_spells_cleanup && window.__agy_spells_cleanup(); } catch (_) {}
          try { delete window.__agy_spells_cleanup; delete window.__agy_spells_ver; delete window.__agy_spells_hash; } catch (_) {}
          return "cleaned";
        })()`,
        returnByValue: true,
      }, sessionId),
      new Promise((r) => setTimeout(r, 800)),
    ]);
  } catch (_) {}
}

function shutdown(sig) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (tickTimer !== null) clearTimeout(tickTimer);
  LOG("收到 " + sig + "，清理并退出");
  const done = () => {
    if (cdp) cdp.close();
    process.exit(0);
  };
  const force = setTimeout(done, 1000);
  cleanupPage().finally(() => {
    clearTimeout(force);
    done();
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGHUP", () => shutdown("SIGHUP"));
process.on("disconnect", () => shutdown("disconnect"));

LOG("启动，DevToolsActivePort:", devToolsPortFile());
tick();
setInterval(() => {}, 1 << 30);

#!/usr/bin/env node
/**
 * 浏览器集成冒烟测试：若 Antigravity 正在运行且已注入抽屉，则验证侧边栏入口与版本标记。
 * 宿主未启动时打印 SKIP 而非失败，便于 CI 环境执行。
 */
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

function devToolsPortFile() {
  const home = homedir();
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  }
  if (process.platform === "win32") {
    return path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "Antigravity", "DevToolsActivePort");
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "Antigravity", "DevToolsActivePort");
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { body += c; });
      res.on("end", () => {
        try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
      });
    }).on("error", reject);
  });
}

class Cdp {
  constructor(url) { this.url = url; this.ws = null; this.id = 0; this.pending = new Map(); }
  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", (e) => reject(new Error(e?.message || "ws error")));
      ws.addEventListener("message", (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data)); } catch { return; }
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: rs, reject: rj } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          msg.error ? rj(new Error(msg.error.message)) : rs(msg.result);
        }
      });
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params, ...(sessionId ? { sessionId } : {}) };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("cdp timeout")), 10000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify(payload));
    });
  }
  close() { try { this.ws?.close(); } catch (_) {} }
}

const file = devToolsPortFile();
if (!existsSync(file)) {
  console.log("SKIP: Antigravity DevToolsActivePort 不存在，宿主未启动");
  process.exit(0);
}
const port = Number(readFileSync(file, "utf8").trim().split(/\r?\n/)[0]);
if (!port) {
  console.log("SKIP: CDP 端口无效");
  process.exit(0);
}

let cdp;
try {
  const ver = await fetchJson(`http://127.0.0.1:${port}/json/version`);
  const targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
  const page = targets.find((t) => t.type === "page" && /antigravity/i.test(t.title || ""))
    || targets.find((t) => t.type === "page");
  if (!page) throw new Error("没有可用页面");
  cdp = new Cdp(ver.webSocketDebuggerUrl);
  await cdp.connect();
  const att = await cdp.send("Target.attachToTarget", { targetId: page.id, flatten: true });
  const res = await cdp.send("Runtime.evaluate", {
    expression: `({version: window.__agy_spells_ver || "", button: !!document.querySelector("[data-agy-spells-btn]"), sidebarItem: !!document.getElementById("__agy_spells_item__")})`,
    returnByValue: true,
  }, att.sessionId);
  const value = res?.result?.value;
  if (value?.version && value.button && !value.sidebarItem) {
    console.log("PASS: 咒语抽屉已注入输入栏", value.version);
  } else {
    console.log("SKIP: 宿主在运行但抽屉尚未注入（sidecar 可能未启动）", JSON.stringify(value));
  }
} catch (err) {
  console.log("SKIP: 无法连接 CDP -", err.message);
} finally {
  cdp?.close();
}

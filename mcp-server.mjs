#!/usr/bin/env node
/**
 * mcp-server.mjs — agy-spells MCP 服务端（Stdio JSON-RPC 2.0）
 * 同时支持换行分隔与 Content-Length 字节帧；所有工具代理到本地 HTTP 后端。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { truncateText } from "./lib/spells.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT_FILE = process.env.AGY_SPELLS_PORT_FILE || path.join(__dirname, "sidecars", "spells-drawer", "port.json");

let cachedApiConfig = null;
let cachedMtime = -1;

function getApiConfig() {
  try {
    if (fs.existsSync(PORT_FILE)) {
      const mtime = fs.statSync(PORT_FILE).mtimeMs;
      if (cachedApiConfig && mtime === cachedMtime) return cachedApiConfig;
      const data = JSON.parse(fs.readFileSync(PORT_FILE, "utf8"));
      cachedApiConfig = {
        port: Number(data.port) || Number(process.env.AGY_SPELLS_PORT) || 18762,
        token: typeof data.token === "string" ? data.token : "",
      };
      cachedMtime = mtime;
      return cachedApiConfig;
    }
  } catch (_) {}
  return { port: Number(process.env.AGY_SPELLS_PORT) || 18762, token: "" };
}

function apiRequest(method, pathname, body = null, timeoutMs = 10000) {
  const { port, token } = getApiConfig();
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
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
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      path: pathname,
      method,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...(token ? { "X-Agy-Spells-Token": token } : {}),
        ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
      },
    }, (res) => {
      response = res;
      let data = "";
      let bytes = 0;
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        if (settled) return;
        bytes += Buffer.byteLength(chunk);
        if (bytes > 4 * 1024 * 1024) {
          finish(new Error("agy-spells 后端响应超过 4 MiB"));
          res.destroy();
          req.destroy();
          return;
        }
        data += chunk;
      });
      res.on("end", () => {
        let parsed;
        try { parsed = JSON.parse(data || "{}"); }
        catch { parsed = { ok: false, error: data || `HTTP ${res.statusCode}` }; }
        if (res.statusCode >= 400 || parsed?.ok === false) {
          finish(new Error(parsed?.error || `HTTP ${res.statusCode}`));
          return;
        }
        finish(null, parsed);
      });
      res.on("error", (err) => finish(new Error(`后端响应失败: ${err.message}`)));
      res.on("aborted", () => finish(new Error("后端响应中途断开")));
      res.on("close", () => {
        if (!res.complete) finish(new Error("后端响应未完成"));
      });
    });
    req.on("error", (err) => finish(new Error(`无法连接 agy-spells 后端 (127.0.0.1:${port}): ${err.message}`)));
    timer = setTimeout(() => {
      finish(new Error("请求 agy-spells 后端超时"));
      response?.destroy();
      req.destroy();
    }, timeoutMs);
    if (payload) req.write(payload);
    req.end();
  });
}

const TOOLS = [
  {
    name: "spell_list",
    description: "列出常用咒语；可按名称、触发词、正文或标签过滤。",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "过滤词，留空返回全部" },
        limit: { type: "number", description: "最多返回条数，默认 30" },
      },
    },
  },
  {
    name: "spell_add",
    description: "新增一条常用咒语。",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "显示名称" },
        trigger: { type: "string", description: "前缀后输入的触发词" },
        text: { type: "string", description: "填入输入框的完整正文" },
        tags: { type: "array", items: { type: "string" }, description: "标签" },
      },
      required: ["text"],
    },
  },
  {
    name: "spell_update",
    description: "按 id 更新一条咒语。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        trigger: { type: "string" },
        text: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["id"],
    },
  },
  {
    name: "spell_delete",
    description: "按 id 删除一条咒语。",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "spell_reset",
    description: "恢复内置默认咒语。",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spell_config_get",
    description: "读取抽屉设置（前缀、显示条数、是否自动补空格）。",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spell_config_set",
    description: "修改抽屉设置。",
    inputSchema: {
      type: "object",
      properties: {
        prefix: { type: "string", description: "触发前缀，如 #" },
        maxResults: { type: "number", description: "抽屉最多显示条数" },
        autoSpace: { type: "boolean", description: "插入后是否补空格" },
        caseSensitive: { type: "boolean" },
      },
    },
  },
  {
    name: "spell_insert",
    description: "把一段文本送入咒语抽屉，自动填入当前聊天输入框（MCP 与 UI 双向同步）。",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "要填入的完整文本" },
        source: { type: "string", description: "来源标记，默认为 mcp" },
      },
      required: ["text"],
    },
  },
  {
    name: "spell_health",
    description: "检查本地后端是否健康。",
    inputSchema: { type: "object", properties: {} },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === "spell_list") {
    const limit = Math.max(1, Math.min(100, Number(args.limit) || 30));
    const data = await apiRequest("GET", "/api/spells?limit=" + limit + "&q=" + encodeURIComponent(args.query || ""));
    return {
      ok: true,
      total: data.total,
      spells: data.spells.map((s) => ({
        id: s.id,
        name: s.name,
        trigger: s.trigger,
        text: s.text,
        tags: s.tags,
      })),
    };
  }
  if (name === "spell_add") {
    const data = await apiRequest("POST", "/api/spells", {
      name: args.name,
      trigger: args.trigger,
      text: args.text,
      tags: args.tags,
    });
    return { ok: true, spell: data.spell };
  }
  if (name === "spell_update") {
    const data = await apiRequest("PUT", "/api/spells/" + encodeURIComponent(args.id || ""), {
      name: args.name,
      trigger: args.trigger,
      text: args.text,
      tags: args.tags,
    });
    return { ok: true, spell: data.spell };
  }
  if (name === "spell_delete") {
    await apiRequest("DELETE", "/api/spells/" + encodeURIComponent(args.id || ""));
    return { ok: true };
  }
  if (name === "spell_reset") {
    const data = await apiRequest("POST", "/api/spells/reset", {});
    return { ok: true, count: (data.spells || []).length };
  }
  if (name === "spell_config_get") {
    const data = await apiRequest("GET", "/api/config");
    return { ok: true, settings: data.settings };
  }
  if (name === "spell_config_set") {
    const patch = {};
    for (const key of ["prefix", "maxResults", "autoSpace", "caseSensitive"]) {
      if (args[key] !== undefined) patch[key] = args[key];
    }
    const data = await apiRequest("PUT", "/api/config", patch);
    return { ok: true, settings: data.settings };
  }
  if (name === "spell_insert") {
    const text = String(args.text || "");
    if (!text.trim()) throw new Error("text 不能为空");
    const data = await apiRequest("POST", "/api/inserts", {
      text,
      source: args.source || "mcp",
      send: args.send === true,
    });
    return { ok: true, seq: data.insert?.seq || 0 };
  }
  if (name === "spell_health") {
    const data = await apiRequest("GET", "/api/status");
    return { ok: true, status: data };
  }
  const err = new Error("Unknown tool: " + name);
  err.rpcCode = -32602;
  throw err;
}

function formatResult(value) {
  if (typeof value === "string") {
    return { content: [{ type: "text", text: truncateText(value) }] };
  }
  if (value && typeof value === "object") {
    return {
      structuredContent: value,
      content: [{ type: "text", text: truncateText(JSON.stringify(value)) }],
    };
  }
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}

function sendResponse(id, result) {
  try { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n"); }
  catch (_) {}
}

function sendError(id, code, message) {
  try {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n");
  } catch (_) {}
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  const { id, method, params } = msg;
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;
  if (method === "ping") return sendResponse(id, {});
  if (method === "initialize") {
    return sendResponse(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "agy-spells", version: "1.0.0" },
    });
  }
  if (method === "tools/list") return sendResponse(id, { tools: TOOLS });
  if (method === "tools/call") {
    const { name, arguments: toolArgs } = params || {};
    try {
      const result = await handleToolCall(name, toolArgs || {});
      return sendResponse(id, formatResult(result));
    } catch (err) {
      if (err.rpcCode) return sendError(id, err.rpcCode, err.message);
      return sendResponse(id, {
        isError: true,
        content: [{ type: "text", text: "执行错误: " + err.message }],
      });
    }
  }
  if (id !== undefined) sendError(id, -32601, "Method not found: " + method);
}

function dispatchMessage(raw) {
  let msg;
  try { msg = JSON.parse(raw); }
  catch (err) { sendError(null, -32700, "Parse error: " + err.message); return; }
  handleMessage(msg).catch((err) => {
    if (msg && msg.id !== undefined) sendError(msg.id, -32603, err?.message || "Internal error");
  });
}

let inputBuffer = Buffer.alloc(0);
const MAX_FRAME_BYTES = 16 * 1024 * 1024;
process.stdin.on("data", (chunk) => {
  inputBuffer = Buffer.concat([inputBuffer, chunk]);
  if (inputBuffer.length > MAX_FRAME_BYTES) {
    inputBuffer = Buffer.alloc(0);
    sendError(null, -32700, "Frame exceeds 16 MiB limit");
    return;
  }
  while (inputBuffer.length > 0) {
    while (inputBuffer.length > 0 && (inputBuffer[0] === 0x0d || inputBuffer[0] === 0x0a)) {
      inputBuffer = inputBuffer.subarray(1);
    }
    if (inputBuffer.length === 0) break;
    const head15 = inputBuffer.subarray(0, Math.min(15, inputBuffer.length)).toString("ascii").toLowerCase();
    if (head15 === "content-length:") {
      const headerEnd = inputBuffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) break;
      const match = inputBuffer.subarray(0, headerEnd).toString("ascii").match(/Content-Length:\s*(\d+)/i);
      if (!match) {
        inputBuffer = inputBuffer.subarray(headerEnd + 4);
        sendError(null, -32700, "Invalid Content-Length header");
        continue;
      }
      const length = parseInt(match[1], 10);
      if (!Number.isSafeInteger(length) || length < 0 || length > MAX_FRAME_BYTES) {
        inputBuffer = inputBuffer.subarray(headerEnd + 4);
        sendError(null, -32700, "Invalid Content-Length value");
        continue;
      }
      const total = headerEnd + 4 + length;
      if (inputBuffer.length < total) break;
      const body = inputBuffer.subarray(headerEnd + 4, total);
      inputBuffer = inputBuffer.subarray(total);
      dispatchMessage(body.toString("utf8"));
    } else {
      const nl = inputBuffer.indexOf("\n");
      if (nl === -1) break;
      const line = inputBuffer.subarray(0, nl).toString("utf8").trim();
      inputBuffer = inputBuffer.subarray(nl + 1);
      if (line) dispatchMessage(line);
    }
  }
});

process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import readline from "node:readline";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function rpc(id, method, params) {
  return JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n";
}

test("MCP stdio：initialize / ping / tools/list / Content-Length 帧", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-spells-mcp-"));
  const fakePortFile = path.join(tmpDir, "port.json");
  fs.writeFileSync(fakePortFile, JSON.stringify({ port: 1, token: "bad" }), "utf8");
  const child = spawn(process.execPath, ["mcp-server.mjs"], {
    cwd: ROOT_DIR,
    env: { ...process.env, AGY_SPELLS_PORT_FILE: fakePortFile },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const responses = new Map();
  const rl = readline.createInterface({ input: child.stdout });
  let resolveResponse = null;
  rl.on("line", (line) => {
    try {
      const msg = JSON.parse(line);
      responses.set(msg.id, msg);
      if (resolveResponse) {
        const fn = resolveResponse;
        resolveResponse = null;
        fn();
      }
    } catch (_) {}
  });

  const waitFor = async (id, timeout = 5000) => {
    const deadline = Date.now() + timeout;
    while (!responses.has(id) && Date.now() < deadline) {
      await new Promise((resolve) => {
        resolveResponse = resolve;
        setTimeout(resolve, 200);
      });
    }
    return responses.get(id);
  };

  try {
    child.stdin.write(rpc(1, "initialize", {}));
    const init = await waitFor(1);
    assert.equal(init.result.serverInfo.name, "agy-spells");
    assert.equal(init.result.protocolVersion, "2024-11-05");

    child.stdin.write(rpc(2, "ping", {}));
    assert.ok(await waitFor(2));

    child.stdin.write(rpc(3, "tools/list", {}));
    const list = await waitFor(3);
    const names = list.result.tools.map((t) => t.name);
    for (const expected of [
      "spell_list", "spell_add", "spell_update", "spell_delete", "spell_reset",
      "spell_config_get", "spell_config_set", "spell_insert", "spell_health",
    ]) {
      assert.ok(names.includes(expected), "missing tool " + expected);
    }

    // Content-Length 字节帧（含小写 header 与中文 UTF-8 字节数解析）
    const body = Buffer.from(rpc(4, "ping", { note: "中文" }).trim(), "utf8");
    const framed = Buffer.concat([
      Buffer.from(`content-length: ${body.length}\r\n\r\n`, "ascii"),
      body,
      Buffer.from("\n"),
    ]);
    child.stdin.write(framed);
    assert.ok(await waitFor(4));

    child.stdin.write(rpc(5, "no/such/method", {}));
    const unknown = await waitFor(5);
    assert.equal(unknown.error.code, -32601);

    // 后端不可达时 tools/call 应返回 isError: true
    child.stdin.write(rpc(6, "tools/call", { name: "spell_delete", arguments: { id: "missing" } }));
    const failed = await waitFor(6);
    assert.equal(failed.result.isError, true);

    // 纯空白 text 应被 spell_insert 拦截
    child.stdin.write(rpc(7, "tools/call", { name: "spell_insert", arguments: { text: "   " } }));
    const emptyIns = await waitFor(7);
    assert.equal(emptyIns.result.isError, true);
  } finally {
    child.kill("SIGTERM");
    rl.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

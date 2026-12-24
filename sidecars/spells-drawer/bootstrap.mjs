#!/usr/bin/env node
/**
 * bootstrap.mjs — agy-spells sidecar 入口
 * 同时拉起 server.mjs（本地 API）和 main.mjs（CDP 注入器）。
 * 任一子进程退出时整体退出，交给 restart_policy: always 统一拉起，避免残留端口占用。
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const children = [];
let shuttingDown = false;
let forceTimer = null;
let finalTimer = null;

function isAlive(child) {
  return !!child.pid && child.exitCode === null && child.signalCode === null;
}

function finishShutdown() {
  if (!shuttingDown || children.some(isAlive)) return;
  clearTimeout(forceTimer);
  clearTimeout(finalTimer);
  process.exit(0);
}

function start(file) {
  if (shuttingDown) return null;
  let child;
  try {
    child = spawn(process.execPath, [path.join(__dirname, file)], {
      stdio: "inherit",
      windowsHide: true,
    });
  } catch (err) {
    console.error("[agy-spells] " + file + " 启动失败:", err.message);
    shutdown("spawn-error");
    return null;
  }
  children.push(child);
  child.on("error", (err) => {
    console.error("[agy-spells] " + file + " 子进程错误:", err.message);
    shutdown("child-error");
    finishShutdown();
  });
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`[agy-spells] ${file} 退出(code=${code}, signal=${signal})，重启整个 sidecar`);
      shutdown("child-exit");
    }
    finishShutdown();
  });
  return child;
}

function shutdown(reason) {
  if (shuttingDown) return;
  shuttingDown = true;
  forceTimer = setTimeout(() => {
    for (const child of children.filter(isAlive)) {
      try { child.kill("SIGKILL"); } catch (err) {
        console.error("[agy-spells] 强制终止子进程失败:", err.message);
      }
    }
    finalTimer = setTimeout(() => {
      console.error("[agy-spells] 子进程未能退出，停止等待；原因:", reason);
      process.exit(1);
    }, 1000);
    finishShutdown();
  }, 2000);
  for (const child of children.filter(isAlive)) {
    try { child.kill("SIGTERM"); } catch (err) {
      console.error("[agy-spells] 终止子进程失败:", err.message);
    }
  }
  finishShutdown();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGHUP", () => shutdown("SIGHUP"));
process.on("disconnect", () => shutdown("disconnect"));

console.log("[agy-spells] bootstrap 启动");
start("server.mjs");
start("main.mjs");

setInterval(() => {}, 1 << 30);

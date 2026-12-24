// lib/store.mjs — 本地持久化存储（原子写入，零第三方依赖）
import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SPELLS,
  filterSpells,
  normalizeSpell,
} from "./spells.mjs";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export class SpellStore {
  constructor(dataDir) {
    this.dir = dataDir || path.join(homedir(), ".agy-spells");
    this.spellsFile = path.join(this.dir, "spells.json");
    this.settingsFile = path.join(this.dir, "settings.json");
    this.insertsFile = path.join(this.dir, "inserts.json");
    this.spells = [];
    this.settings = clone(DEFAULT_SETTINGS);
    this.inserts = [];
    this.insertSeq = 0;
  }

  init() {
    fs.mkdirSync(this.dir, { recursive: true });
    if (!fs.existsSync(this.spellsFile)) {
      this.writeAtomic(this.spellsFile, clone(DEFAULT_SPELLS));
    }
    if (!fs.existsSync(this.settingsFile)) {
      this.writeAtomic(this.settingsFile, clone(DEFAULT_SETTINGS));
    }
    if (!fs.existsSync(this.insertsFile)) {
      this.writeAtomic(this.insertsFile, []);
    }
    this.reload();
    return this;
  }

  reload() {
    const savedSpells = this.readJson(this.spellsFile, null);
    if (!Array.isArray(savedSpells)) {
      this.spells = clone(DEFAULT_SPELLS);
      this.writeAtomic(this.spellsFile, this.spells);
    } else {
      this.spells = savedSpells;
    }
    const savedSettings = this.readJson(this.settingsFile, {});
    this.settings = { ...clone(DEFAULT_SETTINGS), ...(savedSettings || {}) };
    const savedInserts = this.readJson(this.insertsFile, []);
    this.inserts = Array.isArray(savedInserts) ? savedInserts : [];
    this.insertSeq = this.inserts.reduce(
      (max, item) => Math.max(max, Number(item?.seq) || 0),
      0,
    );
  }

  readJson(file, fallback) {
    try {
      const raw = fs.readFileSync(file, "utf8");
      return raw.trim() ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  writeAtomic(file, value) {
    const tmp = `${file}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const content = JSON.stringify(value, null, 2) + "\n";
    fs.writeFileSync(tmp, content, "utf8");
    let lastErr = null;
    for (let i = 0; i < 4; i++) {
      try {
        fs.renameSync(tmp, file);
        return;
      } catch (err) {
        lastErr = err;
        if (err && (err.code === "EPERM" || err.code === "EBUSY" || err.code === "EACCES") && i < 3) {
          const end = Date.now() + 25 * (i + 1);
          while (Date.now() < end) { /* short sync backoff on Windows lock */ }
          continue;
        }
        break;
      }
    }
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw lastErr;
  }

  saveSpells() {
    this.writeAtomic(this.spellsFile, this.spells);
  }

  saveSettings() {
    this.writeAtomic(this.settingsFile, this.settings);
  }

  saveInserts() {
    this.writeAtomic(this.insertsFile, this.inserts.slice(-50));
  }

  list(query = "", options = {}) {
    const limit = Number(options.limit) || 100;
    const caseSensitive = Boolean(options.caseSensitive ?? this.settings.caseSensitive);
    return filterSpells(this.spells, query, { limit, caseSensitive });
  }

  get(id) {
    return this.spells.find((s) => s.id === id) || null;
  }

  add(input = {}) {
    const spell = normalizeSpell(input);
    this.spells.push(spell);
    this.saveSpells();
    return spell;
  }

  update(id, input = {}) {
    const idx = this.spells.findIndex((s) => s.id === id);
    if (idx < 0) return null;
    const spell = normalizeSpell(input, this.spells[idx]);
    this.spells[idx] = spell;
    this.saveSpells();
    return spell;
  }

  remove(id) {
    const idx = this.spells.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    this.spells.splice(idx, 1);
    this.saveSpells();
    return true;
  }

  reset() {
    this.spells = clone(DEFAULT_SPELLS);
    this.saveSpells();
    return this.spells;
  }

  getSettings() {
    return clone(this.settings);
  }

  setSettings(patch = {}) {
    const next = { ...this.settings };
    if (typeof patch.prefix === "string") {
      const cleaned = patch.prefix.trim();
      if (!cleaned) throw new Error("触发前缀不能为空");
      if (/\s/.test(cleaned)) throw new Error("触发前缀不能包含空白字符");
      next.prefix = cleaned.slice(0, 12);
    }
    if (patch.maxResults !== undefined) {
      const n = Number(patch.maxResults);
      if (Number.isFinite(n)) next.maxResults = Math.max(1, Math.min(30, Math.floor(n)));
    }
    if (patch.autoSpace !== undefined) next.autoSpace = Boolean(patch.autoSpace);
    if (patch.caseSensitive !== undefined) next.caseSensitive = Boolean(patch.caseSensitive);
    this.settings = next;
    this.saveSettings();
    return clone(this.settings);
  }

  pushInsert(text, source = "panel", send = false) {
    const item = {
      seq: ++this.insertSeq,
      id: "ins_" + this.insertSeq,
      text: String(text || ""),
      source: String(source || "panel"),
      send: Boolean(send),
      createdAt: new Date().toISOString(),
    };
    this.inserts.push(item);
    if (this.inserts.length > 50) this.inserts = this.inserts.slice(-50);
    this.saveInserts();
    return item;
  }

  getInsertsSince(since = 0) {
    const n = Number(since) || 0;
    return this.inserts.filter((item) => Number(item.seq) > n);
  }
}

export function defaultDataDir() {
  if (process.env.AGY_SPELLS_HOME) return process.env.AGY_SPELLS_HOME;
  return path.join(homedir(), ".agy-spells");
}

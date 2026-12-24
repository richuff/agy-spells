// lib/spells.mjs — 纯函数：咒语数据模型、前缀识别与过滤
// 不依赖 fs/http，方便 node:test 切片测试。
import { randomUUID } from "node:crypto";

export const PANEL_VERSION = "20261224-v11";
export const DEFAULT_PREFIX = "#";

export const DEFAULT_SETTINGS = {
  prefix: DEFAULT_PREFIX,
  maxResults: 8,
  autoSpace: false,
  caseSensitive: false,
};

const now = () => new Date().toISOString();

export const DEFAULT_SPELLS = [
  {
    id: "builtin-only-here",
    name: "只改这处",
    trigger: "only",
    text: "只改这一处，不要改动其他任何代码；保持现有结构、命名和风格不变。",
    tags: ["改代码", "范围"],
    builtin: true,
  },
  {
    id: "builtin-plan-first",
    name: "先给方案别动代码",
    trigger: "plan",
    text: "先给出方案，不要修改任何代码；等我确认后再动手。",
    tags: ["方案", "别动代码"],
    builtin: true,
  },
  {
    id: "builtin-continue",
    name: "继续",
    trigger: "go",
    text: "继续",
    tags: ["continue"],
    builtin: true,
  },
  {
    id: "builtin-direct-code",
    name: "直接给代码",
    trigger: "code",
    text: "不要解释，直接给出完整可运行的代码。",
    tags: ["代码"],
    builtin: true,
  },
  {
    id: "builtin-cn-short",
    name: "中文简洁回复",
    trigger: "cn",
    text: "用中文简洁回复。",
    tags: ["中文"],
    builtin: true,
  },
  {
    id: "builtin-no-fake",
    name: "不许伪造",
    trigger: "real",
    text: "不要伪造运行结果或截图，全部使用真实数据。",
    tags: ["真实"],
    builtin: true,
  },
  {
    id: "builtin-recheck",
    name: "重新检查",
    trigger: "check",
    text: "重新检查一遍，确认所有任务都已完成，不要遗漏。",
    tags: ["检查"],
    builtin: true,
  },
  {
    id: "builtin-three-plans",
    name: "三个方案",
    trigger: "3plan",
    text: "给我三个不同方案，分别说明优缺点，先别改代码。",
    tags: ["方案"],
    builtin: true,
  },
  {
    id: "builtin-by-template",
    name: "按模板填写",
    trigger: "tpl",
    text: "严格按模板填写，不要遗漏任何任务、截图和小结。",
    tags: ["模板"],
    builtin: true,
  },
  {
    id: "builtin-conclusion",
    name: "只回复结论",
    trigger: "brief",
    text: "只回复结论，不要展开说明。",
    tags: ["简洁"],
    builtin: true,
  },
].map((s) => ({ ...s, updatedAt: now() }));

function cleanString(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function cleanTags(tags) {
  const list = Array.isArray(tags)
    ? tags.map((t) => cleanString(t))
    : typeof tags === "string"
      ? tags.split(/[,，\s]+/).map((t) => t.trim())
      : [];
  const seen = new Set();
  const out = [];
  for (const tag of list) {
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 12) break;
  }
  return out;
}

export function normalizeSpell(input = {}, existing = null) {
  const text = cleanString(input.text ?? existing?.text);
  if (!text) throw new Error("咒语正文 text 不能为空");
  const name = cleanString(input.name ?? existing?.name) || text.slice(0, 24);
  const trigger = cleanString(input.trigger ?? existing?.trigger) || name;
  const tags = cleanTags(input.tags ?? existing?.tags ?? []);
  return {
    id: existing?.id || cleanString(input.id) || makeId(),
    name,
    trigger,
    text,
    tags,
    builtin: Boolean(existing?.builtin ?? input.builtin ?? false),
    updatedAt: now(),
  };
}

export function makeId() {
  try {
    return "spell_" + randomUUID().replace(/-/g, "").slice(0, 16);
  } catch {
    return "spell_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
}

function lower(value) {
  return String(value || "").toLowerCase();
}

function scoreSpell(spell, query, caseSensitive = false) {
  if (!query) return 1;
  const norm = caseSensitive ? (v) => String(v || "") : lower;
  const trigger = norm(spell.trigger);
  const name = norm(spell.name);
  const text = norm(spell.text);
  const tags = (spell.tags || []).map(norm);
  if (trigger === query) return 100;
  if (trigger.startsWith(query)) return 80;
  if (name === query) return 70;
  if (name.startsWith(query)) return 60;
  if (trigger.includes(query)) return 50;
  if (tags.some((t) => t.includes(query))) return 40;
  if (name.includes(query)) return 30;
  if (text.includes(query)) return 20;
  return 0;
}

export function filterSpells(spells, query = "", options = {}) {
  const raw = String(query || "").trim();
  const caseSensitive = Boolean(options.caseSensitive);
  const q = caseSensitive ? raw : lower(raw);
  const limit = Math.max(1, Math.min(100, Number(options.limit) || 8));
  return (Array.isArray(spells) ? spells : [])
    .map((spell) => ({
      spell,
      score: scoreSpell(spell, q, caseSensitive),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.spell.name.localeCompare(b.spell.name, "zh-CN"))
    .slice(0, limit)
    .map((item) => item.spell);
}

/**
 * 在光标前的文本里找出 prefix + 查询串。
 * 规则：prefix 前必须是行首或空白；prefix 后直到光标不能有空白。
 */
export function extractPrefixContext(text, caret, prefix = DEFAULT_PREFIX) {
  const src = String(text || "");
  const end = Math.max(0, Math.min(Number(caret) || 0, src.length));
  const p = String(prefix || DEFAULT_PREFIX);
  if (!p || end < p.length) return null;
  const idx = src.lastIndexOf(p, end - p.length);
  if (idx < 0) return null;
  if (idx > 0 && !/\s/.test(src[idx - 1])) return null;
  const query = src.slice(idx + p.length, end);
  if (/\s/.test(query)) return null;
  return { start: idx, end, query };
}

export function insertIntoValue(value, start, end, text) {
  const src = String(value || "");
  const s = Math.max(0, Math.min(Number(start) || 0, src.length));
  const e = Math.max(s, Math.min(Number(end) || s, src.length));
  const insert = String(text || "");
  return { value: src.slice(0, s) + insert + src.slice(e), caret: s + insert.length };
}

export function stripAnsi(str) {
  // eslint-disable-next-line no-control-regex
  return String(str || "").replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");
}

export function truncateText(str, maxChars = 6000) {
  const text = stripAnsi(str);
  if (text.length <= maxChars) return text;
  const head = Math.floor(maxChars * 0.4);
  const tail = maxChars - head;
  return text.slice(0, head) + "\n…[已截断]…\n" + text.slice(-tail);
}

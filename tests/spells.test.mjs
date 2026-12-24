import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_SPELLS,
  DEFAULT_SETTINGS,
  normalizeSpell,
  filterSpells,
  extractPrefixContext,
  insertIntoValue,
  stripAnsi,
  truncateText,
} from "../lib/spells.mjs";
import { SpellStore } from "../lib/store.mjs";

test("内置咒语包含高频短句", () => {
  const names = DEFAULT_SPELLS.map((s) => s.name);
  assert.ok(names.includes("只改这处"));
  assert.ok(names.includes("先给方案别动代码"));
  assert.ok(DEFAULT_SPELLS.every((s) => s.text && s.trigger));
});

test("normalizeSpell 校验正文并规范化去重标签", () => {
  const s = normalizeSpell({ text: "  测试正文  ", name: " 名称 ", trigger: "", tags: "a，b A c" });
  assert.equal(s.text, "测试正文");
  assert.equal(s.name, "名称");
  assert.equal(s.trigger, "名称");
  assert.deepEqual(s.tags, ["a", "b", "c"]);
  assert.match(s.id, /^spell_/);
  assert.throws(() => normalizeSpell({ text: "  " }), /text 不能为空/);
});

test("filterSpells 按触发词优先并返回上限条数", () => {
  const q = "plan";
  const result = filterSpells(DEFAULT_SPELLS, q, { limit: 3 });
  assert.ok(result.length > 0 && result.length <= 3);
  assert.equal(result[0].trigger, "plan");
  assert.equal(filterSpells(DEFAULT_SPELLS, "zzzz-not-found").length, 0);
  assert.ok(filterSpells(DEFAULT_SPELLS, "只改").some((s) => s.name === "只改这处"));
  assert.equal(filterSpells(DEFAULT_SPELLS, "", { limit: 2 }).length, 2);
});

test("extractPrefixContext 只在合法前缀位置命中", () => {
  assert.deepEqual(extractPrefixContext("hello /only", 11, "/"), { start: 6, end: 11, query: "only" });
  assert.deepEqual(extractPrefixContext("/plan", 5, "/"), { start: 0, end: 5, query: "plan" });
  assert.equal(extractPrefixContext("a/only", 6, "/"), null);
  assert.equal(extractPrefixContext("/on ly", 6, "/"), null);
  assert.deepEqual(extractPrefixContext("xx ::cn", 7, "::"), { start: 3, end: 7, query: "cn" });
  assert.deepEqual(extractPrefixContext("#plan", 5, "#"), { start: 0, end: 5, query: "plan" });
  assert.deepEqual(extractPrefixContext("hi #go", 6, "#"), { start: 3, end: 6, query: "go" });
  // 光标在前缀之前（end < prefix.length）不能误命中
  assert.equal(extractPrefixContext("#plan", 0, "#"), null);
  assert.equal(extractPrefixContext("/plan", 0, "/"), null);
  assert.equal(extractPrefixContext("::cn", 1, "::"), null);
});

test("insertIntoValue 精确替换前缀区间", () => {
  const r = insertIntoValue("hello /only world", 6, 11, "只改这一处");
  assert.equal(r.value, "hello 只改这一处 world");
  assert.equal(r.caret, 6 + "只改这一处".length);
});

test("stripAnsi / truncateText 控制输出体积", () => {
  assert.equal(stripAnsi("\u001b[31m红色\u001b[0m"), "红色");
  const long = "a".repeat(1000);
  const short = truncateText(long, 100);
  assert.ok(short.includes("已截断"));
  assert.ok(short.length < 140);
});

test("SpellStore CRUD、配置与插入队列", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-spells-test-"));
  try {
    const store = new SpellStore(dir).init();
    assert.equal(store.spells.length, DEFAULT_SPELLS.length);
    assert.equal(DEFAULT_SETTINGS.prefix, "#");
    assert.deepEqual(store.settings, DEFAULT_SETTINGS);

    const added = store.add({ name: "自定义", trigger: "my", text: "这是我的咒语", tags: "测试" });
    assert.equal(store.get(added.id).text, "这是我的咒语");
    assert.equal(store.list("my")[0].id, added.id);

    const updated = store.update(added.id, { text: "改过的咒语" });
    assert.equal(updated.text, "改过的咒语");
    assert.ok(store.remove(added.id));
    assert.equal(store.remove(added.id), false);

    const settings = store.setSettings({ prefix: "::", maxResults: 3, autoSpace: true });
    assert.equal(settings.prefix, "::");
    assert.equal(settings.maxResults, 3);
    assert.equal(settings.autoSpace, true);

    const i1 = store.pushInsert("上屏一", "mcp");
    const i2 = store.pushInsert("上屏二", "panel");
    const i3 = store.pushInsert("发送三", "panel", true);
    assert.equal(i1.seq, 1);
    assert.deepEqual(store.getInsertsSince(1).map((x) => x.text), ["上屏二", "发送三"]);
    assert.equal(i2.source, "panel");
    assert.equal(i2.send, false);
    assert.equal(i3.send, true);

    store.reset();
    assert.equal(store.spells.length, DEFAULT_SPELLS.length);

    // 显式清空全部咒语后 reload 不应被强行回填默认咒语
    for (const s of [...store.spells]) store.remove(s.id);
    assert.equal(store.spells.length, 0);
    store.reload();
    assert.equal(store.spells.length, 0);

    // caseSensitive: false 可显式覆盖全局设置
    store.reset();
    store.setSettings({ caseSensitive: true });
    assert.equal(store.list("PLAN").length, 0);
    assert.ok(store.list("PLAN", { caseSensitive: false }).length > 0);
    assert.throws(() => store.setSettings({ prefix: "a b" }), /空白/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

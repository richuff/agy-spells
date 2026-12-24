/**
 * agy-spells — Antigravity 常用咒语抽屉
 * 敲前缀（默认 #）+ 触发词，即时筛选并发送；输入栏 Turbo 左侧图标打开弹窗管理咒语。
 */
(() => {
  const PANEL_VERSION = "20261224-v11";
  const ROOT_ID = "__agy_spells_root__";
  const BTN_SEL = "[data-agy-spells-btn]";
  const LEGACY_ITEM_ID = "__agy_spells_item__";
  const DRAWER_ID = "__agy_spells_drawer__";
  const STYLE_ID = "__agy_spells_style__";
  const API_PORT = Number(window.__AGY_SPELLS_PORT__) || 18762;
  const API_TOKEN = window.__AGY_SPELLS_TOKEN__ || "";
  const API = "http://127.0.0.1:" + API_PORT;

  const existingRoot = document.getElementById(ROOT_ID);
  if (
    existingRoot &&
    existingRoot.dataset.version === PANEL_VERSION &&
    existingRoot.dataset.port === String(API_PORT) &&
    existingRoot.dataset.token === API_TOKEN &&
    document.querySelector(BTN_SEL)
  ) {
    window.__agy_spells_ver = PANEL_VERSION;
    return "already-injected";
  }

  if (window.__agy_spells_cleanup) {
    try { window.__agy_spells_cleanup(); } catch (_) {}
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
  .as-composer-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;margin:0;border:0;border-radius:9999px;background:transparent;color:inherit;opacity:.72;cursor:pointer;flex:0 0 28px;transition:background-color .15s,opacity .15s;outline:none}
  .as-composer-btn:hover{background:rgba(128,128,128,.16);opacity:1}
  .as-composer-btn:focus-visible{box-shadow:0 0 0 2px rgba(125,138,255,.55);opacity:1}
  .as-composer-btn svg{width:18px;height:18px;display:block}

  #${ROOT_ID}{
    --as-bg:#ffffff;--as-fg:#1f2430;--as-sub:#6b7280;--as-border:#dfe3f5;
    --as-hover:#f1f3ff;--as-accent:#5b63d8;--as-input:#fafbff;--as-danger:#c0392b;
    position:fixed;left:-9999px;top:-9999px;z-index:2147482999;
    display:none;flex-direction:column;overflow:hidden;
    border:1px solid var(--as-border);border-radius:14px;padding:0;color:var(--as-fg);background:var(--as-bg);
    width:min(420px,calc(100vw - 24px));max-height:min(84vh,760px);box-shadow:0 14px 40px rgba(20,25,60,.22);
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:12px;
  }
  #${ROOT_ID}.open{display:flex}
  html.theme-dark #${ROOT_ID},body.theme-dark #${ROOT_ID},body.vscode-dark #${ROOT_ID},html.vscode-dark #${ROOT_ID},[data-theme="dark"] #${ROOT_ID}{
    --as-bg:#1e2130;--as-fg:#e7e9f5;--as-sub:#9aa1bd;--as-border:#34384d;
    --as-hover:#282c40;--as-accent:#9aa2ff;--as-input:#191c28;--as-danger:#ff7a6e;
  }
  #${ROOT_ID} .as-head{display:flex;align-items:center;justify-content:space-between;padding:7px 10px 6px 8px;border-bottom:1px solid var(--as-border);flex:0 0 auto}
  #${ROOT_ID} .as-head-left{display:flex;align-items:center;gap:4px;min-width:0}
  #${ROOT_ID} .as-title{font-size:13px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #${ROOT_ID} .as-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--as-sub);cursor:pointer;flex:0 0 24px;transition:background-color .15s,color .15s}
  #${ROOT_ID} .as-icon-btn:hover{background:var(--as-hover);color:var(--as-fg);border-color:transparent}
  #${ROOT_ID} .as-icon-btn[aria-expanded="true"]{background:var(--as-hover);color:var(--as-accent)}
  #${ROOT_ID} .as-icon-btn svg{width:14px;height:14px;display:block}
  #${ROOT_ID} .as-x{border:0;background:transparent;color:var(--as-sub);font-size:14px;line-height:1;cursor:pointer;padding:4px 5px;border-radius:6px}
  #${ROOT_ID} .as-x:hover{background:var(--as-hover);color:var(--as-fg)}
  #${ROOT_ID} .as-settings{display:none;flex-direction:column;gap:7px;padding:9px 12px;background:var(--as-hover);border-bottom:1px solid var(--as-border);flex:0 0 auto;font-size:11px}
  #${ROOT_ID} .as-settings.open{display:flex}
  #${ROOT_ID} .as-set-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  #${ROOT_ID} .as-set-foot{justify-content:space-between}
  #${ROOT_ID} .as-set-field{display:inline-flex;align-items:center;gap:5px;color:var(--as-sub);white-space:nowrap}
  #${ROOT_ID} .as-settings input[type=text],#${ROOT_ID} .as-settings input[type=number]{width:56px;padding:3px 4px;text-align:center;background:var(--as-bg)}
  #${ROOT_ID} .as-preset-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap;color:var(--as-sub)}
  #${ROOT_ID} .as-preset-chip{padding:1px 7px;border-radius:999px;font-size:10.5px;background:var(--as-bg);border:1px solid var(--as-border);color:var(--as-fg);cursor:pointer}
  #${ROOT_ID} .as-preset-chip:hover{border-color:var(--as-accent);color:var(--as-accent)}
  #${ROOT_ID} .as-preset-chip.active{background:var(--as-accent);border-color:var(--as-accent);color:#fff}
  #${ROOT_ID} .as-warn{color:#b45309;font-size:10.5px;line-height:1.35}
  html.theme-dark #${ROOT_ID} .as-warn,body.theme-dark #${ROOT_ID} .as-warn,body.vscode-dark #${ROOT_ID} .as-warn,html.vscode-dark #${ROOT_ID} .as-warn,[data-theme="dark"] #${ROOT_ID} .as-warn{color:#fbbf24}
  #${ROOT_ID} .as-error-box{border:1px solid var(--as-danger);border-radius:8px;padding:8px 10px;background:rgba(192,57,43,.08);color:var(--as-danger);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}
  #${ROOT_ID} .as-check{display:inline-flex;align-items:center;gap:5px;cursor:pointer;color:var(--as-fg)}
  #${ROOT_ID} .as-check input{margin:0;accent-color:var(--as-accent)}
  #${ROOT_ID} .as-body{padding:8px 12px 10px;overflow:auto;flex:1 1 auto;min-height:0}
  #${ROOT_ID} .as-toolbar{display:flex;gap:6px;align-items:center;flex-wrap:nowrap;margin-bottom:6px}
  #${ROOT_ID} .as-search-wrap{position:relative;flex:1 1 auto;min-width:110px;display:flex}
  #${ROOT_ID} .as-search-wrap svg{position:absolute;left:7px;top:50%;transform:translateY(-50%);width:12px;height:12px;color:var(--as-sub);pointer-events:none}
  #${ROOT_ID} .as-search-wrap .as-search{width:100%;padding-left:23px}
  #${ROOT_ID} input,#${ROOT_ID} button,#${ROOT_ID} textarea{font:inherit}
  #${ROOT_ID} input[type=text],#${ROOT_ID} input[type=number],#${ROOT_ID} textarea{
    background:var(--as-input);color:var(--as-fg);border:1px solid var(--as-border);border-radius:6px;padding:4px 8px;outline:none
  }
  #${ROOT_ID} input:focus,#${ROOT_ID} textarea:focus{border-color:var(--as-accent)}
  #${ROOT_ID} input[type=checkbox]{accent-color:var(--as-accent)}
  #${ROOT_ID} button{border:1px solid var(--as-border);background:var(--as-bg);color:var(--as-fg);border-radius:6px;padding:4px 9px;font-size:11px;line-height:1.4;cursor:pointer;transition:border-color .15s,background-color .15s}
  #${ROOT_ID} button:hover{border-color:var(--as-accent)}
  #${ROOT_ID} .as-primary{background:var(--as-accent);color:#fff;border-color:var(--as-accent)}
  #${ROOT_ID} .as-primary:hover{filter:brightness(1.06)}
  #${ROOT_ID} .as-danger{color:var(--as-danger)}
  #${ROOT_ID} .as-form{display:none;gap:6px;grid-template-columns:1fr 1fr;margin:6px 0 8px;padding:8px;border:1px dashed var(--as-border);border-radius:8px}
  #${ROOT_ID} .as-form.open{display:grid}
  #${ROOT_ID} .as-form textarea{grid-column:1/-1;min-height:48px;resize:vertical}
  #${ROOT_ID} .as-form .as-wide{grid-column:1/-1;display:flex;gap:6px;justify-content:flex-end}
  #${ROOT_ID} .as-list{display:flex;flex-direction:column;gap:5px;margin-top:6px}
  #${ROOT_ID} .as-row{border:1px solid var(--as-border);border-radius:8px;padding:6px 9px;background:var(--as-input)}
  #${ROOT_ID} .as-row-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
  #${ROOT_ID} .as-name{font-size:12px;font-weight:650;color:var(--as-fg)}
  #${ROOT_ID} .as-trigger{font-size:10px;color:var(--as-accent);border:1px solid var(--as-border);border-radius:999px;padding:0 6px;margin-left:6px}
  #${ROOT_ID} .as-text{margin:3px 0 2px;font-size:11px;line-height:1.4;color:var(--as-fg);white-space:pre-wrap}
  #${ROOT_ID} .as-tags{font-size:10px;color:var(--as-sub)}
  #${ROOT_ID} .as-actions{display:flex;gap:4px;flex:0 0 auto}
  #${ROOT_ID} .as-actions button{padding:2px 7px}
  #${ROOT_ID} .as-actions .as-fill{padding:2px 10px}
  #${ROOT_ID} .as-hint{margin-top:6px;font-size:10.5px;line-height:1.4;color:var(--as-sub)}

  #${DRAWER_ID}{
    --as-bg:#fffeff;--as-fg:#131317;--as-border:rgba(19,19,23,.09);--as-hover:rgba(91,99,216,.10);--as-sub:#6b7280;--as-accent:#5b63d8;
    position:fixed;z-index:2147483000;overflow:hidden;
    background:var(--as-bg);color:var(--as-fg);border:1px solid var(--as-border);
    border-radius:10px;box-shadow:0 16px 38px -8px rgba(19,19,23,.14),0 4px 12px rgba(19,19,23,.06);
    padding:0;display:none;flex-direction:column;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  }
  html.theme-dark #${DRAWER_ID},body.theme-dark #${DRAWER_ID},body.vscode-dark #${DRAWER_ID},html.vscode-dark #${DRAWER_ID},[data-theme="dark"] #${DRAWER_ID}{
    --as-bg:#1e2130;--as-fg:#e7e9f5;--as-border:#34384d;--as-hover:rgba(154,162,255,.16);--as-sub:#9aa1bd;--as-accent:#9aa2ff;
    box-shadow:0 16px 38px -8px rgba(0,0,0,.45),0 4px 12px rgba(0,0,0,.3);
  }
  #${DRAWER_ID}.show{display:flex}
  #${DRAWER_ID} .as-drawer-list{max-height:200px;overflow-y:auto;width:100%;padding:4px 0;box-sizing:border-box}
  #${DRAWER_ID} .as-item{padding:4px 10px;margin:0 4px;border-radius:6px;cursor:pointer;display:flex;align-items:center;gap:8px;min-height:26px;box-sizing:border-box;font-size:12.5px;line-height:18px}
  #${DRAWER_ID} .as-item.sel,#${DRAWER_ID} .as-item[aria-selected="true"]{background:var(--as-hover)}
  #${DRAWER_ID} .as-item .as-icon{width:14px;height:14px;flex:0 0 14px;color:var(--as-sub);display:inline-flex;align-items:center;justify-content:center}
  #${DRAWER_ID} .as-item.sel .as-icon,#${DRAWER_ID} .as-item[aria-selected="true"] .as-icon{color:var(--as-accent)}
  #${DRAWER_ID} .as-item .as-icon svg{width:14px;height:14px;display:block}
  #${DRAWER_ID} .as-item .as-name{font-size:12.5px;font-weight:500;color:var(--as-fg);white-space:nowrap;flex:0 0 auto}
  #${DRAWER_ID} .as-item .as-trig{font-size:11.5px;color:var(--as-accent);white-space:nowrap;flex:0 0 auto;opacity:.85}
  #${DRAWER_ID} .as-item .as-preview{font-size:12px;color:var(--as-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto;min-width:0}
  #${DRAWER_ID} .as-foot{font-size:10.5px;color:var(--as-sub);padding:3px 10px 4px;border-top:1px solid var(--as-border);line-height:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
  .as-toast-wrap{position:fixed;right:22px;bottom:22px;z-index:2147483001;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none;max-width:min(420px,80vw)}
  .as-toast{background:#2f3350;color:#fff;padding:9px 14px;border-radius:8px;font-size:13px;line-height:1.4;box-shadow:0 8px 24px rgba(0,0,0,.25);word-break:break-word}
  `;
  document.head.appendChild(style);

  let spells = [];
  let settings = { prefix: "#", maxResults: 8, autoSpace: false, caseSensitive: false };
  let results = [];
  let selected = 0;
  let activeEditor = null;
  let lastActiveEditor = null;
  let prefixRange = null;
  let drawerOpen = false;
  let disposed = false;
  let editingId = null;
  let insertSeq = 0;
  let queueReady = false;
  let pollInFlight = false;
  let pollAgain = false;
  let pollTimer = null;
  let menuTimer = null;
  let keepAliveTimer = null;
  let menuObserver = null;
  let savedEditorEl = null;
  let savedCaret = null;
  let ignoreInputUntil = 0;
  let dismissedRangeKey = null;
  let lastError = "";
  let formSaving = false;
  let settingsSaving = false;
  let resetting = false;
  let resetArmedUntil = 0;
  let resetTimer = null;
  let popoverAnchor = null;
  let popoverObserver = null;

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.dataset.version = PANEL_VERSION;
  root.dataset.port = String(API_PORT);
  root.dataset.token = API_TOKEN;
  root.innerHTML = `
    <div class="as-head">
      <div class="as-head-left">
        <button class="as-icon-btn as-settings-btn" type="button" data-act="settings" title="设置" aria-label="设置" aria-expanded="false" aria-controls="${ROOT_ID}_settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </button>
        <div class="as-title">🪄 常用咒语抽屉</div>
      </div>
      <button class="as-x" data-act="close" title="关闭">✕</button>
    </div>
    <div class="as-settings" id="${ROOT_ID}_settings">
      <div class="as-set-row">
        <label class="as-set-field"><span>触发前缀</span><input class="as-prefix" type="text" maxlength="12" /></label>
        <label class="as-set-field"><span>最多显示</span><input class="as-max" type="number" min="1" max="30" /></label>
      </div>
      <div class="as-preset-row">
        <span>快捷前缀：</span>
        <button type="button" class="as-preset-chip" data-preset="#">#</button>
        <button type="button" class="as-preset-chip" data-preset="//">//</button>
        <button type="button" class="as-preset-chip" data-preset="::">::</button>
        <button type="button" class="as-preset-chip" data-preset="!">!</button>
        <button type="button" class="as-preset-chip" data-preset=";">;</button>
      </div>
      <div class="as-warn" style="display:none">提示：当前前缀为 <b>/</b>，会与 Antigravity 原生斜杠命令重叠冲突，建议改用 <b>#</b>、<b>//</b> 或 <b>::</b>。</div>
      <div class="as-set-row as-set-foot">
        <label class="as-check"><input class="as-space" type="checkbox" /> 填入后自动补空格</label>
        <button class="as-primary" data-act="save-settings">保存设置</button>
      </div>
    </div>
    <div class="as-body">
      <div class="as-toolbar">
        <div class="as-search-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>
          </svg>
          <input class="as-search" type="text" placeholder="搜索名称 / 触发词 / 正文" />
        </div>
        <button data-act="new">＋ 新增</button>
        <button data-act="reset">恢复默认</button>
      </div>
      <div class="as-form">
        <input class="as-f-name" type="text" placeholder="名称，如：只改这处" />
        <input class="as-f-trigger" type="text" placeholder="触发词，如：only" />
        <textarea class="as-f-text" placeholder="咒语正文（填入内容）"></textarea>
        <input class="as-f-tags" type="text" placeholder="标签，用逗号分隔（可选）" />
        <div class="as-wide">
          <button data-act="cancel-form">取消</button>
          <button class="as-primary" data-act="save-form">保存</button>
        </div>
      </div>
      <div class="as-list"></div>
      <div class="as-hint">在输入框敲 <b class="as-prefix-text">#</b> + 触发词，↑↓ 选择，Enter/Tab 发送，Shift+Enter 仅填入；Esc 关闭。</div>
    </div>`;
  document.body.appendChild(root);

  const drawer = document.createElement("div");
  drawer.id = DRAWER_ID;
  drawer.setAttribute("role", "listbox");
  drawer.setAttribute("aria-label", "常用咒语候选列表");
  document.body.appendChild(drawer);
  if (typeof ResizeObserver !== "undefined") {
    popoverObserver = new ResizeObserver(() => positionPopover());
    popoverObserver.observe(root);
  }

  const $ = (sel) => root.querySelector(sel);
  const searchInput = $(".as-search");
  const listEl = $(".as-list");
  const formEl = $(".as-form");
  const fName = $(".as-f-name");
  const fTrigger = $(".as-f-trigger");
  const fText = $(".as-f-text");
  const fTags = $(".as-f-tags");
  const prefixInput = $(".as-prefix");
  const maxInput = $(".as-max");
  const spaceInput = $(".as-space");
  const settingsEl = $(".as-settings");
  const settingsBtn = $(".as-settings-btn");
  const prefixWarnEl = $(".as-warn");

  function syncPrefixUI() {
    const p = prefixInput.value.trim() || "#";
    if (prefixWarnEl) prefixWarnEl.style.display = p === "/" ? "block" : "none";
    root.querySelectorAll(".as-preset-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.preset === p);
    });
  }

  function isSettingsOpen() {
    return settingsEl.classList.contains("open");
  }

  function setSettingsOpen(open) {
    const next = Boolean(open);
    settingsEl.classList.toggle("open", next);
    settingsBtn.setAttribute("aria-expanded", String(next));
    requestAnimationFrame(() => positionPopover());
  }

  function toast(message) {
    let wrap = document.body.querySelector(":scope > .as-toast-wrap");
    if (!wrap) {
      document.querySelectorAll(".as-toast-wrap").forEach((n) => n.remove());
      wrap = document.createElement("div");
      wrap.className = "as-toast-wrap";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "as-toast";
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      try {
        el.remove();
        if (wrap && !wrap.childElementCount) wrap.remove();
      } catch (_) {}
    }, 2400);
  }

  async function api(endpoint, method = "GET", body, timeoutMs = 8000) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(API + endpoint, {
        method,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "X-Agy-Spells-Token": API_TOKEN,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl?.signal,
      });
      let data = {};
      try { data = await res.json(); } catch (_) {}
      if (!res.ok || data.ok === false) throw new Error(data.error || "HTTP " + res.status);
      return data;
    } catch (err) {
      if (err?.name === "AbortError") throw new Error("请求后端超时");
      throw err;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function scoreSpell(spell, q, caseSensitive) {
    if (!q) return 1;
    const norm = caseSensitive ? (v) => String(v || "") : (v) => String(v || "").toLowerCase();
    const prefix = norm(settings.prefix || "#");
    const trigger = norm(spell.trigger);
    const prefixed = prefix + trigger;
    const name = norm(spell.name);
    const text = norm(spell.text);
    const tags = (spell.tags || []).map(norm);
    if (trigger === q || prefixed === q) return 100;
    if (trigger.startsWith(q) || prefixed.startsWith(q)) return 80;
    if (name === q) return 70;
    if (name.startsWith(q)) return 60;
    if (trigger.includes(q) || prefixed.includes(q)) return 50;
    if (tags.some((t) => t.includes(q))) return 40;
    if (name.includes(q)) return 30;
    if (text.includes(q)) return 20;
    return 0;
  }

  function rankSpells(query, limit = 100) {
    const raw = String(query || "").trim();
    const cs = Boolean(settings.caseSensitive);
    const q = cs ? raw : raw.toLowerCase();
    return spells
      .map((s) => ({ s, n: scoreSpell(s, q, cs) }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || String(a.s.name).localeCompare(String(b.s.name), "zh-CN"))
      .slice(0, limit)
      .map((x) => x.s);
  }

  async function refresh() {
    try {
      const [spellData, configData] = await Promise.all([
        api("/api/spells?limit=100"),
        api("/api/config"),
      ]);
      if (disposed) return;
      lastError = "";
      spells = Array.isArray(spellData.spells) ? spellData.spells : [];
      settings = configData.settings || settings;
      prefixInput.value = settings.prefix || "#";
      maxInput.value = String(settings.maxResults || 8);
      spaceInput.checked = Boolean(settings.autoSpace);
      $(".as-prefix-text").textContent = settings.prefix || "#";
      syncPrefixUI();
      renderManagement();
      if (drawerOpen) updateDrawer();
    } catch (err) {
      if (disposed) return;
      lastError = err?.message || "无法连接本地后端";
      console.error("[agy-spells]", err);
      renderManagement();
    }
  }

  function renderManagement() {
    const query = searchInput.value;
    const items = rankSpells(query, 100);
    listEl.textContent = "";
    if (lastError) {
      const box = document.createElement("div");
      box.className = "as-error-box";
      const msg = document.createElement("span");
      msg.textContent = "后端连接失败：" + lastError;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "重试";
      retry.addEventListener("click", () => refresh());
      box.append(msg, retry);
      listEl.appendChild(box);
      if (items.length === 0) {
        positionPopover();
        return;
      }
    }
    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "as-hint";
      empty.textContent = query.trim() ? "没有匹配的咒语。" : "暂无咒语，点击「＋ 新增」添加。";
      listEl.appendChild(empty);
      positionPopover();
      return;
    }
    for (const spell of items) {
      const row = document.createElement("div");
      row.className = "as-row";
      const top = document.createElement("div");
      top.className = "as-top as-row-top";
      const label = document.createElement("div");
      const name = document.createElement("span");
      name.className = "as-name";
      name.textContent = spell.name;
      const trigger = document.createElement("span");
      trigger.className = "as-trigger";
      trigger.textContent = settings.prefix + spell.trigger;
      label.appendChild(name);
      label.appendChild(trigger);
      const actions = document.createElement("div");
      actions.className = "as-actions";
      const editBtn = document.createElement("button");
      editBtn.textContent = "编辑";
      editBtn.addEventListener("click", () => fillForm(spell));
      const insertBtn = document.createElement("button");
      insertBtn.textContent = "填入";
      insertBtn.title = "仅填入输入框，不自动发送";
      insertBtn.addEventListener("click", async () => {
        if (insertBtn.disabled) return;
        insertBtn.disabled = true;
        try {
          await api("/api/inserts", "POST", { text: spell.text, source: "panel", send: false });
          closeDialog();
          pollInsertQueue();
        } catch (err) {
          toast("填入失败：" + err.message);
        } finally {
          insertBtn.disabled = false;
        }
      });
      const sendBtn = document.createElement("button");
      sendBtn.textContent = "发送";
      sendBtn.className = "as-fill as-primary";
      sendBtn.title = "一键填入并发送";
      sendBtn.addEventListener("click", async () => {
        if (sendBtn.disabled) return;
        sendBtn.disabled = true;
        try {
          await api("/api/inserts", "POST", { text: spell.text, source: "panel", send: true });
          closeDialog();
          pollInsertQueue();
        } catch (err) {
          toast("发送失败：" + err.message);
        } finally {
          sendBtn.disabled = false;
        }
      });
      const delBtn = document.createElement("button");
      delBtn.className = "as-danger";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", async () => {
        if (delBtn.disabled) return;
        delBtn.disabled = true;
        try {
          await api("/api/spells/" + encodeURIComponent(spell.id), "DELETE");
          await refresh();
          toast("已删除：" + spell.name);
        } catch (err) {
          toast("删除失败：" + err.message);
          delBtn.disabled = false;
        }
      });
      actions.append(editBtn, insertBtn, sendBtn, delBtn);
      top.append(label, actions);
      const text = document.createElement("div");
      text.className = "as-text";
      text.textContent = spell.text;
      const tags = document.createElement("div");
      tags.className = "as-tags";
      tags.textContent = (spell.tags || []).map((t) => "#" + t).join(" ");
      row.append(top, text, tags);
      listEl.appendChild(row);
    }
    positionPopover();
  }

  function fillForm(spell) {
    setSettingsOpen(false);
    editingId = spell.id;
    fName.value = spell.name || "";
    fTrigger.value = spell.trigger || "";
    fText.value = spell.text || "";
    fTags.value = (spell.tags || []).join(", ");
    formEl.classList.add("open");
    try { formEl.scrollIntoView({ block: "nearest" }); } catch (_) {}
    fName.focus();
    requestAnimationFrame(() => positionPopover());
  }

  function clearForm() {
    editingId = null;
    fName.value = "";
    fTrigger.value = "";
    fText.value = "";
    fTags.value = "";
    formEl.classList.remove("open");
    requestAnimationFrame(() => positionPopover());
  }

  const POPOVER_GAP = 10;
  function isPopoverOpen() {
    return root.classList.contains("open");
  }

  function syncPopoverButtonState() {
    const open = isPopoverOpen();
    document.querySelectorAll(BTN_SEL).forEach((btn) => {
      btn.setAttribute("aria-expanded", String(open));
    });
  }

  function positionPopover() {
    if (disposed || !isPopoverOpen()) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const margin = 10;
    let rect = null;
    if (popoverAnchor && popoverAnchor.isConnected) {
      try { rect = popoverAnchor.getBoundingClientRect(); } catch (_) { rect = null; }
    }
    if (!rect || (!rect.width && !rect.height && !rect.right)) {
      const fallback = document.querySelector(BTN_SEL);
      if (fallback) {
        popoverAnchor = fallback;
        try { rect = fallback.getBoundingClientRect(); } catch (_) { rect = null; }
      }
    }
    const w = root.offsetWidth || Math.min(400, vw - 24);
    const h = root.offsetHeight || 320;
    let left;
    let top;
    if (rect) {
      // 非侵入式：贴着图标右侧弹出，底边与按钮对齐；空间不够时回退到视口内。
      left = rect.right + POPOVER_GAP;
      top = rect.bottom - h;
    } else {
      left = vw - w - margin;
      top = vh - h - margin;
    }
    if (left + w > vw - margin) left = vw - w - margin;
    if (left < margin) left = margin;
    if (top < margin) top = margin;
    if (top + h > vh - margin) top = vh - h - margin;
    if (top < margin) top = margin;
    root.style.left = Math.round(left) + "px";
    root.style.top = Math.round(top) + "px";
  }

  function openDialog(anchor) {
    closeDrawer();
    if (anchor) popoverAnchor = anchor;
    root.classList.add("open");
    syncPopoverButtonState();
    refresh();
    positionPopover();
    requestAnimationFrame(() => positionPopover());
  }

  function closeDialog() {
    if (!isPopoverOpen()) return;
    root.classList.remove("open");
    setSettingsOpen(false);
    syncPopoverButtonState();
    if (resetArmedUntil) disarmReset();
    clearForm();
  }

  // ---------- 前缀抽屉 ----------
  function editorInfo(el) {
    if (!el || el.nodeType !== 1) {
      // 文本节点等：回退到父元素
      el = el && el.parentElement ? el.parentElement : null;
    }
    if (!el || el.nodeType !== 1) return null;
    if (root.contains(el) || drawer.contains(el)) return null;
    if (el instanceof HTMLTextAreaElement) return { type: "value", el };
    if (el instanceof HTMLInputElement && /^(text|search)$/i.test(el.type || "")) {
      return { type: "value", el };
    }
    const ce = el.closest ? el.closest('[contenteditable="true"], [contenteditable="plaintext-only"], [contenteditable=""]') : null;
    if (ce) return { type: "contenteditable", el: ce };
    if (el.isContentEditable) return { type: "contenteditable", el };
    return null;
  }

  function selectionIn(el) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (range.startContainer !== el && !el.contains(range.startContainer)) return null;
    return range;
  }

  function offsetOfPoint(el, node, offset) {
    try {
      const pre = document.createRange();
      pre.selectNodeContents(el);
      pre.setEnd(node, offset);
      return pre.toString().length;
    } catch (_) {
      return 0;
    }
  }

  function beforeCaret(info) {
    if (info.type === "value") {
      return { text: info.el.value || "", caret: Number(info.el.selectionStart) || 0 };
    }
    const text = info.el.textContent || "";
    const range = selectionIn(info.el);
    if (range) {
      return { text, caret: Math.min(offsetOfPoint(info.el, range.startContainer, range.startOffset), text.length) };
    }
    const caret = savedEditorEl === info.el && typeof savedCaret === "number"
      ? Math.max(0, Math.min(savedCaret, text.length))
      : text.length;
    return { text, caret };
  }

  function rangeKey(info, ctx) {
    if (!info || !ctx) return null;
    return `${ctx.start}:${ctx.end}:${ctx.query}`;
  }

  function rememberSelection() {
    if (disposed) return;
    const info = editorInfo(document.activeElement);
    if (!info) return;
    lastActiveEditor = info;
    savedEditorEl = info.el;
    if (info.type === "value") {
      savedCaret = Number(info.el.selectionStart) || 0;
    } else {
      const range = selectionIn(info.el);
      if (range) savedCaret = offsetOfPoint(info.el, range.startContainer, range.startOffset);
    }
    if (drawerOpen && activeEditor && activeEditor.el === info.el && performance.now() >= ignoreInputUntil) {
      const ctx = extractContext(info) || blockStartContext(info);
      if (!ctx) {
        dismissedRangeKey = null;
        closeDrawer();
      } else {
        prefixRange = ctx;
        updateDrawer();
      }
    }
  }

  function extractContext(info) {
    const { text, caret } = beforeCaret(info);
    return extractPrefixContext(text, caret, settings.prefix || "#");
  }

  // Lexical 等富文本会把每行包在 <p> 里，Range.toString() 在段落间不带换行；
  // 这里补一条「当前块行首」判定，保证新段落开头的 /触发词 也能弹出抽屉。
  function blockStartContext(info) {
    if (info.type !== "contenteditable") return null;
    const range = selectionIn(info.el);
    if (!range) return null;
    const node = range.startContainer;
    const host = node.nodeType === 1 ? node : node.parentElement;
    if (!host) return null;
    const block = host.closest("p, li, blockquote, pre, h1, h2, h3, h4, h5, h6, div");
    if (!block || block === info.el || !info.el.contains(block)) return null;
    const pre = range.cloneRange();
    pre.selectNodeContents(block);
    pre.setEnd(range.startContainer, range.startOffset);
    const blockText = pre.toString();
    const prefix = settings.prefix || "#";
    const ctx = extractPrefixContext(blockText, blockText.length, prefix);
    if (!ctx) return null;
    const caret = beforeCaret(info).caret;
    const start = caret - blockText.length + ctx.start;
    if (start < 0) return null;
    return { start, end: caret, query: ctx.query };
  }

  function extractPrefixContext(text, caret, prefix) {
    const src = String(text || "");
    const end = Math.max(0, Math.min(Number(caret) || 0, src.length));
    const p = String(prefix || "#");
    if (!p || end < p.length) return null;
    const idx = src.lastIndexOf(p, end - p.length);
    if (idx < 0) return null;
    if (idx > 0 && !/\s/.test(src[idx - 1])) return null;
    const query = src.slice(idx + p.length, end);
    if (/\s/.test(query)) return null;
    return { start: idx, end, query };
  }

  function filterForDrawer(query) {
    const limit = Math.max(1, Math.min(30, Number(settings.maxResults) || 8));
    return rankSpells(query, limit);
  }

  function caretRect(info) {
    if (info.type === "value") {
      const r = info.el.getBoundingClientRect();
      return { left: r.left, top: r.bottom + 6, right: r.right, bottom: r.bottom };
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount) {
      const r = sel.getRangeAt(0).getBoundingClientRect();
      if (r.width || r.height || r.top) return r;
    }
    return info.el.getBoundingClientRect();
  }

  function positionDrawer(info) {
    const composer = info?.el?.closest?.('[data-testid="agent-input-box"]') || null;
    const h = drawer.offsetHeight || 200;
    if (composer) {
      // 对齐官方 / 菜单：与输入框等宽、左对齐，贴在输入框正上方 8px（bottom-full mb-2）。
      const br = composer.getBoundingClientRect();
      const width = Math.max(240, Math.min(br.width, window.innerWidth - 16));
      const left = Math.max(8, Math.min(br.left, window.innerWidth - width - 8));
      let top = br.top - h - 8;
      if (top < 8) {
        const below = br.bottom + 8;
        top = below + h <= window.innerHeight - 8 ? below : 8;
      }
      drawer.style.left = Math.round(left) + "px";
      drawer.style.top = Math.round(top) + "px";
      drawer.style.width = Math.round(width) + "px";
      return;
    }
    const r = caretRect(info);
    const width = Math.min(480, Math.max(240, window.innerWidth - 16));
    const left = Math.max(8, Math.min(Number(r.left) || 8, window.innerWidth - width - 8));
    const below = Number(r.bottom) + 8;
    const above = Number(r.top) - h - 8;
    const top = above >= 8 ? above : (below + h <= window.innerHeight - 8 ? below : Math.max(8, window.innerHeight - h - 8));
    drawer.style.left = Math.round(left) + "px";
    drawer.style.top = Math.round(top) + "px";
    drawer.style.width = Math.round(width) + "px";
  }

  function renderDrawer() {
    drawer.textContent = "";
    const listWrap = document.createElement("div");
    listWrap.className = "as-drawer-list";
    let selEl = null;
    for (let i = 0; i < results.length; i++) {
      const spell = results[i];
      const item = document.createElement("div");
      const isSel = i === selected;
      item.className = "as-item" + (isSel ? " sel" : "");
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(isSel));
      const icon = document.createElement("span");
      icon.className = "as-icon";
      icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 19.5z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>`;
      const trig = document.createElement("span");
      trig.className = "as-trig";
      trig.textContent = settings.prefix + spell.trigger;
      const name = document.createElement("span");
      name.className = "as-name";
      name.textContent = spell.name;
      const preview = document.createElement("span");
      preview.className = "as-preview";
      preview.textContent = String(spell.text || "").replace(/\s+/g, " ").trim();
      item.append(icon, name, trig, preview);
      item.addEventListener("mouseenter", () => {
        if (selected === i) return;
        selected = i;
        listWrap.querySelectorAll(".as-item").forEach((node, n) => {
          const active = n === selected;
          node.classList.toggle("sel", active);
          node.setAttribute("aria-selected", String(active));
        });
      });
      item.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        chooseSpell(spell, !ev.shiftKey);
      });
      if (isSel) selEl = item;
      listWrap.appendChild(item);
    }
    drawer.appendChild(listWrap);
    const foot = document.createElement("div");
    foot.className = "as-foot";
    foot.textContent = "↑↓ 选择 · Enter/Tab 发送 · Shift+Enter 仅填入 · Esc 关闭";
    drawer.appendChild(foot);
    if (selEl) {
      try { selEl.scrollIntoView({ block: "nearest" }); } catch (_) {}
    }
  }

  function updateDrawer() {
    results = filterForDrawer(prefixRange ? prefixRange.query : "");
    if (results.length === 0) {
      closeDrawer();
      return false;
    }
    if (selected >= results.length) selected = 0;
    renderDrawer();
    drawer.classList.add("show");
    if (activeEditor) positionDrawer(activeEditor);
    return true;
  }

  function openDrawer(info) {
    if (isPopoverOpen()) closeDialog();
    activeEditor = info;
    drawerOpen = true;
    selected = 0;
    updateDrawer();
  }

  function closeDrawer() {
    drawerOpen = false;
    activeEditor = null;
    prefixRange = null;
    drawer.classList.remove("show");
  }

  function locateOffset(el, offset) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    let total = 0;
    while ((node = walker.nextNode())) {
      const len = node.nodeValue ? node.nodeValue.length : 0;
      if (offset >= total && offset <= total + len) {
        return { node, offset: offset - total };
      }
      total += len;
    }
    // 没有文本节点（空编辑器/空段落）：定位到最内层块的开头
    let host = el;
    while (host.firstElementChild && host.firstElementChild.tagName !== "BR") {
      host = host.firstElementChild;
    }
    return { node: host, offset: 0 };
  }

  function setSelectionOffsets(el, start, end) {
    const from = locateOffset(el, start);
    const to = locateOffset(el, end);
    const range = document.createRange();
    range.setStart(from.node, from.offset);
    range.setEnd(to.node, to.offset);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function replaceEditorRange(info, start, end, text) {
    if (info.type === "value") {
      const el = info.el;
      const value = el.value || "";
      const s = Math.max(0, Math.min(start, value.length));
      const e = Math.max(s, Math.min(end, value.length));
      const next = value.slice(0, s) + text + value.slice(e);
      const proto = el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(el, next);
      else el.value = next;
      el.setSelectionRange(s + text.length, s + text.length);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
      savedEditorEl = el;
      savedCaret = s + text.length;
      lastActiveEditor = info;
      return;
    }

    const el = info.el;
    const full = el.textContent || "";
    const s = Math.max(0, Math.min(start, full.length));
    const e = Math.max(s, Math.min(end, full.length));
    ignoreInputUntil = performance.now() + 180;
    try { el.focus({ preventScroll: true }); } catch (_) { try { el.focus(); } catch (_) {} }
    setSelectionOffsets(el, s, e);

    // 首选 execCommand("insertText")：触发原生 beforeinput/input 事件，
    // Lexical 等富文本编辑器（Antigravity 的聊天输入框）才能同步内部状态。
    let inserted = false;
    try {
      inserted = document.execCommand("insertText", false, text);
    } catch (_) {
      inserted = false;
    }
    if (inserted) {
      savedEditorEl = el;
      savedCaret = s + text.length;
      lastActiveEditor = info;
      return;
    }

    // 兜底：直接改 DOM 并派发事件
    try { setSelectionOffsets(el, s, e); } catch (_) {}
    const from = locateOffset(el, s);
    const to = locateOffset(el, e);
    const range = document.createRange();
    range.setStart(from.node, from.offset);
    range.setEnd(to.node, to.offset);
    range.deleteContents();
    const textNode = document.createTextNode(text);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.collapse(true);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
    try {
      el.dispatchEvent(new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: text,
      }));
    } catch (_) {}
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    savedEditorEl = el;
    savedCaret = s + text.length;
    lastActiveEditor = info;
  }

  function insertTextNow(info, start, end, text) {
    const payload = settings.autoSpace && !/\s$/.test(text) ? text + " " : text;
    replaceEditorRange(info, start, end, payload);
    return payload;
  }

  function findSendButton(info) {
    const scope = info?.el?.closest?.('[data-testid="agent-input-box"]') || document;
    const list = [...scope.querySelectorAll('[data-testid="send-button"], button[aria-label="Send message"], button[aria-label="Send"]')];
    return list.find((b) => b.isConnected && !b.disabled && b.getAttribute("aria-disabled") !== "true" && b.getBoundingClientRect().width > 0) || null;
  }

  async function waitForSendButton(info, timeoutMs = 1800) {
    const deadline = performance.now() + timeoutMs;
    let btn = findSendButton(info);
    while (!btn && performance.now() < deadline) {
      await new Promise((r) => setTimeout(r, 40));
      btn = findSendButton(info);
    }
    return btn;
  }

  // 填入后直接发送：等待输入框出现可用的发送按钮并点击（应用未就绪时保留在输入框里）
  async function sendCurrentEditor(info) {
    const btn = await waitForSendButton(info);
    if (!btn) return false;
    const el = info?.el;
    try { btn.click(); } catch (_) { return false; }
    await new Promise((r) => setTimeout(r, 220));
    if (el && el.isConnected) {
      const remain = info.type === "value" ? (el.value || "") : (el.textContent || "");
      if (remain.trim()) return false;
    }
    return true;
  }

  function chooseSpell(spell, send = true) {
    if (!activeEditor || !prefixRange) return;
    const info = activeEditor;
    dismissedRangeKey = null;
    insertTextNow(info, prefixRange.start, prefixRange.end, spell.text);
    closeDrawer();
    if (!send) {
      toast("已填入：" + spell.name);
      return;
    }
    sendCurrentEditor(info).then((ok) => {
      if (disposed) return;
      if (ok) toast("已发送：" + spell.name);
      else toast("已填入，请按 Enter 发送");
    });
  }

  function syncDrawerFromEditor(info) {
    if (!info || disposed || performance.now() < ignoreInputUntil) return;
    const ctx = extractContext(info) || blockStartContext(info);
    if (!ctx) {
      dismissedRangeKey = null;
      if (drawerOpen) closeDrawer();
      return;
    }
    const key = rangeKey(info, ctx);
    if (dismissedRangeKey && key === dismissedRangeKey) return;
    dismissedRangeKey = null;
    prefixRange = ctx;
    if (drawerOpen && activeEditor && activeEditor.el === info.el) {
      updateDrawer();
    } else {
      openDrawer(info);
    }
  }

  function onInput(event) {
    if (disposed) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (performance.now() < ignoreInputUntil) return;
    const info = editorInfo(event.target) || editorInfo(document.activeElement);
    if (!info) return;
    lastActiveEditor = info;
    rememberSelection();
    syncDrawerFromEditor(info);
  }

  // Lexical 会 preventDefault beforeinput 并直接改 DOM，不会派发原生 input 事件；
  // 在 keyup 上同步触发一次检测，确保 # 等前缀在任何富文本编辑器里都能即时弹出。
  function onKeyup(event) {
    if (disposed) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (
      event.key === "Escape" ||
      event.key === "Enter" ||
      event.key === "Tab" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "Shift" ||
      event.key === "Control" ||
      event.key === "Alt" ||
      event.key === "Meta"
    ) return;
    const info = editorInfo(event.target) || editorInfo(document.activeElement);
    if (!info) return;
    lastActiveEditor = info;
    rememberSelection();
    syncDrawerFromEditor(info);
  }

  function onKeydown(event) {
    if (disposed) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && isPopoverOpen()) {
      event.preventDefault();
      if (isSettingsOpen()) setSettingsOpen(false);
      else if (formEl.classList.contains("open")) clearForm();
      else closeDialog();
      return;
    }
    if (isPopoverOpen() && event.target && root.contains(event.target) && formEl.classList.contains("open")) {
      if (event.key === "Enter" && !event.shiftKey && !event.altKey) {
        const isTextarea = event.target instanceof HTMLTextAreaElement;
        if (!isTextarea || event.ctrlKey || event.metaKey) {
          event.preventDefault();
          root.querySelector('button[data-act="save-form"]')?.click();
          return;
        }
      }
    }
    if (!drawerOpen) return;
    const target = event.target;
    if (target && (root.contains(target) || drawer.contains(target))) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selected = (selected + 1) % Math.max(1, results.length);
      renderDrawer();
      if (activeEditor) positionDrawer(activeEditor);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selected = (selected - 1 + results.length) % Math.max(1, results.length);
      renderDrawer();
      if (activeEditor) positionDrawer(activeEditor);
    } else if (event.key === "Enter" || event.key === "Tab") {
      if (results.length) {
        event.preventDefault();
        event.stopPropagation();
        chooseSpell(results[selected], !event.shiftKey);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (activeEditor && prefixRange) dismissedRangeKey = rangeKey(activeEditor, prefixRange);
      closeDrawer();
    }
  }

  function onDocumentClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (isPopoverOpen() && target && !root.contains(target) && !target.closest(BTN_SEL)) {
      closeDialog();
    }
    if (!drawerOpen) return;
    if (target && drawer.contains(target)) return;
    if (activeEditor && activeEditor.el === target) return;
    closeDrawer();
  }

  function onViewportResize() {
    positionPopover();
    if (drawerOpen && activeEditor) positionDrawer(activeEditor);
  }

  function onVisibility() {
    if (document.hidden) {
      stopPolling();
      closeDrawer();
    } else {
      refresh();
      startPolling();
      positionPopover();
    }
  }

  function resolveEditorForInsert() {
    let info = lastActiveEditor;
    if (!info || !info.el || !info.el.isConnected) {
      info = editorInfo(document.activeElement);
    }
    if (info) return info;
    const selectors = [
      '[data-lexical-editor="true"][contenteditable="true"]',
      '[contenteditable="true"][role="combobox"]',
      '[contenteditable="true"][role="textbox"]',
      '[contenteditable="true"][aria-label="Message input"]',
      "textarea",
      'input[type="text"]',
      'input[type="search"]',
    ];
    const seen = new Set();
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = document.querySelectorAll(sel); } catch (_) { nodes = []; }
      for (const el of nodes) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (root.contains(el) || drawer.contains(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 60 || r.height < 10) continue;
        const found = editorInfo(el);
        if (found) return found;
      }
    }
    return null;
  }

  async function applyInsert(item) {
    const text = String(item?.text || "");
    if (!text) return false;
    const info = resolveEditorForInsert();
    if (!info) {
      toast("未找到可填入的输入框");
      return false;
    }
    const { caret } = beforeCaret(info);
    const payload = insertTextNow(info, caret, caret, text);
    lastActiveEditor = info;
    savedEditorEl = info.el;
    savedCaret = caret + payload.length;
    if (item.send) {
      const ok = await sendCurrentEditor(info);
      toast(ok ? "已发送" : "已填入，请按 Enter 发送");
      return true;
    }
    toast(item.source === "mcp" ? "MCP 咒语已填入" : "已填入");
    return true;
  }

  async function initInsertQueue() {
    try {
      const data = await api("/api/inserts?since=0");
      const items = Array.isArray(data.inserts) ? data.inserts : [];
      const maxSeq = items.reduce((m, item) => Math.max(m, Number(item?.seq) || 0), 0);
      insertSeq = Math.max(Number(data.lastSeq) || 0, maxSeq);
      queueReady = true;
      return true;
    } catch (_) {
      return false;
    }
  }

  async function pollInsertQueue() {
    if (disposed || document.hidden) return;
    if (pollInFlight) {
      pollAgain = true;
      return;
    }
    pollInFlight = true;
    try {
      if (!queueReady && !(await initInsertQueue())) return;
      const data = await api("/api/inserts?since=" + insertSeq);
      const items = Array.isArray(data.inserts) ? data.inserts : [];
      let maxSeq = insertSeq;
      for (const item of items) {
        maxSeq = Math.max(maxSeq, Number(item?.seq) || 0);
        insertSeq = Math.max(insertSeq, Number(item?.seq) || 0);
        await applyInsert(item);
      }
      insertSeq = Math.max(insertSeq, maxSeq, Number(data.lastSeq) || 0);
    } catch (_) {
      // 后端未就绪时静默重试，不打断输入
    } finally {
      pollInFlight = false;
      if (pollAgain) {
        pollAgain = false;
        pollInsertQueue();
      }
    }
  }

  function startPolling() {
    if (pollTimer !== null) return;
    pollInsertQueue();
    pollTimer = setInterval(pollInsertQueue, 1200);
  }

  function stopPolling() {
    if (pollTimer !== null) clearInterval(pollTimer);
    pollTimer = null;
  }

  // ---------- 输入栏 Turbo 左侧图标按钮保活 ----------
  function makeComposerButton() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "as-composer-btn";
    btn.setAttribute("data-agy-spells-btn", "true");
    btn.setAttribute("aria-label", "常用咒语抽屉");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.title = "常用咒语抽屉（一键发送）";
    btn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 19.5z"/>
        <path d="M9 8h6M9 12h6M9 16h3"/>
      </svg>`;
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isPopoverOpen() && popoverAnchor === btn) closeDialog();
      else openDialog(btn);
    });
    return btn;
  }

  function mountComposerButtons() {
    const triggers = document.querySelectorAll(
      '[data-testid="permissions-selector-trigger"], button[aria-label^="Agent permissions preset"]',
    );
    let mounted = false;
    for (const turbo of triggers) {
      const host = turbo.parentElement;
      if (!host) continue;
      let exists = false;
      for (const child of host.children) {
        if (child.matches?.(BTN_SEL)) {
          exists = true;
          break;
        }
      }
      if (!exists) host.insertBefore(makeComposerButton(), turbo);
      mounted = true;
    }
    return mounted;
  }

  function startComposerButtonWatch() {
    const mounted = mountComposerButtons();
    if (!mounted) {
      menuObserver = new MutationObserver(() => {
        if (mountComposerButtons()) {
          try { menuObserver.disconnect(); } catch (_) {}
          menuObserver = null;
        }
      });
      menuObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
    keepAliveTimer = setInterval(() => {
      mountComposerButtons();
    }, 1500);
  }

  function disarmReset() {
    resetArmedUntil = 0;
    if (resetTimer !== null) clearTimeout(resetTimer);
    resetTimer = null;
    const resetBtn = root.querySelector('button[data-act="reset"]');
    if (resetBtn) {
      resetBtn.textContent = "恢复默认";
      resetBtn.classList.remove("as-danger");
    }
  }

  // ---------- 事件绑定 ----------
  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const presetChip = target ? target.closest("button[data-preset]") : null;
    if (presetChip) {
      prefixInput.value = presetChip.dataset.preset;
      syncPrefixUI();
      return;
    }
    const btn = target ? target.closest("button[data-act]") : null;
    if (!btn) return;
    const act = btn.dataset.act;
    if (act !== "reset" && resetArmedUntil) disarmReset();
    if (act === "close") {
      closeDialog();
    } else if (act === "settings") {
      setSettingsOpen(!isSettingsOpen());
      syncPrefixUI();
    } else if (act === "new") {
      setSettingsOpen(false);
      clearForm();
      formEl.classList.add("open");
      try { formEl.scrollIntoView({ block: "nearest" }); } catch (_) {}
      fName.focus();
      requestAnimationFrame(() => positionPopover());
    } else if (act === "cancel-form") {
      clearForm();
    } else if (act === "save-form") {
      if (formSaving) return;
      const body = {
        name: fName.value.trim(),
        trigger: fTrigger.value.trim(),
        text: fText.value.trim(),
        tags: fTags.value,
      };
      if (!body.text) {
        toast("请填写咒语正文");
        fText.focus();
        return;
      }
      formSaving = true;
      btn.disabled = true;
      (async () => {
        try {
          if (editingId) {
            await api("/api/spells/" + encodeURIComponent(editingId), "PUT", body);
          } else {
            await api("/api/spells", "POST", body);
          }
          clearForm();
          await refresh();
          toast("已保存");
        } catch (err) {
          toast("保存失败：" + err.message);
        } finally {
          formSaving = false;
          btn.disabled = false;
        }
      })();
    } else if (act === "save-settings") {
      if (settingsSaving) return;
      const nextPrefix = prefixInput.value.trim();
      if (!nextPrefix) {
        toast("触发前缀不能为空");
        prefixInput.focus();
        return;
      }
      if (/\s/.test(nextPrefix)) {
        toast("触发前缀不能包含空白字符");
        prefixInput.focus();
        return;
      }
      const rawMax = Number(maxInput.value);
      const nextMax = Number.isFinite(rawMax) ? Math.max(1, Math.min(30, Math.floor(rawMax))) : 8;
      settingsSaving = true;
      btn.disabled = true;
      (async () => {
        try {
          const next = await api("/api/config", "PUT", {
            prefix: nextPrefix,
            maxResults: nextMax,
            autoSpace: spaceInput.checked,
          });
          settings = next.settings;
          prefixInput.value = settings.prefix || "/";
          maxInput.value = String(settings.maxResults || 8);
          spaceInput.checked = Boolean(settings.autoSpace);
          $(".as-prefix-text").textContent = settings.prefix || "/";
          syncPrefixUI();
          renderManagement();
          if (drawerOpen) updateDrawer();
          setSettingsOpen(false);
          toast("设置已保存：前缀 " + settings.prefix + "，最多显示 " + settings.maxResults + " 条");
        } catch (err) {
          toast("保存设置失败：" + err.message);
        } finally {
          settingsSaving = false;
          btn.disabled = false;
        }
      })();
    } else if (act === "reset") {
      if (resetting) return;
      // 不用 window.confirm：部分宿主环境会屏蔽原生对话框，导致按钮像没反应。
      if (!resetArmedUntil || Date.now() > resetArmedUntil) {
        resetArmedUntil = Date.now() + 3500;
        btn.textContent = "再点一次确认恢复";
        btn.classList.add("as-danger");
        if (resetTimer !== null) clearTimeout(resetTimer);
        resetTimer = setTimeout(disarmReset, 3500);
        toast("再次点击「恢复默认」将清除自定义咒语并恢复内置 10 条");
        return;
      }
      disarmReset();
      resetting = true;
      btn.disabled = true;
      (async () => {
        try {
          await api("/api/spells/reset", "POST", {});
          await refresh();
          toast("已恢复默认咒语");
        } catch (err) {
          toast("恢复失败：" + err.message);
        } finally {
          resetting = false;
          btn.disabled = false;
        }
      })();
    }
  });

  prefixInput.addEventListener("input", syncPrefixUI);
  searchInput.addEventListener("input", renderManagement);
  document.addEventListener("input", onInput, true);
  document.addEventListener("keyup", onKeyup, true);
  document.addEventListener("keydown", onKeydown, true);
  document.addEventListener("click", onDocumentClick, true);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("selectionchange", rememberSelection);
  document.addEventListener("focusin", rememberSelection);
  window.addEventListener("resize", onViewportResize);

  startComposerButtonWatch();
  refresh();
  startPolling();

  window.__agy_spells_cleanup = () => {
    disposed = true;
    stopPolling();
    if (menuTimer !== null) clearTimeout(menuTimer);
    if (keepAliveTimer !== null) clearInterval(keepAliveTimer);
    if (resetTimer !== null) clearTimeout(resetTimer);
    if (menuObserver) {
      try { menuObserver.disconnect(); } catch (_) {}
    }
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("keyup", onKeyup, true);
    document.removeEventListener("keydown", onKeydown, true);
    document.removeEventListener("click", onDocumentClick, true);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("selectionchange", rememberSelection);
    document.removeEventListener("focusin", rememberSelection);
    window.removeEventListener("resize", onViewportResize);
    if (popoverObserver) {
      try { popoverObserver.disconnect(); } catch (_) {}
    }
    document.querySelectorAll(".as-toast-wrap").forEach((n) => n.remove());
    root.remove();
    drawer.remove();
    document.querySelectorAll(BTN_SEL).forEach((n) => n.remove());
    document.getElementById(LEGACY_ITEM_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
  };
  window.__agy_spells_ver = PANEL_VERSION;

  return "injected";
})();

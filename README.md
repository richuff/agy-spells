# Agy 常用咒语抽屉（agy-spells）

把“只改这处”“先给方案别动代码”这类高频短句存成一个抽屉：在 Antigravity 输入框里敲前缀（默认 `#`，避免与官方 `/` 斜杠命令和 `@` 提及冲突）加触发词，列表即时筛选，`↑↓` 选择，`Enter` / `Tab` 直接发送，`Shift+Enter` 仅填入。点击输入栏 Turbo 左侧的咒语图标，会在按钮右侧非侵入式弹出面板，可一键填入/发送或增删改咒语。

## 组成

```
plugin.json                  插件清单
mcp_config.json              MCP 服务声明（spells-drawer）
mcp-server.mjs               Stdio JSON-RPC 2.0 MCP 桥接层
sidecars/spells-drawer/
  sidecar.json                Sidecar 声明，restart_policy: always
  bootstrap.mjs               双子进程守护（server + main）
  server.mjs                  本地回环 HTTP API + 持久化存储 + 插入队列
  main.mjs                    CDP 发现与 panel.js 注入器
  panel.js                    自包含抽屉 UI、前缀监听、输入栏图标与填入逻辑
  port.json                   运行时端口/令牌（由 server.mjs 写入）
lib/spells.mjs                纯函数：模型、过滤、前缀识别
lib/store.mjs                 原子落盘存储
tests/                        node:test 单元测试、HTTP/MCP 集成测试
```

## 使用

1. 安装插件并重启 Antigravity Sidecar（或重启宿主）。
2. 在聊天输入框输入 `#`（默认前缀），抽屉出现在光标附近。
3. 继续输入触发词，例如 `#only`、`#plan`、`#cn`，列表实时过滤。
4. `↑↓` 选择，`Enter` 或 `Tab` 直接发送，`Shift+Enter` 仅填入不发送，`Esc` 关闭。
5. 点击输入栏 Turbo 左侧的图标，面板会贴着按钮右侧弹出；可一键发送咒语，或管理咒语：新增、编辑、删除、恢复默认，以及修改前缀/显示条数/是否自动补空格。

默认咒语包括：只改这处、先给方案别动代码、继续、直接给代码、中文简洁回复、不许伪造、重新检查、三个方案、按模板填写、只回复结论。

## MCP 工具

| 工具 | 作用 |
|---|---|
| `spell_list` | 列出/过滤咒语 |
| `spell_add` | 新增咒语 |
| `spell_update` | 更新咒语 |
| `spell_delete` | 删除咒语 |
| `spell_reset` | 恢复默认 |
| `spell_config_get` / `spell_config_set` | 读写抽屉设置 |
| `spell_insert` | 把任意文本送入抽屉并上屏（MCP ↔ UI 双向同步） |
| `spell_health` | 后端健康检查 |

## 安全与存储

- HTTP 服务只监听 `127.0.0.1`，默认端口 18762（可用 `AGY_SPELLS_PORT` 覆盖）。
- 除 `/api/status` 外所有接口需要 `X-Agy-Spells-Token` 请求头；令牌在启动时随机生成并写入 `port.json`。
- 咒语与设置保存在 `~/.agy-spells/`，采用临时文件 + rename 原子写入。
- 插入队列保留最近 50 条，前端每 1.2 秒增量拉取（页面隐藏时自动暂停）。

## 测试

```bash
npm test
npm run check
```

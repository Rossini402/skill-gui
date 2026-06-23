# skills-gui

本地可视化浏览 / 搜索 / 安装 **agent skills** 的 Web GUI。零依赖单文件 Node 服务，打开浏览器即可像逛应用商店一样发现并一键安装 skills。

## 特性

- **搜索**：三级数据源——远程排行榜缓存（10 分钟）→ 内置热门列表 → `npx skills find` CLI 兜底，输入防抖 300ms。
- **分类筛选**：Web Dev / Testing / DevOps / Design / Docs / Productivity 等 chip 过滤。
- **一键安装**：卡片点「安装」，右侧抽屉流式回显 `npx skills add` 输出。
- **已安装管理**：已装 skill 标 ✓ 并置灰按钮；支持查看 `SKILL.md` 原文、卸载。
- **零依赖**：仅用 Node 内置模块（`http` / `https` / `child_process` / `fs` / `path`），前端 HTML/CSS/JS 内嵌于 `server.js`。

## 启动

```bash
node server.js
```

服务监听 `http://localhost:3000`，启动后自动打开浏览器。

> Node 由 fnm 管理时，先确保 node 在 PATH 中（按本机实际版本路径）。

## API

| 路由 | 说明 |
|---|---|
| `GET /` | 返回内嵌单页应用 |
| `GET /api/search?q=` | 搜索 skills（三级数据源合并去重） |
| `GET /api/installed` / `installed-details` | 已安装 skills 列表 / 详情 |
| `GET /api/skill-detail?path=` | 读取指定 `SKILL.md` 原文（限 `~/.claude/skills`、`~/.agents/skills`） |
| `POST /api/install` | `npx skills add <pkg> -g -y`，chunked 流式回传 |
| `POST /api/uninstall` | 删除 skill 目录 / symlink（路径白名单校验） |

## 端口冲突排查

macOS 上 `localhost` 优先解析为 IPv6 `::1`。若另有服务占用 `*:3000`（IPv6 通配），浏览器访问 `localhost:3000` 会命中那个服务并报错（如 `Cannot GET /`）。本服务仅监听 IPv4 `127.0.0.1:3000`。

```bash
# 查看 3000 端口监听进程
lsof -nP -iTCP:3000 -sTCP:LISTEN

# 临时绕过：直接走 IPv4
open http://127.0.0.1:3000
```

如需彻底避免，可改 `server.js` 中的 `PORT` 常量到空闲端口。

## 作为 Claude Code Skill 使用

`SKILL.md` 已定义触发词（如「打开 skills 界面」「browse skills」），Claude Code 识别后会执行 `node server.js` 启动本 GUI。

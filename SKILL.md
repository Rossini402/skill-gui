---
name: find-skills-gui
description: Opens a local GUI browser for discovering and installing agent skills. Use when the user wants to visually search, browse, or install skills without going through Claude. Triggers on phrases like "open skills GUI", "browse skills", "skills 界面", "可视化搜索 skills", "打开 skills 浏览器".
---

# Find Skills GUI

打开本地 Web 界面，让用户直观地搜索、浏览、安装 agent skills。

## 触发时机

当用户说：
- "打开 skills 界面" / "打开 skills GUI"
- "用 GUI 找 skills" / "可视化搜索 skills"
- "skills 浏览器" / "browse skills"
- "我想看看有哪些 skills"

## 执行动作

```bash
node /Users/yichen/Desktop/04_Product/skills-GUI/server.js
```

服务启动后会自动打开浏览器访问 `http://localhost:3000`。

## 功能说明

- **搜索**：在搜索框输入关键词（如 react、testing、deploy），防抖 300ms 后触发搜索
- **分类筛选**：点击顶部 chip 按 Web Dev / Testing / DevOps / Design / Docs / Productivity 过滤
- **安装**：点击卡片右下角「安装」按钮，右侧抽屉实时显示 `npx skills add` 输出
- **已安装标记**：已安装的 skill 卡片显示 ✓ 标记，按钮置灰

## 搜索数据来源

1. 内置热门 skills 静态列表（默认展示 + 关键词过滤）
2. `npx skills find <query>` CLI 输出（作为扩展搜索结果）

#!/usr/bin/env node
// find-skills GUI server — 零外部依赖，Node.js 内置模块
const http = require('http')
const https = require('https')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const PORT = 3000

// ── skills.sh 排行榜数据缓存 ─────────────────────────────────────────────────
let leaderboardCache = []   // 完整排行榜
let leaderboardTime = 0     // 上次拉取时间
const CACHE_TTL = 10 * 60 * 1000 // 10 分钟

function fetchLeaderboard() {
  return new Promise((resolve) => {
    https.get('https://skills.sh/', { headers: { 'User-Agent': 'SkillsBrowser/1.0' } }, (res) => {
      let data = ''
      res.on('data', (c) => (data += c))
      res.on('end', () => {
        try {
          // 从 RSC payload 解析 initialSkills
          const re = /self\.__next_f\.push\(\[1,"(.*?)"\]\)/g
          let m, allDecoded = ''
          while ((m = re.exec(data))) {
            allDecoded += m[1].replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"')
          }
          const skillsMatch = allDecoded.match(/"initialSkills":\[(.*?)\](?=,")/)
          if (skillsMatch) {
            const skills = JSON.parse('[' + skillsMatch[1] + ']')
            leaderboardCache = skills.map((s) => ({
              name: s.name || s.skillId,
              package: `${s.source}@${s.skillId}`,
              description: '',
              source: s.source,
              installs: formatInstalls(s.installs),
              installsRaw: s.installs,
              category: guessCategory(s.name, s.source),
            }))
            leaderboardTime = Date.now()
            console.log(`✓ 排行榜已更新：${leaderboardCache.length} 个 skills`)
          }
        } catch (e) {
          console.error('排行榜解析失败:', e.message)
        }
        resolve(leaderboardCache)
      })
    }).on('error', (e) => {
      console.error('排行榜拉取失败:', e.message)
      resolve(leaderboardCache)
    })
  })
}

function formatInstalls(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

function guessCategory(name, source) {
  const n = (name + ' ' + source).toLowerCase()
  if (/react|next|vue|angular|svelte|frontend|web-design|css|tailwind|html/.test(n)) return 'Web Dev'
  if (/test|playwright|jest|e2e|cypress/.test(n)) return 'Testing'
  if (/deploy|docker|k8s|ci-cd|github-action|azure|aws|vercel.*deploy|foundry/.test(n)) return 'DevOps'
  if (/design|ui|ux|accessibility|a11y|brand|color/.test(n)) return 'Design'
  if (/doc|readme|changelog|api-doc|wiki/.test(n)) return 'Docs'
  if (/review|lint|refactor|workflow|git|productivity/.test(n)) return 'Productivity'
  return 'Other'
}

async function getLeaderboard() {
  if (Date.now() - leaderboardTime > CACHE_TTL || !leaderboardCache.length) {
    await fetchLeaderboard()
  }
  return leaderboardCache
}

// ── 内置热门 skills 静态数据（fallback / 默认展示）──────────────────────────
const DEFAULT_SKILLS = [
  {
    name: 'vercel-react-best-practices',
    package: 'vercel-labs/agent-skills@vercel-react-best-practices',
    description: 'React & Next.js 最佳实践，来自 Vercel Engineering',
    source: 'vercel-labs',
    installs: '320K',
    category: 'Web Dev',
  },
  {
    name: 'frontend-design',
    package: 'anthropics/skills@frontend-design',
    description: '高品质前端界面设计，区分度强的 UI/UX',
    source: 'anthropics',
    installs: '300K',
    category: 'Design',
  },
  {
    name: 'web-design-guidelines',
    package: 'vercel-labs/agent-skills@web-design-guidelines',
    description: 'Web 设计规范与视觉指南',
    source: 'vercel-labs',
    installs: '256K',
    category: 'Design',
  },
  {
    name: 'azure-deploy',
    package: 'microsoft/azure-skills@azure-deploy',
    description: 'Azure 部署自动化与基础设施管理',
    source: 'microsoft',
    installs: '193K',
    category: 'DevOps',
  },
  {
    name: 'vercel-react-native-skills',
    package: 'vercel-labs/agent-skills@vercel-react-native-skills',
    description: 'React Native 移动端开发最佳实践',
    source: 'vercel-labs',
    installs: '92K',
    category: 'Web Dev',
  },
  {
    name: 'github-actions-docs',
    package: 'xixu-me/skills@github-actions-docs',
    description: 'GitHub Actions 工作流文档与模板',
    source: 'xixu-me',
    installs: '57K',
    category: 'DevOps',
  },
  {
    name: 'requesting-code-review',
    package: 'obra/superpowers@requesting-code-review',
    description: '系统化代码审查请求与流程',
    source: 'obra',
    installs: '51K',
    category: 'Productivity',
  },
  {
    name: 'webapp-testing',
    package: 'anthropics/skills@webapp-testing',
    description: 'Web 应用测试策略与实践',
    source: 'anthropics',
    installs: '49K',
    category: 'Testing',
  },
  {
    name: 'canvas-design',
    package: 'anthropics/skills@canvas-design',
    description: 'Canvas 设计与可视化创作',
    source: 'anthropics',
    installs: '39K',
    category: 'Design',
  },
  {
    name: 'react-components',
    package: 'google-labs-code/stitch-skills@react:components',
    description: 'Google Stitch React 组件设计系统',
    source: 'google-labs-code',
    installs: '36K',
    category: 'Web Dev',
  },
  {
    name: 'typescript-advanced-types',
    package: 'wshobson/agents@typescript-advanced-types',
    description: 'TypeScript 高级类型系统与模式',
    source: 'wshobson',
    installs: '32K',
    category: 'Web Dev',
  },
  {
    name: 'playwright-best-practices',
    package: 'currents-dev/playwright-best-practices-skill@playwright-best-practices',
    description: 'Playwright E2E 测试最佳实践',
    source: 'currents-dev',
    installs: '27K',
    category: 'Testing',
  },
  {
    name: 'deploy-to-vercel',
    package: 'vercel-labs/agent-skills@deploy-to-vercel',
    description: '部署到 Vercel 的完整流程指南',
    source: 'vercel-labs',
    installs: '31K',
    category: 'DevOps',
  },
  {
    name: 'playwright-cli',
    package: 'microsoft/playwright-cli@playwright-cli',
    description: 'Microsoft Playwright CLI 测试工具',
    source: 'microsoft',
    installs: '21K',
    category: 'Testing',
  },
  {
    name: 'accessibility',
    package: 'addyosmani/web-quality-skills@accessibility',
    description: 'Web 无障碍 WCAG 标准与 a11y 审查',
    source: 'addyosmani',
    installs: '15K',
    category: 'Design',
  },
  {
    name: 'nextjs-app-router-patterns',
    package: 'wshobson/agents@nextjs-app-router-patterns',
    description: 'Next.js App Router 路由模式与最佳实践',
    source: 'wshobson',
    installs: '13K',
    category: 'Web Dev',
  },
]

// ── 搜索：先代理 skills.sh，fallback 到 npx skills find ──────────────────────
function searchSkillsCLI(query) {
  return new Promise((resolve) => {
    const fnmBin = '/Users/yichen/.local/share/fnm/node-versions/v24.13.0/installation/bin'
    const env = { ...process.env, PATH: `${fnmBin}:${process.env.PATH}` }

    const child = spawn('npx', ['skills', 'find', query], {
      env,
      shell: false,
    })

    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))

    child.on('close', () => {
      // 简单解析文本输出：每行尝试提取 package 名
      const results = []
      const lines = stdout.split('\n')
      for (const line of lines) {
        const match = line.match(/([a-zA-Z0-9_-]+\/[a-zA-Z0-9_@.-]+)/)
        if (match) {
          const pkg = match[1]
          const name = pkg.split('/').pop().replace(/@.*$/, '')
          results.push({
            name,
            package: pkg,
            description: line.replace(pkg, '').trim() || `${name} skill`,
            source: pkg.split('/')[0] || 'unknown',
            installs: '—',
            category: 'Other',
          })
        }
      }
      resolve(results)
    })

    child.on('error', () => resolve([]))
    setTimeout(() => { child.kill(); resolve([]) }, 10000)
  })
}

function filterDefault(query) {
  const q = query.toLowerCase()
  return DEFAULT_SKILLS.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.source.toLowerCase().includes(q)
  )
}

// ── 已安装 skills 检测 ────────────────────────────────────────────────────────
function getInstalledSkills() {
  return new Promise((resolve) => {
    const fnmBin = '/Users/yichen/.local/share/fnm/node-versions/v24.13.0/installation/bin'
    const env = { ...process.env, PATH: `${fnmBin}:${process.env.PATH}` }

    const child = spawn('npx', ['skills', 'list'], { env, shell: false })
    let stdout = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.on('close', () => {
      const installed = []
      for (const line of stdout.split('\n')) {
        const m = line.match(/([a-zA-Z0-9_-]+\/[a-zA-Z0-9_@.-]+)/)
        if (m) installed.push(m[1])
      }
      resolve(installed)
    })
    child.on('error', () => resolve([]))
    setTimeout(() => { child.kill(); resolve([]) }, 5000)
  })
}

// ── 已安装 skills 详情：直接读 ~/.claude/skills/ 目录 ─────────────────────────
function getInstalledDetails() {
  const skillsDir = path.join(process.env.HOME, '.claude', 'skills')
  const results = []

  let entries
  try {
    entries = fs.readdirSync(skillsDir, { withFileTypes: true })
  } catch {
    return results
  }

  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    const skillDir = path.join(skillsDir, entry.name)

    // 支持单层目录（skill-name/SKILL.md）和两层（owner/skill-name/SKILL.md）
    const candidates = [
      path.join(skillDir, 'SKILL.md'),
      // 两层：遍历子目录
    ]

    // 检查是否还有子目录（owner/repo 结构）
    let subEntries = []
    try {
      subEntries = fs.readdirSync(skillDir, { withFileTypes: true })
        .filter(e => e.isDirectory() || e.isSymbolicLink())
    } catch {}

    if (subEntries.length > 0) {
      // owner/skill 双层结构
      for (const sub of subEntries) {
        const md = path.join(skillDir, sub.name, 'SKILL.md')
        candidates.push(md)
      }
    }

    for (const mdPath of candidates) {
      try {
        const content = fs.readFileSync(mdPath, 'utf8')
        const { name, description } = parseFrontmatter(content)
        const stat = fs.statSync(mdPath)
        const installedAt = stat.birthtime || stat.mtime
        results.push({
          name: name || path.basename(path.dirname(mdPath)),
          description: description || '',
          skillDir: path.dirname(mdPath),
          mdPath,
          installedAt: installedAt.toISOString(),
        })
      } catch {}
    }
  }

  // 按安装时间倒序，最近安装的在前
  results.sort((a, b) => new Date(b.installedAt) - new Date(a.installedAt))
  return results
}

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/)
  if (!match) return {}
  const fm = {}
  const lines = match[1].split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const colon = line.indexOf(':')
    if (colon < 0) { i++; continue }
    const key = line.slice(0, colon).trim()
    const rest = line.slice(colon + 1).trim()

    // YAML 块标量：| 或 >，值在后续缩进行中
    if (rest === '|' || rest === '>') {
      const parts = []
      i++
      while (i < lines.length && (lines[i].startsWith(' ') || lines[i].startsWith('\t'))) {
        parts.push(lines[i].trim())
        i++
      }
      fm[key] = parts.join(rest === '>' ? ' ' : '\n').trim()
    } else {
      fm[key] = rest.replace(/^["']|["']$/g, '')
      i++
    }
  }
  return fm
}

// ── HTML GUI ──────────────────────────────────────────────────────────────────
const HTML = `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Skills Browser</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #faf9f5;
      --surface: #ffffff;
      --border: #e8e6dc;
      --text: #141413;
      --text-muted: #8a8880;
      --accent: #d97757;
      --accent-hover: #c4613f;
      --accent-light: #fdf0eb;
      --green: #4a7c59;
      --green-bg: #eaf2ed;
      --header-bg: #141413;
      --header-text: #faf9f5;
      --chip-bg: #f0ede4;
      --chip-active: #d97757;
      --radius: 8px;
      --shadow: 0 1px 3px rgba(0,0,0,.08), 0 1px 8px rgba(0,0,0,.04);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Poppins', sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
    }

    /* ── Header ── */
    .header {
      background: var(--header-bg);
      color: var(--header-text);
      padding: 1.25rem 2rem;
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .header-logo {
      font-size: 1.5rem;
    }
    .header h1 {
      font-size: 1.25rem;
      font-weight: 600;
      letter-spacing: -.01em;
    }
    .header p {
      font-size: 0.78rem;
      opacity: .55;
      margin-top: .15rem;
    }

    /* ── Hero ── */
    .hero {
      background: linear-gradient(135deg, #1a1a17 0%, #2a261f 100%);
      padding: 2.5rem 2rem 2rem;
      text-align: center;
    }
    .hero-title {
      color: #faf9f5;
      font-size: 1.9rem;
      font-weight: 700;
      letter-spacing: -.02em;
      margin-bottom: .5rem;
    }
    .hero-title span { color: var(--accent); }
    .hero-subtitle {
      color: rgba(250,249,245,.5);
      font-size: .88rem;
      margin-bottom: 1.5rem;
    }

    .search-wrap {
      max-width: 560px;
      margin: 0 auto;
      position: relative;
    }
    .search-wrap input {
      width: 100%;
      padding: .85rem 3rem .85rem 1.1rem;
      border: none;
      border-radius: var(--radius);
      font-family: inherit;
      font-size: 1rem;
      background: #ffffff;
      color: var(--text);
      outline: none;
      box-shadow: 0 2px 16px rgba(0,0,0,.25);
    }
    .search-wrap input::placeholder { color: var(--text-muted); }

    /* ── Hot Tags ── */
    .hot-tags {
      display: flex;
      align-items: center;
      gap: .4rem;
      flex-wrap: wrap;
      justify-content: center;
      margin-top: .9rem;
    }
    .hot-label {
      font-size: .72rem;
      color: rgba(250,249,245,.35);
      margin-right: .2rem;
    }
    .hot-tag {
      font-size: .72rem;
      color: rgba(250,249,245,.55);
      padding: .2rem .55rem;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.12);
      cursor: pointer;
      transition: all .15s;
    }
    .hot-tag:hover {
      color: #fff;
      border-color: var(--accent);
      background: rgba(217,119,87,.2);
    }

    .search-icon {
      position: absolute;
      right: .9rem;
      top: 50%;
      transform: translateY(-50%);
      font-size: 1.1rem;
      pointer-events: none;
    }

    /* ── Chips ── */
    .chips {
      display: flex;
      gap: .5rem;
      padding: 1rem 2rem;
      overflow-x: auto;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      scrollbar-width: none;
    }
    .chips::-webkit-scrollbar { display: none; }
    .chip {
      padding: .35rem .9rem;
      border-radius: 999px;
      font-size: .8rem;
      font-weight: 500;
      background: var(--chip-bg);
      color: var(--text-muted);
      cursor: pointer;
      border: 1.5px solid transparent;
      white-space: nowrap;
      transition: all .15s;
      user-select: none;
    }
    .chip:hover { color: var(--text); background: #e5e2d8; }
    .chip.active {
      background: var(--accent-light);
      color: var(--accent);
      border-color: var(--accent);
    }

    /* ── Content ── */
    .content {
      padding: 1.5rem 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    .status-bar {
      font-size: .82rem;
      color: var(--text-muted);
      margin-bottom: 1rem;
    }

    /* ── Grid ── */
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }

    /* ── Card ── */
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.1rem 1.2rem;
      display: flex;
      flex-direction: column;
      gap: .6rem;
      box-shadow: var(--shadow);
      transition: border-color .15s, box-shadow .15s;
      position: relative;
    }
    .card:hover {
      border-color: #ccc9be;
      box-shadow: 0 4px 16px rgba(0,0,0,.1);
    }
    .card-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: .5rem;
    }
    .card-name {
      font-size: .98rem;
      font-weight: 600;
      color: var(--text);
      word-break: break-all;
    }
    .installed-badge {
      font-size: .7rem;
      font-weight: 600;
      padding: .2rem .5rem;
      border-radius: 4px;
      background: var(--green-bg);
      color: var(--green);
      flex-shrink: 0;
    }
    .card-pkg {
      font-size: .72rem;
      color: var(--text-muted);
      font-family: 'Courier New', monospace;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .card-desc {
      font-size: .82rem;
      color: #4a4840;
      line-height: 1.5;
      flex: 1;
    }
    .card-meta {
      display: flex;
      align-items: center;
      gap: .75rem;
      font-size: .74rem;
      color: var(--text-muted);
    }
    .card-category {
      background: var(--chip-bg);
      padding: .15rem .5rem;
      border-radius: 4px;
      font-size: .7rem;
    }
    .btn-install {
      margin-top: .2rem;
      padding: .5rem 1rem;
      background: var(--accent);
      color: #fff;
      border: none;
      border-radius: 6px;
      font-family: inherit;
      font-size: .82rem;
      font-weight: 600;
      cursor: pointer;
      transition: background .15s;
    }
    .btn-install:hover { background: var(--accent-hover); }
    .btn-install:disabled {
      background: #d4d1c9;
      cursor: not-allowed;
    }
    .btn-install.installing {
      background: #b0aa9e;
      cursor: wait;
    }

    /* ── Hot / Rank badges ── */
    .badge-hot {
      font-size: .65rem;
      font-weight: 700;
      padding: .15rem .4rem;
      border-radius: 4px;
      background: #ff6b3520;
      color: #e85d30;
      flex-shrink: 0;
    }
    .badge-new {
      font-size: .65rem;
      font-weight: 700;
      padding: .15rem .4rem;
      border-radius: 4px;
      background: #3b82f620;
      color: #3b82f6;
      flex-shrink: 0;
    }
    .card-rank {
      font-size: .7rem;
      font-weight: 700;
      color: var(--text-muted);
      margin-right: .35rem;
    }
    .card-rank.top3 { color: var(--accent); }

    /* ── Skeleton ── */
    .skeleton-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.1rem 1.2rem;
      display: flex;
      flex-direction: column;
      gap: .7rem;
    }
    .skeleton-line {
      height: .85rem;
      border-radius: 4px;
      background: linear-gradient(90deg, #eee8df 25%, #f5f0e8 50%, #eee8df 75%);
      background-size: 200% 100%;
      animation: shimmer 1.2s infinite;
    }
    .skeleton-line.w60 { width: 60%; }
    .skeleton-line.w80 { width: 80%; }
    .skeleton-line.w40 { width: 40%; height: .7rem; }
    .skeleton-btn {
      height: 2.2rem;
      border-radius: 6px;
      background: linear-gradient(90deg, #e8e3da 25%, #f0ebe2 50%, #e8e3da 75%);
      background-size: 200% 100%;
      animation: shimmer 1.2s infinite;
      margin-top: .3rem;
    }
    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* ── Empty ── */
    .empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 3rem;
      color: var(--text-muted);
      font-size: .9rem;
    }

    /* ── Loading spinner ── */
    .spinner {
      display: inline-block;
      width: 1em;
      height: 1em;
      border: 2px solid currentColor;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin .6s linear infinite;
      vertical-align: middle;
      margin-right: .4em;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* ── Drawer ── */
    .drawer-overlay {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,.35);
      z-index: 100;
    }
    .drawer-overlay.open { display: block; }
    .drawer {
      position: fixed;
      top: 0;
      right: -480px;
      width: 460px;
      max-width: 95vw;
      height: 100vh;
      background: var(--surface);
      border-left: 1px solid var(--border);
      z-index: 101;
      display: flex;
      flex-direction: column;
      transition: right .25s cubic-bezier(.4,0,.2,1);
      box-shadow: -4px 0 24px rgba(0,0,0,.15);
    }
    .drawer.open { right: 0; }
    .drawer-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .drawer-header h2 {
      font-size: 1rem;
      font-weight: 600;
    }
    .drawer-pkg {
      font-size: .72rem;
      color: var(--text-muted);
      font-family: monospace;
      margin-top: .2rem;
    }
    .btn-close {
      background: none;
      border: none;
      cursor: pointer;
      font-size: 1.2rem;
      color: var(--text-muted);
      padding: .25rem;
      border-radius: 4px;
    }
    .btn-close:hover { background: var(--chip-bg); }
    .drawer-log {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 1.25rem;
      font-family: 'Courier New', monospace;
      font-size: .78rem;
      line-height: 1.7;
      background: #0f0e0c;
      color: #c8c4b8;
    }
    .log-line { display: block; }
    .log-line.success { color: #7ec891; }
    .log-line.error { color: #e08080; }
    .log-line.info { color: #8ab4e8; }
    .drawer-footer {
      padding: .75rem 1.25rem;
      border-top: 1px solid var(--border);
      display: flex;
      gap: .5rem;
      justify-content: flex-end;
    }

    /* ── Nav Tabs ── */
    .nav-tabs {
      display: flex;
      gap: .25rem;
    }
    .nav-tab {
      padding: .45rem 1rem;
      border-radius: 6px;
      border: 1.5px solid transparent;
      background: rgba(255,255,255,.08);
      color: rgba(250,249,245,.6);
      font-family: inherit;
      font-size: .82rem;
      font-weight: 500;
      cursor: pointer;
      transition: all .15s;
      display: flex;
      align-items: center;
      gap: .4rem;
    }
    .nav-tab:hover { background: rgba(255,255,255,.14); color: var(--header-text); }
    .nav-tab.active {
      background: var(--accent);
      color: #fff;
      border-color: var(--accent);
    }
    .nav-badge {
      background: rgba(255,255,255,.25);
      color: inherit;
      font-size: .7rem;
      font-weight: 700;
      padding: .05rem .4rem;
      border-radius: 999px;
      min-width: 1.4em;
      text-align: center;
    }
    .nav-tab.active .nav-badge { background: rgba(255,255,255,.3); }

    /* ── Installed View ── */
    #installedView { display: none; }
    #installedView.active { display: block; }
    #discoverView { display: block; }
    #discoverView.hidden { display: none; }

    .installed-header {
      padding: 1.5rem 2rem 1rem;
      max-width: 1200px;
      margin: 0 auto;
    }
    .installed-header h2 {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--text);
    }
    .installed-header p {
      font-size: .82rem;
      color: var(--text-muted);
      margin-top: .25rem;
    }

    .installed-path {
      font-size: .7rem;
      color: var(--text-muted);
      font-family: 'Courier New', monospace;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .empty-installed {
      text-align: center;
      padding: 4rem 2rem;
      color: var(--text-muted);
    }
    .empty-installed .empty-icon { font-size: 2.5rem; margin-bottom: .75rem; }
    .empty-installed p { font-size: .9rem; }
    .empty-installed a {
      color: var(--accent);
      cursor: pointer;
      text-decoration: none;
      font-weight: 500;
    }
    .empty-installed a:hover { text-decoration: underline; }

    /* ── Card actions row ── */
    .card-actions {
      display: flex;
      gap: .5rem;
      margin-top: .2rem;
    }
    .btn-detail {
      flex: 1;
      padding: .45rem .75rem;
      border-radius: 6px;
      border: 1.5px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-family: inherit;
      font-size: .78rem;
      font-weight: 500;
      cursor: pointer;
      transition: all .15s;
    }
    .btn-detail:hover { background: var(--chip-bg); border-color: #ccc9be; }
    .btn-uninstall {
      padding: .45rem .75rem;
      border-radius: 6px;
      border: 1.5px solid #e8c4c4;
      background: #fdf5f5;
      color: #b44;
      font-family: inherit;
      font-size: .78rem;
      font-weight: 500;
      cursor: pointer;
      transition: all .15s;
    }
    .btn-uninstall:hover { background: #f9e8e8; border-color: #d4a0a0; }
    .btn-uninstall:disabled { opacity: .5; cursor: not-allowed; }

    /* ── Detail Modal ── */
    .modal-overlay {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,.4);
      z-index: 200;
      justify-content: center;
      align-items: center;
    }
    .modal-overlay.open { display: flex; }
    .modal {
      background: var(--surface);
      border-radius: 10px;
      width: 720px;
      max-width: 92vw;
      max-height: 85vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 8px 40px rgba(0,0,0,.2);
      overflow: hidden;
    }
    .modal-header {
      padding: 1rem 1.5rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
    }
    .modal-header h2 {
      font-size: 1.05rem;
      font-weight: 600;
    }
    .modal-header .modal-path {
      font-size: .7rem;
      color: var(--text-muted);
      font-family: 'Courier New', monospace;
      margin-top: .15rem;
    }
    .modal-body {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
      font-size: .85rem;
      line-height: 1.75;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-family: 'Courier New', monospace;
      color: #3a3830;
    }
    .modal-body h1, .modal-body h2, .modal-body h3 {
      font-family: 'Poppins', sans-serif;
      color: var(--text);
      margin-top: 1rem;
      margin-bottom: .4rem;
    }
    .modal-body h1 { font-size: 1.2rem; }
    .modal-body h2 { font-size: 1.05rem; }
    .modal-body h3 { font-size: .92rem; }
    .modal-body code {
      background: #f0ede4;
      padding: .1rem .35rem;
      border-radius: 3px;
      font-size: .82rem;
    }
    .modal-body pre {
      background: #1a1917;
      color: #c8c4b8;
      padding: .8rem 1rem;
      border-radius: 6px;
      overflow-x: auto;
      margin: .5rem 0;
    }
    .modal-body pre code {
      background: none;
      padding: 0;
      color: inherit;
    }
  </style>
</head>
<body>

<!-- Header -->
<div class="header">
  <div class="header-logo">🧩</div>
  <div style="flex:1">
    <h1>Skills Browser</h1>
    <p>搜索、浏览并安装 Agent Skills</p>
  </div>
  <div class="nav-tabs">
    <button class="nav-tab active" id="tabDiscover" onclick="switchTab('discover')">发现</button>
    <button class="nav-tab" id="tabInstalled" onclick="switchTab('installed')">
      已安装 <span class="nav-badge" id="installedBadge" style="display:none"></span>
    </button>
  </div>
</div>

<!-- 发现视图 -->
<div id="discoverView">

<!-- Hero 搜索区 -->
<div class="hero">
  <div class="hero-title">发现你需要的 <span>Skill</span></div>
  <div class="hero-subtitle">无需 Claude 中转，直接搜索 · 预览 · 一键安装</div>
  <div class="search-wrap">
    <input type="text" id="searchInput" placeholder="搜索 skill（如 react、testing、deploy…）" autofocus>
    <span class="search-icon">🔍</span>
  </div>
  <div class="hot-tags" id="hotTags">
    <span class="hot-label">热搜</span>
    <span class="hot-tag" onclick="quickSearch('react')">react</span>
    <span class="hot-tag" onclick="quickSearch('design')">design</span>
    <span class="hot-tag" onclick="quickSearch('testing')">testing</span>
    <span class="hot-tag" onclick="quickSearch('deploy')">deploy</span>
    <span class="hot-tag" onclick="quickSearch('typescript')">typescript</span>
    <span class="hot-tag" onclick="quickSearch('docker')">docker</span>
    <span class="hot-tag" onclick="quickSearch('nextjs')">nextjs</span>
    <span class="hot-tag" onclick="quickSearch('accessibility')">accessibility</span>
  </div>
</div>

<!-- 分类 chips -->
<div class="chips" id="chips">
  <div class="chip active" data-cat="All">All</div>
  <div class="chip" data-cat="Web Dev">🌐 Web Dev</div>
  <div class="chip" data-cat="Testing">🧪 Testing</div>
  <div class="chip" data-cat="DevOps">⚙️ DevOps</div>
  <div class="chip" data-cat="Design">🎨 Design</div>
  <div class="chip" data-cat="Docs">📝 Docs</div>
  <div class="chip" data-cat="Productivity">⚡ Productivity</div>
  <div class="chip" data-cat="Other">📦 Other</div>
</div>

<!-- 内容区 -->
<div class="content">
  <div class="status-bar" id="statusBar">正在加载 skills…</div>
  <div class="grid" id="grid"></div>
</div>

</div><!-- /discoverView -->

<!-- 已安装视图 -->
<div id="installedView">
  <div class="installed-header">
    <h2>已安装的 Skills</h2>
    <p id="installedSubtitle">正在读取本地 skills…</p>
  </div>
  <div class="content" style="padding-top:0">
    <div class="grid" id="installedGrid"></div>
  </div>
</div>

<!-- 详情 Modal -->
<div class="modal-overlay" id="detailOverlay">
  <div class="modal">
    <div class="modal-header">
      <div>
        <h2 id="detailTitle"></h2>
        <div class="modal-path" id="detailPath"></div>
      </div>
      <button class="btn-close" id="detailClose">✕</button>
    </div>
    <div class="modal-body" id="detailBody"></div>
  </div>
</div>

<!-- 安装抽屉 -->
<div class="drawer-overlay" id="drawerOverlay"></div>
<div class="drawer" id="drawer">
  <div class="drawer-header">
    <div>
      <h2 id="drawerTitle">安装 Skill</h2>
      <div class="drawer-pkg" id="drawerPkg"></div>
    </div>
    <button class="btn-close" id="drawerClose">✕</button>
  </div>
  <div class="drawer-log" id="drawerLog"></div>
  <div class="drawer-footer">
    <button class="btn-close" id="drawerCloseBottom" style="padding:.4rem .9rem;font-size:.82rem;border:1px solid var(--border);border-radius:6px;">关闭</button>
  </div>
</div>

<script>
  let allSkills = []
  let installedPkgs = new Set()
  let activeCategory = 'All'
  let searchTimer = null
  let isSearching = false
  let currentTab = 'discover'

  // ── Tab 切换 ────────────────────────────────────────────────────────────────
  function switchTab(tab) {
    currentTab = tab
    document.getElementById('discoverView').classList.toggle('hidden', tab !== 'discover')
    document.getElementById('installedView').classList.toggle('active', tab === 'installed')
    document.getElementById('tabDiscover').classList.toggle('active', tab === 'discover')
    document.getElementById('tabInstalled').classList.toggle('active', tab === 'installed')
    if (tab === 'installed') loadInstalledView()
  }

  // ── 已安装视图 ───────────────────────────────────────────────────────────────
  async function loadInstalledView() {
    document.getElementById('installedSubtitle').textContent = '正在读取本地 skills…'
    const grid = document.getElementById('installedGrid')
    grid.innerHTML = ''

    let skills = []
    try {
      const r = await fetch('/api/installed-details')
      const d = await r.json()
      skills = d.skills || []
    } catch {}

    // 更新 badge
    const badge = document.getElementById('installedBadge')
    badge.textContent = skills.length
    badge.style.display = skills.length ? '' : 'none'

    if (!skills.length) {
      document.getElementById('installedSubtitle').textContent = '本地暂无已安装的 skill'
      grid.innerHTML = \`
        <div class="empty-installed" style="grid-column:1/-1">
          <div class="empty-icon">📭</div>
          <p>还没有安装任何 skill</p>
          <p style="margin-top:.5rem"><a onclick="switchTab('discover')">去发现 Skills →</a></p>
        </div>
      \`
      return
    }

    document.getElementById('installedSubtitle').textContent = \`共 \${skills.length} 个已安装的 skill\`
    grid.innerHTML = skills.map((s, i) => \`
      <div class="card">
        <div class="card-top">
          <div class="card-name">\${esc(s.name)}</div>
          <div class="installed-badge">✓ 已安装</div>
        </div>
        <div class="installed-path">\${esc(s.skillDir)}</div>
        \${s.description ? \`<div class="card-desc">\${esc(s.description)}</div>\` : ''}
        <div class="card-meta" style="margin-top:auto">
          <span>📅 \${formatDate(s.installedAt)}</span>
        </div>
        <div class="card-actions">
          <button class="btn-detail" onclick="openDetail(\${i})">查看详情</button>
          <button class="btn-uninstall" onclick="uninstallSkill(\${i}, this)">卸载</button>
        </div>
      </div>
    \`).join('')
    // 缓存当前 skills 供 detail / uninstall 使用
    window._installedSkills = skills
  }

  // ── 详情 Modal ──────────────────────────────────────────────────────────────
  async function openDetail(idx) {
    const skill = window._installedSkills[idx]
    if (!skill) return
    document.getElementById('detailTitle').textContent = skill.name
    document.getElementById('detailPath').textContent = skill.mdPath
    document.getElementById('detailBody').innerHTML = '<span class="spinner"></span> 加载中…'
    document.getElementById('detailOverlay').classList.add('open')

    try {
      const r = await fetch('/api/skill-detail?path=' + encodeURIComponent(skill.mdPath))
      if (!r.ok) throw new Error(r.statusText)
      const text = await r.text()
      document.getElementById('detailBody').innerHTML = renderMarkdown(text)
    } catch (e) {
      document.getElementById('detailBody').textContent = '加载失败: ' + e.message
    }
  }

  function closeDetail() {
    document.getElementById('detailOverlay').classList.remove('open')
  }
  document.getElementById('detailClose').addEventListener('click', closeDetail)
  document.getElementById('detailOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeDetail()
  })

  // 简易 Markdown → HTML
  function renderMarkdown(md) {
    // 去掉 frontmatter
    md = md.replace(/^---[\\s\\S]*?---\\n*/, '')
    let html = esc(md)
    // code blocks
    html = html.replace(/\`\`\`(\\w*)\\n([\\s\\S]*?)\`\`\`/g, '<pre><code>$2</code></pre>')
    // inline code
    html = html.replace(/\`([^\`]+)\`/g, '<code>$1</code>')
    // headings
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>')
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>')
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // bold
    html = html.replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')
    // lists
    html = html.replace(/^- (.+)$/gm, '• $1')
    // links
    html = html.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<a href="$2" target="_blank" style="color:var(--accent)">$1</a>')
    // blank lines → paragraph breaks
    html = html.replace(/\\n\\n/g, '<br><br>')
    return html
  }

  // ── 卸载 ────────────────────────────────────────────────────────────────────
  async function uninstallSkill(idx, btn) {
    const skill = window._installedSkills[idx]
    if (!skill) return
    if (!confirm(\`确定要卸载 "\${skill.name}" 吗？\\n\\n路径: \${skill.skillDir}\`)) return

    btn.disabled = true
    btn.textContent = '卸载中…'

    try {
      const r = await fetch('/api/uninstall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillDir: skill.skillDir }),
      })
      const d = await r.json()
      if (d.ok) {
        // 刷新已安装列表
        loadInstalledView()
      } else {
        alert('卸载失败: ' + (d.error || '未知错误'))
        btn.disabled = false
        btn.textContent = '卸载'
      }
    } catch (e) {
      alert('卸载失败: ' + e.message)
      btn.disabled = false
      btn.textContent = '卸载'
    }
  }

  // ── 初始化 ──────────────────────────────────────────────────────────────────
  async function init() {
    await loadInstalled()
    await search('')
    // 预加载 badge 数量
    fetch('/api/installed-details').then(r => r.json()).then(d => {
      const count = (d.skills || []).length
      const badge = document.getElementById('installedBadge')
      badge.textContent = count
      badge.style.display = count ? '' : 'none'
    }).catch(() => {})
  }

  async function loadInstalled() {
    try {
      const r = await fetch('/api/installed')
      const d = await r.json()
      installedPkgs = new Set(d.installed || [])
    } catch {}
  }

  // ── 搜索 ────────────────────────────────────────────────────────────────────
  async function search(q) {
    if (isSearching) return
    isSearching = true
    setStatus('<span class="spinner"></span>搜索中…')
    showSkeleton()
    try {
      const r = await fetch('/api/search?q=' + encodeURIComponent(q))
      const d = await r.json()
      allSkills = d.results || []
    } catch {
      allSkills = []
    }
    isSearching = false
    render()
  }

  function quickSearch(q) {
    document.getElementById('searchInput').value = q
    search(q)
  }

  function showSkeleton() {
    const grid = document.getElementById('grid')
    grid.innerHTML = Array(6).fill(\`
      <div class="skeleton-card">
        <div class="skeleton-line w60"></div>
        <div class="skeleton-line w80"></div>
        <div class="skeleton-line w40"></div>
        <div class="skeleton-btn"></div>
      </div>
    \`).join('')
  }

  // ── 渲染 ────────────────────────────────────────────────────────────────────
  function render() {
    const filtered = activeCategory === 'All'
      ? allSkills
      : allSkills.filter(s => s.category === activeCategory)

    setStatus(filtered.length ? \`共 \${filtered.length} 个 skill\` : '没有找到匹配的 skill')

    const grid = document.getElementById('grid')
    if (!filtered.length) {
      grid.innerHTML = '<div class="empty">😕 没有找到相关 skill，试试其他关键词？</div>'
      return
    }

    grid.innerHTML = filtered.map((skill, idx) => {
      const installed = [...installedPkgs].some(p => p.includes(skill.name) || p === skill.package)
      const rawInstalls = skill.installsRaw || 0
      const isHot = rawInstalls >= 100000
      // 排名：仅在无筛选时显示
      const globalIdx = allSkills.indexOf(skill)
      const rank = (activeCategory === 'All' && !document.getElementById('searchInput').value.trim()) ? globalIdx + 1 : 0
      return \`
        <div class="card">
          <div class="card-top">
            \${rank ? \`<span class="card-rank \${rank <= 3 ? 'top3' : ''}">#\${rank}</span>\` : ''}
            <div class="card-name">\${esc(skill.name)}</div>
            \${isHot ? '<span class="badge-hot">🔥 热门</span>' : ''}
            \${installed ? '<div class="installed-badge">✓ 已安装</div>' : ''}
          </div>
          <div class="card-pkg">\${esc(skill.package)}</div>
          \${skill.description ? \`<div class="card-desc">\${esc(skill.description)}</div>\` : ''}
          <div class="card-meta">
            <span class="card-category">\${esc(skill.category)}</span>
            <span>📦 \${esc(skill.source)}</span>
            \${skill.installs && skill.installs !== '—' ? \`<span>⬇️ \${esc(skill.installs)}</span>\` : ''}
          </div>
          <button class="btn-install" onclick="openInstall(\${JSON.stringify(skill).replace(/"/g,'&quot;')})"
            \${installed ? 'disabled' : ''}>
            \${installed ? '已安装' : '一键安装'}
          </button>
        </div>
      \`
    }).join('')
  }

  function setStatus(html) {
    document.getElementById('statusBar').innerHTML = html
  }

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
  }

  function formatDate(iso) {
    if (!iso) return '未知'
    const d = new Date(iso)
    const now = new Date()
    const diff = now - d
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前'
    if (diff < 604800000) return Math.floor(diff / 86400000) + ' 天前'
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0')
  }

  // ── 搜索防抖 ────────────────────────────────────────────────────────────────
  document.getElementById('searchInput').addEventListener('input', e => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => search(e.target.value.trim()), 300)
  })

  // ── 分类 chip ───────────────────────────────────────────────────────────────
  document.getElementById('chips').addEventListener('click', e => {
    const chip = e.target.closest('.chip')
    if (!chip) return
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'))
    chip.classList.add('active')
    activeCategory = chip.dataset.cat
    render()
  })

  // ── 安装抽屉 ────────────────────────────────────────────────────────────────
  function openInstall(skill) {
    document.getElementById('drawerTitle').textContent = '安装 ' + skill.name
    document.getElementById('drawerPkg').textContent = skill.package
    const log = document.getElementById('drawerLog')
    log.innerHTML = ''

    document.getElementById('drawer').classList.add('open')
    document.getElementById('drawerOverlay').classList.add('open')

    appendLog('info', '▶ npx skills add ' + skill.package + ' -g -y')
    appendLog('', '正在安装，请稍候…')

    fetch('/api/install', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: skill.package }),
    }).then(r => {
      const reader = r.body.getReader()
      const decoder = new TextDecoder()
      // 剥离 ANSI 转义码
      const stripAnsi = s => s.replace(/\\x1b\\[[0-9;]*[mGKHFJABCDSThlsu?]|\\x1b\\][^\\x07]*\\x07|\\r/g, '')
      function read() {
        reader.read().then(({ done, value }) => {
          if (done) return
          const text = stripAnsi(decoder.decode(value))
          for (const line of text.split('\\n')) {
            const trimmed = line.trim()
            if (!trimmed) continue
            // 检查 exit code 标记
            const exitMatch = trimmed.match(/^__EXIT__:(-?\\d+)$/)
            if (exitMatch) {
              const code = parseInt(exitMatch[1], 10)
              if (code === 0) {
                appendLog('success', '✓ 安装完成')
                installedPkgs.add(skill.package)
                // 已安装视图每次切换都会重新请求，无需额外处理
                render()
              } else {
                appendLog('error', \`✗ 安装失败（exit code: \${code}）\`)
              }
              return
            }
            appendLog(classifyLine(trimmed), trimmed)
          }
          read()
        })
      }
      read()
    }).catch(e => appendLog('error', '✗ 安装失败: ' + e.message))
  }

  function classifyLine(line) {
    const l = line.toLowerCase()
    if (l.includes('error') || l.includes('failed') || l.includes('✗')) return 'error'
    if (l.includes('success') || l.includes('added') || l.includes('✓')) return 'success'
    if (l.includes('info') || l.startsWith('▶') || l.startsWith('>')) return 'info'
    return ''
  }

  function appendLog(cls, text) {
    const log = document.getElementById('drawerLog')
    const span = document.createElement('span')
    span.className = 'log-line' + (cls ? ' ' + cls : '')
    span.textContent = text
    log.appendChild(span)
    log.appendChild(document.createTextNode('\\n'))
    log.scrollTop = log.scrollHeight
  }

  function closeDrawer() {
    document.getElementById('drawer').classList.remove('open')
    document.getElementById('drawerOverlay').classList.remove('open')
  }

  document.getElementById('drawerClose').addEventListener('click', closeDrawer)
  document.getElementById('drawerCloseBottom').addEventListener('click', closeDrawer)
  document.getElementById('drawerOverlay').addEventListener('click', closeDrawer)

  // ── 启动 ────────────────────────────────────────────────────────────────────
  init()
</script>
</body>
</html>`

// ── HTTP 服务 ─────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`)
  const pathname = reqUrl.pathname

  // GET / → HTML
  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(HTML)
    return
  }

  // GET /api/search?q=xxx
  if (req.method === 'GET' && pathname === '/api/search') {
    const q = (reqUrl.searchParams.get('q') || '').trim()
    const board = await getLeaderboard()
    let results

    if (!q) {
      // 空查询 → 排行榜，fallback 到内置列表
      results = board.length ? board.slice(0, 100) : DEFAULT_SKILLS
    } else {
      // 先从排行榜缓存秒搜
      const ql = q.toLowerCase()
      const fromBoard = board.filter(s =>
        s.name.toLowerCase().includes(ql) ||
        s.source.toLowerCase().includes(ql) ||
        s.category.toLowerCase().includes(ql)
      )
      // 再从内置列表搜
      const fromDefault = filterDefault(q)
      // 合并去重
      const seen = new Set()
      results = []
      for (const s of [...fromBoard, ...fromDefault]) {
        if (!seen.has(s.package)) {
          seen.add(s.package)
          results.push(s)
        }
      }
      // 如果缓存结果不够，补充 CLI 搜索
      if (results.length < 5) {
        const fromCLI = await searchSkillsCLI(q)
        for (const s of fromCLI) {
          if (!seen.has(s.package)) {
            seen.add(s.package)
            results.push(s)
          }
        }
      }
      if (!results.length) results = DEFAULT_SKILLS
    }

    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    })
    res.end(JSON.stringify({ results }))
    return
  }

  // GET /api/installed
  if (req.method === 'GET' && pathname === '/api/installed') {
    const installed = await getInstalledSkills()
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ installed }))
    return
  }

  // GET /api/installed-details
  if (req.method === 'GET' && pathname === '/api/installed-details') {
    const details = getInstalledDetails()
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ skills: details }))
    return
  }

  // GET /api/skill-detail?path=xxx  读取 SKILL.md 原文
  if (req.method === 'GET' && pathname === '/api/skill-detail') {
    const mdPath = reqUrl.searchParams.get('path') || ''
    // 安全检查：只允许读 ~/.claude/skills/ 或 ~/.agents/skills/ 下的文件
    const home = process.env.HOME
    const allowed = [
      path.join(home, '.claude', 'skills'),
      path.join(home, '.agents', 'skills'),
    ]
    const resolved = path.resolve(mdPath)
    if (!allowed.some(a => resolved.startsWith(a)) || !resolved.endsWith('SKILL.md')) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    try {
      const content = fs.readFileSync(resolved, 'utf8')
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(content)
    } catch {
      res.writeHead(404)
      res.end('File not found')
    }
    return
  }

  // POST /api/uninstall  body: { skillDir }
  if (req.method === 'POST' && pathname === '/api/uninstall') {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      let skillDir
      try {
        skillDir = JSON.parse(body).skillDir
      } catch {
        res.writeHead(400)
        res.end('Bad JSON')
        return
      }
      const home = process.env.HOME
      const resolved = path.resolve(skillDir)
      const allowed = [
        path.join(home, '.claude', 'skills'),
        path.join(home, '.agents', 'skills'),
      ]
      if (!allowed.some(a => resolved.startsWith(a))) {
        res.writeHead(403)
        res.end(JSON.stringify({ ok: false, error: 'Forbidden path' }))
        return
      }
      try {
        // 检查是否是 symlink，是则只删 symlink
        const stat = fs.lstatSync(resolved)
        if (stat.isSymbolicLink()) {
          fs.unlinkSync(resolved)
        } else {
          fs.rmSync(resolved, { recursive: true, force: true })
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: e.message }))
      }
    })
    return
  }

  // POST /api/install  body: { package }
  if (req.method === 'POST' && pathname === '/api/install') {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      let pkg
      try {
        pkg = JSON.parse(body).package
      } catch {
        res.writeHead(400)
        res.end('Bad JSON')
        return
      }
      if (!pkg || !/^[a-zA-Z0-9_@./:-]+$/.test(pkg)) {
        res.writeHead(400)
        res.end('Invalid package name')
        return
      }

      const fnmBin = '/Users/yichen/.local/share/fnm/node-versions/v24.13.0/installation/bin'
      const env = {
        ...process.env,
        PATH: `${fnmBin}:${process.env.PATH}`,
        FORCE_COLOR: '0',
        NO_COLOR: '1',
      }

      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
      })

      const child = spawn('npx', ['skills', 'add', pkg, '-g', '-y'], {
        env,
        shell: false,
      })

      child.stdout.on('data', (d) => res.write(d))
      child.stderr.on('data', (d) => res.write(d))
      child.on('close', (code) => {
        res.write(`\n__EXIT__:${code ?? 0}\n`)
        res.end()
      })
      child.on('error', (e) => {
        res.write(`Error: ${e.message}\n__EXIT__:1\n`)
        res.end()
      })
    })
    return
  }

  res.writeHead(404)
  res.end('Not found')
})

server.listen(PORT, '127.0.0.1', async () => {
  console.log(`\n🧩 Skills Browser 已启动`)
  console.log(`   访问: http://localhost:${PORT}`)
  // 预拉取排行榜
  await fetchLeaderboard()
  console.log('')
  // 自动打开浏览器
  spawn('open', [`http://localhost:${PORT}`], { detached: true, stdio: 'ignore' }).unref()
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`❌ 端口 ${PORT} 已被占用，请先关闭其他服务`)
  } else {
    console.error('❌ 服务器错误:', e.message)
  }
  process.exit(1)
})

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { DefaultTheme } from 'vitepress'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DOCS_DIR = path.resolve(CURRENT_DIR, '..')

/**
 * 目录名到展示标题的映射（新建目录不配置也能自动生成友好标题）
 */
const DIR_LABELS: Record<string, string> = {
  database: '数据库 (Database)',
  'query-optimization': '查询优化 (Query Optimization)',
  storage: '存储引擎 (Storage)',
  transactions: '事务与并发 (Transactions)',
  'distributed-systems': '分布式系统 (Distributed Systems)',
  os: '操作系统 (OS)',
  network: '计算机网络 (Network)',
  algorithms: '算法与数据结构 (Algorithms)',
  rust: 'Rust 语言 (Rust)',
  async: '异步编程 (Async)',
  papers: '论文精读 (Papers)',
  notes: '随记与摘录 (Notes)'
}

const IGNORED_TOP_DIRS = new Set(['.vitepress', 'public', 'guide'])

function formatName(name: string): string {
  if (DIR_LABELS[name]) return DIR_LABELS[name]
  return name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function extractTitle(filePath: string, fallbackName: string): string {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (fmMatch) {
      const titleMatch = fmMatch[1].match(/^title:\s*(.+)$/m)
      if (titleMatch) {
        return titleMatch[1].trim().replace(/^['"]|['"]$/g, '')
      }
    }
    const h1Match = content.match(/^#\s+(.+)$/m)
    if (h1Match) {
      return h1Match[1].trim()
    }
  } catch {
    // Fallback to formatted filename
  }
  return formatName(fallbackName)
}

function isHiddenInSidebar(filePath: string): boolean {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (fmMatch && /^hideInSidebar:\s*true\s*$/m.test(fmMatch[1])) {
      return true
    }
  } catch {
    // Ignore read errors
  }
  return false
}

function scanDirectory(dirPath: string, urlPrefix: string): DefaultTheme.SidebarItem[] {
  if (!fs.existsSync(dirPath)) return []

  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
  const items: DefaultTheme.SidebarItem[] = []

  // 如果存在 index.md，作为当前目录的概览页放在最前面
  const indexPath = path.join(dirPath, 'index.md')
  if (fs.existsSync(indexPath)) {
    items.push({
      text: '概览',
      link: `${urlPrefix}/`
    })
  }

  // 当前目录下的普通 markdown 笔记（支持 hideInSidebar: true 隐藏附属页，如问答归档）
  const mdFiles = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith('.md') &&
        entry.name !== 'index.md' &&
        !isHiddenInSidebar(path.join(dirPath, entry.name))
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const file of mdFiles) {
    const slug = file.name.replace(/\.md$/, '')
    const fullPath = path.join(dirPath, file.name)
    items.push({
      text: extractTitle(fullPath, slug),
      link: `${urlPrefix}/${slug}`
    })
  }

  // 递归扫描子目录
  const subDirs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const subDir of subDirs) {
    const subPath = path.join(dirPath, subDir.name)
    const subItems = scanDirectory(subPath, `${urlPrefix}/${subDir.name}`)
    if (subItems.length > 0) {
      items.push({
        text: formatName(subDir.name),
        collapsed: false,
        items: subItems
      })
    }
  }

  return items
}

export function buildAutoSidebar(): DefaultTheme.SidebarItem[] {
  const sidebar: DefaultTheme.SidebarItem[] = [
    {
      text: '学习导航',
      items: [
        { text: '学习地图 & 复习看板', link: '/roadmap' },
        { text: '优质博客与学习资源', link: '/resources' },
        { text: '防吃灰笔记工作流', link: '/guide/workflow' },
        { text: '笔记模板库', link: '/guide/templates' }
      ]
    }
  ]

  const topEntries = fs
    .readdirSync(DOCS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && !IGNORED_TOP_DIRS.has(entry.name))

  // 优先展示 database 和 papers，其余目录按字母排序
  const preferredOrder = ['database', 'papers', 'notes']
  topEntries.sort((a, b) => {
    const ia = preferredOrder.indexOf(a.name)
    const ib = preferredOrder.indexOf(b.name)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return a.name.localeCompare(b.name)
  })

  for (const dir of topEntries) {
    const dirItems = scanDirectory(path.join(DOCS_DIR, dir.name), `/${dir.name}`)
    if (dirItems.length > 0) {
      sidebar.push({
        text: formatName(dir.name),
        collapsed: false,
        items: dirItems
      })
    }
  }

  return sidebar
}

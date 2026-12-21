import { createContentLoader } from 'vitepress'

export type NoteStatus = 'reading' | 'need-review' | 'mastered' | ''

export interface NoteItem {
  title: string
  url: string
  date: string
  status: NoteStatus
  tags: string[]
  category: string
  source: string
  paper: string
  summary: string
}

declare const data: NoteItem[]
export { data }

function normalizeDate(rawDate: unknown): string {
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return rawDate.toISOString().slice(0, 10)
  }
  if (typeof rawDate === 'string') {
    return rawDate.trim().slice(0, 10)
  }
  return ''
}

function normalizeStatus(rawStatus: unknown): NoteStatus {
  if (rawStatus === 'reading' || rawStatus === 'need-review' || rawStatus === 'mastered') {
    return rawStatus
  }
  return ''
}

export default createContentLoader('**/*.md', {
  transform(raw): NoteItem[] {
    return raw
      .filter(({ url, frontmatter }) => {
        if (frontmatter.excludeFromDashboard === true) return false
        if (url === '/' || url === '/roadmap' || url === '/roadmap.html') return false
        if (url.startsWith('/guide/')) return false
        if (url.endsWith('/') || url.endsWith('/index.html')) return false
        return true
      })
      .map(({ url, frontmatter }) => {
        const cleanPath = url.replace(/^\/|\/$/g, '').replace(/\.html$/, '')
        const segments = cleanPath.split('/').filter(Boolean)
        const inferredCategory = segments.length > 1 ? segments[0] : 'notes'

        return {
          title: typeof frontmatter.title === 'string' && frontmatter.title.trim()
            ? frontmatter.title.trim()
            : segments[segments.length - 1] || 'Untitled',
          url,
          date: normalizeDate(frontmatter.date),
          status: normalizeStatus(frontmatter.status),
          tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.map((t) => String(t)) : [],
          category: typeof frontmatter.category === 'string' && frontmatter.category.trim()
            ? frontmatter.category.trim()
            : inferredCategory,
          source: typeof frontmatter.source === 'string' ? frontmatter.source.trim() : '',
          paper: typeof frontmatter.paper === 'string' ? frontmatter.paper.trim() : '',
          summary: typeof frontmatter.summary === 'string' ? frontmatter.summary.trim() : ''
        }
      })
      .sort((a, b) => {
        if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '')
        return a.title.localeCompare(b.title)
      })
  }
})

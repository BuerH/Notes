<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

const { frontmatter } = useData()

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  reading: { label: '学习中', cls: 'status-reading' },
  'need-review': { label: '待复习', cls: 'status-review' },
  mastered: { label: '已掌握', cls: 'status-mastered' }
}

const statusInfo = computed(() => {
  const status = frontmatter.value.status
  return typeof status === 'string' && STATUS_MAP[status] ? STATUS_MAP[status] : null
})

const formattedDate = computed(() => {
  const raw = frontmatter.value.date
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10)
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().slice(0, 10)
  }
  return ''
})

const tags = computed<string[]>(() => {
  const raw = frontmatter.value.tags
  return Array.isArray(raw) ? raw.map((t) => String(t)) : []
})

const sourceUrl = computed(() => {
  const raw = frontmatter.value.source
  return typeof raw === 'string' ? raw.trim() : ''
})

const paperUrl = computed(() => {
  const raw = frontmatter.value.paper
  return typeof raw === 'string' ? raw.trim() : ''
})

const qaHref = computed(() => {
  const raw = frontmatter.value.qa
  if (typeof raw !== 'string' || !raw.trim()) return ''
  const trimmed = raw.trim()
  return trimmed.startsWith('http://') || trimmed.startsWith('https://')
    ? trimmed
    : withBase(trimmed)
})

const shouldShow = computed(() => {
  if (frontmatter.value.layout === 'home') return false
  return Boolean(
    statusInfo.value ||
    formattedDate.value ||
    tags.value.length > 0 ||
    sourceUrl.value ||
    paperUrl.value ||
    qaHref.value
  )
})
</script>

<template>
  <div v-if="shouldShow" class="note-meta-card">
    <div class="note-meta-row">
      <span v-if="statusInfo" class="note-badge" :class="statusInfo.cls">
        {{ statusInfo.label }}
      </span>
      <span v-if="formattedDate" class="note-meta-item">
        记录于 {{ formattedDate }}
      </span>
      <a
        v-if="sourceUrl"
        :href="sourceUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="note-meta-link"
      >
        阅读原文 ↗
      </a>
      <a
        v-if="paperUrl"
        :href="paperUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="note-meta-link"
      >
        原始论文 ↗
      </a>
      <a
        v-if="qaHref"
        :href="qaHref"
        class="note-meta-link"
      >
        疑难问答展开 →
      </a>
    </div>

    <div v-if="tags.length > 0" class="note-tags-row">
      <span v-for="tag in tags" :key="tag" class="note-tag">#{{ tag }}</span>
    </div>
  </div>
</template>

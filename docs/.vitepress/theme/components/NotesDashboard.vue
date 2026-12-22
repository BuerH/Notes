<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as allNotes, type NoteItem } from '../../notes.data'

const props = withDefaults(
  defineProps<{
    filterTag?: string
    filterCategory?: string
    showStats?: boolean
  }>(),
  {
    filterTag: '',
    filterCategory: '',
    showStats: true
  }
)

const STATUS_META: Record<string, { label: string; cls: string }> = {
  reading: { label: '学习中', cls: 'status-reading' },
  'need-review': { label: '待复习', cls: 'status-review' },
  mastered: { label: '已掌握', cls: 'status-mastered' }
}

const CATEGORY_LABELS: Record<string, string> = {
  database: '数据库',
  'distributed-systems': '分布式系统',
  os: '操作系统',
  network: '计算机网络',
  algorithms: '算法',
  rust: 'Rust',
  papers: '论文精读',
  notes: '随记'
}

const selectedStatus = ref<string>('all')
const selectedTag = ref<string>('all')

const scopedNotes = computed<NoteItem[]>(() => {
  return allNotes.filter((note) => {
    if (props.filterCategory && note.category !== props.filterCategory) return false
    if (props.filterTag && !note.tags.includes(props.filterTag)) return false
    return true
  })
})

const stats = computed(() => {
  const list = scopedNotes.value
  return {
    total: list.length,
    reading: list.filter((n) => n.status === 'reading').length,
    review: list.filter((n) => n.status === 'need-review').length,
    mastered: list.filter((n) => n.status === 'mastered').length
  }
})

const availableTags = computed<string[]>(() => {
  const set = new Set<string>()
  for (const note of scopedNotes.value) {
    for (const tag of note.tags) {
      if (tag !== props.filterTag) {
        set.add(tag)
      }
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
})

const filteredNotes = computed<NoteItem[]>(() => {
  return scopedNotes.value.filter((note) => {
    if (selectedStatus.value !== 'all' && note.status !== selectedStatus.value) return false
    if (selectedTag.value !== 'all' && !note.tags.includes(selectedTag.value)) return false
    return true
  })
})

function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] || category
}
</script>

<template>
  <div class="study-dashboard">
    <div v-if="showStats" class="study-stats-grid">
      <button
        type="button"
        class="study-stat-card"
        :class="{ active: selectedStatus === 'all' }"
        @click="selectedStatus = 'all'"
      >
        <span class="study-stat-num">{{ stats.total }}</span>
        <span class="study-stat-label">全部笔记</span>
      </button>
      <button
        type="button"
        class="study-stat-card"
        :class="{ active: selectedStatus === 'reading' }"
        @click="selectedStatus = 'reading'"
      >
        <span class="study-stat-num">{{ stats.reading }}</span>
        <span class="study-stat-label">学习中</span>
      </button>
      <button
        type="button"
        class="study-stat-card"
        :class="{ active: selectedStatus === 'need-review' }"
        @click="selectedStatus = 'need-review'"
      >
        <span class="study-stat-num">{{ stats.review }}</span>
        <span class="study-stat-label">待复习</span>
      </button>
      <button
        type="button"
        class="study-stat-card"
        :class="{ active: selectedStatus === 'mastered' }"
        @click="selectedStatus = 'mastered'"
      >
        <span class="study-stat-num">{{ stats.mastered }}</span>
        <span class="study-stat-label">已掌握</span>
      </button>
    </div>

    <div v-if="availableTags.length > 0" class="study-filter-bar">
      <span class="study-filter-label">标签筛选：</span>
      <button
        type="button"
        class="study-filter-chip"
        :class="{ active: selectedTag === 'all' }"
        @click="selectedTag = 'all'"
      >
        全部
      </button>
      <button
        v-for="tag in availableTags"
        :key="tag"
        type="button"
        class="study-filter-chip"
        :class="{ active: selectedTag === tag }"
        @click="selectedTag = tag"
      >
        #{{ tag }}
      </button>
    </div>

    <div v-if="filteredNotes.length === 0" class="study-empty">
      当前筛选条件下还没有笔记。新建一个 Markdown 文件并推送到 GitHub，这里就会自动更新。
    </div>

    <div v-else class="study-note-list">
      <div v-for="note in filteredNotes" :key="note.url" class="study-note-item">
        <div class="study-note-header">
          <a :href="withBase(note.url)" class="study-note-title">
            {{ note.title }}
          </a>
          <span
            v-if="note.status && STATUS_META[note.status]"
            class="note-badge"
            :class="STATUS_META[note.status].cls"
          >
            {{ STATUS_META[note.status].label }}
          </span>
        </div>

        <p v-if="note.summary" class="study-note-summary">
          {{ note.summary }}
        </p>

        <div class="study-note-footer">
          <span class="study-note-meta">{{ getCategoryLabel(note.category) }}</span>
          <span v-if="note.date" class="study-note-meta">{{ note.date }}</span>
          <a
            v-if="note.source"
            :href="note.source"
            target="_blank"
            rel="noopener noreferrer"
            class="study-note-source"
          >
            原文 ↗
          </a>
          <div v-if="note.tags.length > 0" class="study-note-tags">
            <span v-for="tag in note.tags" :key="tag" class="note-tag">#{{ tag }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

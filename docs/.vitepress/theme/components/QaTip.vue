<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { withBase } from 'vitepress'

const props = withDefaults(
  defineProps<{
    to?: string
    title?: string
    tip: string
    linkText?: string
  }>(),
  {
    to: '',
    title: '',
    linkText: '查看完整问答 →'
  }
)

const wrapperRef = ref<HTMLElement | null>(null)
const isOpen = ref(false)
const placement = ref<'top' | 'bottom'>('top')
const align = ref<'left' | 'center' | 'right'>('center')
let closeTimer: ReturnType<typeof setTimeout> | null = null

const resolvedHref = computed(() => {
  const raw = props.to.trim()
  if (!raw) return ''
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('#')) {
    return raw
  }
  return withBase(raw)
})

const isExternal = computed(() => {
  return resolvedHref.value.startsWith('http://') || resolvedHref.value.startsWith('https://')
})

function updatePosition() {
  if (typeof window === 'undefined' || !wrapperRef.value) return
  const rect = wrapperRef.value.getBoundingClientRect()
  placement.value = rect.top < 210 ? 'bottom' : 'top'

  if (rect.left < 170) {
    align.value = 'left'
  } else if (window.innerWidth - rect.right < 170) {
    align.value = 'right'
  } else {
    align.value = 'center'
  }
}

function openPopover() {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
  updatePosition()
  isOpen.value = true
}

function scheduleClose() {
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = setTimeout(() => {
    isOpen.value = false
    closeTimer = null
  }, 120)
}

function handleFocusOut(event: FocusEvent) {
  const nextTarget = event.relatedTarget as Node | null
  if (wrapperRef.value && nextTarget && wrapperRef.value.contains(nextTarget)) {
    return
  }
  isOpen.value = false
}

onBeforeUnmount(() => {
  if (closeTimer) clearTimeout(closeTimer)
})
</script>

<template>
  <span
    ref="wrapperRef"
    class="qa-tip-wrap"
    @mouseenter="openPopover"
    @mouseleave="scheduleClose"
    @focusin="openPopover"
    @focusout="handleFocusOut"
  >
    <a
      v-if="resolvedHref"
      :href="resolvedHref"
      :target="isExternal ? '_blank' : undefined"
      :rel="isExternal ? 'noopener noreferrer' : undefined"
      class="qa-tip-trigger"
    >
      <slot />
      <span class="qa-tip-mark" aria-hidden="true">?</span>
    </a>
    <span v-else class="qa-tip-trigger" tabindex="0">
      <slot />
      <span class="qa-tip-mark" aria-hidden="true">?</span>
    </span>

    <span
      v-show="isOpen"
      class="qa-tip-popover"
      :class="[`is-${placement}`, `align-${align}`]"
      role="tooltip"
    >
      <span class="qa-tip-header">
        <span class="qa-tip-pill">Q&amp;A</span>
        <span v-if="title" class="qa-tip-title">{{ title }}</span>
      </span>
      <span class="qa-tip-body">{{ tip }}</span>
      <a
        v-if="resolvedHref"
        :href="resolvedHref"
        :target="isExternal ? '_blank' : undefined"
        :rel="isExternal ? 'noopener noreferrer' : undefined"
        class="qa-tip-link"
      >
        {{ linkText }}
      </a>
    </span>
  </span>
</template>

import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import NoteMeta from './components/NoteMeta.vue'
import NotesDashboard from './components/NotesDashboard.vue'
import QaTip from './components/QaTip.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-before': () => h(NoteMeta)
    })
  },
  enhanceApp({ app }) {
    app.component('NotesDashboard', NotesDashboard)
    app.component('QaTip', QaTip)
  }
} satisfies Theme

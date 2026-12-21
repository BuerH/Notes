import { defineConfig } from 'vitepress'
import { buildAutoSidebar } from './sidebar.mts'

function resolveBase(): string {
  if (process.env.VITEPRESS_BASE) {
    return process.env.VITEPRESS_BASE
  }
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
  if (!repo || repo.endsWith('.github.io')) {
    return '/'
  }
  return `/${repo}/`
}

export default defineConfig({
  lang: 'zh-CN',
  title: 'Study Notes',
  description: '个人技术学习仓库与数字笔记花园——记录、沉淀、随时复习',
  base: resolveBase(),
  cleanUrls: true,
  lastUpdated: true,

  markdown: {
    math: true,
    lineNumbers: false
  },

  themeConfig: {
    siteTitle: 'Study Notes',

    nav: [
      { text: '首页', link: '/' },
      { text: '学习看板', link: '/roadmap' },
      { text: '数据库', link: '/database/' },
      { text: '论文清单', link: '/papers/' },
      { text: '资源库', link: '/resources' },
      {
        text: '使用指南',
        items: [
          { text: '防吃灰笔记工作流', link: '/guide/workflow' },
          { text: '笔记模板库', link: '/guide/templates' }
        ]
      }
    ],

    sidebar: buildAutoSidebar(),

    outline: {
      level: [2, 3],
      label: '本页目录'
    },

    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索笔记',
            buttonAriaLabel: '搜索笔记'
          },
          modal: {
            noResultsText: '没有找到相关笔记',
            resetButtonTitle: '清除查询条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },

    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },

    lastUpdated: {
      text: '最后更新于',
      formatOptions: {
        dateStyle: 'short',
        timeStyle: 'short'
      }
    },

    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录菜单',
    darkModeSwitchLabel: '主题切换',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式'
  }
})

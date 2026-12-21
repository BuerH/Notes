# Study Notes

个人技术学习仓库与在线知识库：平时用纯 Markdown 记录学习笔记与论文精读，推送到 GitHub 后由 **GitHub Actions** 自动构建并免费发布到 **GitHub Pages**，本地无需部署任何服务。

---

## 3 步上线你的 GitHub Pages 博客

### 1. 在 GitHub 上新建一个仓库

例如命名为 `Study`（或任意你喜欢的名字；如果你命名为 `<你的用户名>.github.io`，站点将直接挂载在根域名下）。

### 2. 把本仓库推送到 GitHub

```bash
git add .
git commit -m "init: setup study notes with VitePress and Cascades note"
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

### 3. 开启 GitHub Pages（只需设置一次）

1. 打开 GitHub 仓库页面，进入 **Settings → Pages**。
2. 在 **Build and deployment → Source** 下拉菜单中，选择 **GitHub Actions**。
3. 回到仓库的 **Actions** 标签页，等待 `Deploy Study Notes to GitHub Pages` 运行完成（约 1 分钟）。
4. 完成后即可访问你的个人学习博客：`https://<你的用户名>.github.io/<你的仓库名>/`。

> 站点路径已根据 `GITHUB_REPOSITORY` 自动适配，**不需要**手动修改 `base` 配置。

---

## 日常怎么新增笔记？（零配置维护）

无论是**在本地编辑器写好再 `git push`**，还是**直接在 GitHub 网页端点击 `Add file → Create new file`**，只需按领域把 `.md` 文件放到 `docs/` 下对应目录即可：

```text
docs/
├── database/
│   ├── index.md                      # 数据库学习总览（自动聚合该领域笔记）
│   └── query-optimization/
│       └── cascades.md               # 论文精读示例
├── papers/
│   └── index.md                      # 论文清单（自动聚合所有带 paper 标签的笔记）
├── guide/
│   ├── workflow.md                   # 防吃灰学习与复习工作流
│   └── templates.md                  # 各类笔记模板
└── roadmap.md                        # 学习地图与复习看板（自动聚合全站笔记）
```

新建任意 `.md` 文件并写好顶部的 frontmatter：

```yaml
---
title: 你的笔记标题
date: 2026-12-21
status: reading          # reading(学习中) | need-review(待复习) | mastered(已掌握)
tags: [database, paper]  # 加上 paper 标签会自动出现在「论文清单」
source: https://...      # 原文链接（选填）
summary: 一句话概括核心收获
---
```

推送后，站点会自动完成 4 件事（无需修改任何配置文件）：
1. **左侧目录自动收录**（哪怕你新建了 `docs/distributed-systems/` 或 `docs/os/` 这样的新学科目录）
2. **文章顶部自动展示**状态徽章、日期、标签和原文直达链接
3. **「学习看板」自动统计与筛选**（按学习状态、标签随时过滤复习）
4. **「论文清单」自动汇总**所有带 `paper` 标签的笔记

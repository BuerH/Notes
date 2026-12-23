---
title: 数据库学习索引
excludeFromDashboard: true
---

# 数据库 (Database)

这里记录数据库内核相关学习笔记，涵盖查询优化（Query Optimization）、存储引擎（Storage）、事务与并发控制（Transactions）等方向。

## 推荐子目录划分

- `query-optimization/`：查询重写、逻辑/物理优化、代价模型、System R / Volcano / Cascades
- `storage/`：页结构、Buffer Pool、B+Tree、LSM-Tree
- `transactions/`：并发控制（2PL / OCC / MVCC）、日志恢复（ARIES / WAL）
- `execution/`：火山模型、向量化执行、JIT 编译执行

## 推荐博客与外部资源

- **[frankma's blog](https://frankma.me/)**：高质量数据库论文精读（Volcano / Cascades / Calcite、Morsel / X100 / JIT 执行引擎）与 Rust Arrow SQL 查询引擎实战系列（[查看完整跟读清单 →](/resources)）
- **[Paper Notes（zhjwpku）](https://paper-notes.zhjwpku.com/databases/index.html)**：体系化数据库与分布式系统经典论文笔记库，涵盖优化器、MVCC、OLAP/云原生、向量/图库、数据布局与索引结构（[查看完整专题导航 →](/resources)）

## 已记录的数据库笔记

<NotesDashboard filterCategory="database" />

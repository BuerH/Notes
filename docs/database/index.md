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

## 已记录的数据库笔记

<NotesDashboard filterCategory="database" />

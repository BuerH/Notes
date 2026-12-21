---
title: 优质博客与学习资源
excludeFromDashboard: true
---

# 优质博客与学习资源

这里收录值得长期跟读的高质量技术博客、公开课与开源参考项目（按领域分类，**不计入**「学习看板」的单篇笔记统计）。每精读完其中一篇并沉淀成笔记后，可以直接在对应清单中打勾并关联站内链接。

---

## 数据库与查询引擎 (Database & Query Engine)

### [frankma's blog](https://frankma.me/)

- **定位**：数据库内核论文精读与查询引擎工程实践博客（[全部文章归档](https://frankma.me/posts/) · [标签索引](https://frankma.me/tags/)）
- **核心方向**：查询优化器（Volcano / Cascades / Calcite）、现代执行引擎（向量化 / 编译执行 / 并行调度）、Rust Arrow SQL 查询引擎实战、存储与事务基础
- **值得跟读的系列与进度**：
  - **查询优化器（Query Optimization）**
    - [ ] Paper Reading: *The Volcano Optimizer Generator: Extensibility and Efficient Search*
    - [x] Paper Reading: *The Cascades Framework for Query Optimization* → [站内精读笔记](/database/query-optimization/cascades)（[原文](https://frankma.me/posts/papers/the-cascades-framework-for-query-optimization/)）
    - [ ] Paper Reading: *Apache Calcite: A Foundational Framework for Optimized Query Processing Over Heterogeneous Data Sources*
  - **现代查询执行引擎（Query Execution）**
    - [ ] *How Query Engines Work*
    - [ ] Paper Reading: *Morsel-Driven Parallelism*
    - [ ] Paper Reading: *MonetDB/X100: Hyper-Pipelining Query Execution*
    - [ ] Paper Reading: *Efficiently Compiling Efficient Query Plans for Modern Hardware*
    - [ ] Paper Reading: *Access Path Selection in Main-Memory Optimized Data Systems*
  - **工程实战（Rust SQL Engine）**
    - [ ] *Implementing an Arrow-based SQL Query Engine with Rust*（Part 1 ~ Part 3）
  - **存储、事务与分布式系统**
    - [ ] *B+Tree History* / *BoltDB Internals* / *Log-Structured Merge Tree*
    - [ ] *Transaction And Recover Overview*
    - [ ] *MIT 6.824 Raft Lab* / *Grokking Streaming Systems Reading Notes*

---

## 开源参考实现与源码

- **[Columbia Optimizer](https://github.com/yongwen/columbia)**：Cascades 查询优化器框架的经典 C++ 教学与工程实现（关联笔记：[Columbia 剖析](/database/query-optimization/cascades#columbia-impl)）

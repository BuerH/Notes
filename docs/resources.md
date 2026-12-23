---
title: 优质博客与学习资源
excludeFromDashboard: true
---

# 优质博客与学习资源

这里收录值得长期跟读的高质量技术博客、公开课与开源参考项目（按领域分类，**不计入**「学习看板」的单篇笔记统计）。每精读完其中一篇并沉淀成笔记后，可以直接在对应清单中打勾并关联站内链接。

---

## 数据库、分布式系统与论文精读 (Database, Distributed Systems & Papers)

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

### [Paper Notes - 论文阅读笔记（zhjwpku）](https://paper-notes.zhjwpku.com/index.html)

- **定位**：体系化的 CS / 数据库 / 分布式系统经典论文阅读笔记库（mdBook，100+ 篇笔记，[GitHub 仓库](https://github.com/zhjwpku/paper-notes)），首页还整理了三遍论文阅读法及 RedBook / DDIA References / The Morning Paper / papers-we-love 等找论文入口
- **核心专题直达**：
  - **数据库内核（[Databases](https://paper-notes.zhjwpku.com/databases/index.html)）**：
    - [查询优化器（System R / Volcano / Cascades）](https://paper-notes.zhjwpku.com/databases/optimizer/index.html)（含 [Cascades 对照笔记](https://paper-notes.zhjwpku.com/databases/optimizer/cascades.html)）
    - [并发控制（In-Memory MVCC 评测）](https://paper-notes.zhjwpku.com/databases/concurrencycontrol/index.html) · [OLTP（System R / Looking Glass）](https://paper-notes.zhjwpku.com/databases/oltp/index.html) · [OLAP（DuckDB / Lakehouse / Delta Lake / Vertica）](https://paper-notes.zhjwpku.com/databases/olap/index.html)
    - [云原生（Aurora / Taurus）](https://paper-notes.zhjwpku.com/databases/cloudnative/index.html) · [KV（RocksDB / WiscKey）](https://paper-notes.zhjwpku.com/databases/kv/index.html) · [向量库（HNSW / DiskANN / PQ）](https://paper-notes.zhjwpku.com/databases/vectordb/index.html) · [图数据库（Kuzu / Graph Algebra）](https://paper-notes.zhjwpku.com/databases/graphdb/index.html)
  - **数据布局与索引结构**：
    - [Data Layout（C-Store / Dremel / RCFile / ORC）](https://paper-notes.zhjwpku.com/datalayout/index.html)
    - [Data Structures（Bw-Tree / Linear Hashing / ART / HOT / Roaring Bitmaps / Bloom Filter）](https://paper-notes.zhjwpku.com/datastructure/index.html)
  - **分布式系统、存储与文件系统**：
    - [Distributed Systems（FLP / Paxos / VR / ZAB / Raft 对比、Borg、Chain Replication、Chandy-Lamport、ZooKeeper）](https://paper-notes.zhjwpku.com/distributedsystem/index.html)
    - [Filesystem（GFS / PolarFS）](https://paper-notes.zhjwpku.com/fs/index.html) · [Storage（Dynamo / Kudu / BlueStore）](https://paper-notes.zhjwpku.com/storage/index.html)
  - **大数据与基准测试**：
    - [BigData（MapReduce / Dataflow / Flink / Ray）](https://paper-notes.zhjwpku.com/bigdata/index.html) · [Benchmarks（TPC-H / SSB）](https://paper-notes.zhjwpku.com/benchmarks/index.html)

---

## Rust 与异步系统 (Rust & Async) {#rust-async}

### [Rust 入门秘籍（骏马金龙）— 第 13 章：Rust 异步编程和 Tokio 框架](https://rust-book.junmajinlong.com/ch100/00.html)

- **定位**：体系化的中文 Rust 教程，第 13~15 章涵盖 Tokio 异步框架、Tonic gRPC 与日志体系
- **Tokio 章节跟读清单**（关联主笔记：[Rust 异步编程与 Tokio 框架](/rust/async/tokio)）：
  - [x] 13.0 Tokio 简介与核心模型总览 → [站内笔记](/rust/async/tokio)
  - [ ] 13.1 理解 Tokio 的核心(1): runtime
  - [ ] 13.2 理解 Tokio 的核心(2): task
  - [ ] 13.3 使用 Tokio Timer
  - [ ] 13.4~13.6 Tokio task 的通信（Channel）和同步（Mutex / RwLock / Semaphore）
  - [ ] 13.7 Tokio net（TCP）网络编程
  - [ ] 13.8 理解并掌握 Tokio 异步 IO
  - [ ] 13.9 使用 Async Stream、Sink 以及 Codec Framed

### Tokio 官方权威文档

- **[Tokio Official Tutorial](https://tokio.rs/tokio/tutorial)**：官方手把手实现 Mini-Redis 的实战入门教程
- **[Async in depth](https://tokio.rs/tokio/tutorial/async)**：深入拆解 `Future`、`Poll`、`Waker` 与 Executor 机制
- **[`tokio::runtime` API 文档](https://docs.rs/tokio/latest/tokio/runtime/index.html)**：Runtime 配置与调度模型参考

---

## 开源参考实现与源码

- **[Columbia Optimizer](https://github.com/yongwen/columbia)**：Cascades 查询优化器框架的经典 C++ 教学与工程实现（关联笔记：[Columbia 剖析](/database/query-optimization/cascades#columbia-impl)）

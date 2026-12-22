---
title: Rust 学习索引
excludeFromDashboard: true
---

# Rust 语言 (Rust)

这里记录 Rust 语言核心特性与系统级编程笔记，重点覆盖所有权与内存模型、异步编程（`async`/`await`、`Future`、Tokio）、网络与并发编程等方向。

## 推荐子目录划分

- `async/`：异步编程模型（`Future`/`Poll`/`Waker`/`Pin`）、Tokio Runtime、Task 调度、异步 IO 与通道
- `fundamentals/`：所有权、借用、生命周期、Trait 与泛型
- `networking/`：TCP/gRPC（Tonic）、编解码（`Framed`/`Codec`）与高性能服务端实践

## 推荐教程与外部资源

- **[Rust 入门秘籍（骏马金龙）— 第 13 章：Rust 异步编程和 Tokio 框架](https://rust-book.junmajinlong.com/ch100/00.html)**：从 Runtime、Task、Timer、通道与同步原语到异步 IO 与 Stream/Sink 的系统中文教程（[查看完整跟读清单 →](/resources#rust-async)）
- **[Tokio 官方 Tutorial](https://tokio.rs/tokio/tutorial)**：官方权威入门与 `Async in depth` 原理详解

## 已记录的 Rust 笔记

<NotesDashboard filterCategory="rust" />

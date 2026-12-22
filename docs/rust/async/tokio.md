---
title: Rust 异步编程与 Tokio 框架
date: 2026-12-21
status: reading
tags: [rust, async, tokio, concurrency]
source: https://rust-book.junmajinlong.com/ch100/00.html
qa: /rust/async/tokio-qa
summary: 梳理 Rust 异步编程与 Tokio Runtime 的核心架构：Future 惰性求值与 Waker 唤醒、Tokio Task 协作式调度、Work-Stealing 多线程模型、spawn_blocking 隔离与常用异步原语。
---

# Rust 异步编程与 Tokio 框架

## 一句话总结

> **Tokio** 是 Rust 生态最主流的异步运行时（Async Runtime），它通过 **轻量级协作式 Task + IO/Timer 事件驱动 + 多线程 Work-Stealing 调度器**，让有限的 OS 线程在任务等待网络/磁盘 IO 时自动让出执行权，支撑高并发后端、数据库与分布式系统服务。

---

## 一、为什么需要 Tokio？（同步 vs 异步） {#why-tokio}

传统「一请求一 OS 线程」模型在面对上万并发连接时，会受限于线程栈内存、内核调度与上下文切换成本——而 IO 密集型任务（收请求 → 查数据库 → 等回包 → 返回）绝大多数时间都在**空等 IO**。

<QaTip to="/rust/async/tokio-qa#q1-why-tokio" title="同步与异步的本质区别是什么？" tip="异步并不是让单次数据库或网络 IO 变快，而是让线程在当前任务等待 IO 时切去执行其他任务。例如 3 个各耗时 1s 的 IO 任务，同步串行需 3s，异步并发等待总耗时仅约 1s。">异步并发的核心价值</QaTip> 在于**让线程在等待期服务其他任务**：
- **同步阻塞**：3 个各需等待 1s 的 IO 任务依次阻塞执行 → 总耗时 **3s**；
- **异步并发**：发起请求后立刻让出线程，3 个任务并发等待 → 总耗时 **约 1s**。

### 快速引入依赖

在 `Cargo.toml` 中引入 Tokio（入门阶段可开启 `full`，熟悉后按需裁剪 features 以缩短编译时间、减小二进制体积）：

```toml
[dependencies]
tokio = { version = "1", features = ["full"] }
```

---

## 二、Tokio Runtime 核心架构 {#runtime-arch}

Tokio 不只是一个线程池，而是由四大组件协同构成的 <QaTip to="/rust/async/tokio-qa#q2-runtime-arch" title="Tokio Runtime 包含哪几大核心组件？" tip="包含 Scheduler/Executor（调度与 poll 推进 Future）、I/O Driver（epoll/kqueue/IOCP 事件监听）、Timer（sleep/timeout/interval）以及 Blocking Thread Pool（隔离阻塞任务）。">完整异步运行时</QaTip>：

```text
Tokio Runtime
├── Scheduler / Executor   ← 调度 Task，不断 poll() 推进 Future
├── I/O Driver             ← 监听底层网络 IO 事件（epoll / kqueue / IOCP）
├── Timer                  ← 驱动 sleep / timeout / interval 等定时事件
└── Blocking Thread Pool   ← 承载同步阻塞操作，避免卡死异步 Worker 线程
```

### 两种运行模式

| 运行模式 | 线程模型 | 核心机制 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **Multi-thread Runtime**（默认） | 多 Worker Thread（通常按 CPU 并行度创建） | **Work Stealing（工作窃取）**，空闲线程窃取其他队列任务 | 高并发网络服务、多核 IO 负载 |
| **Current-thread Runtime** | 单线程（`Builder::new_current_thread()`） | 单线程内协作式多路并发 | 轻量工具、单线程约束或测试场景 |

---

## 三、核心模型：Future、Task 与协作式调度

### 1. `async` / `.await` / `Future` 与 `tokio::spawn` {#future-and-task}

理解 Rust 异步必须抓住三个关键点（<QaTip to="/rust/async/tokio-qa#q3-future-task" title="Future、.await 与 tokio::spawn 怎么区分？" tip="调用 async fn 只返回惰性 Future，必须经由 Executor 调用 poll() 才推进；返回 Poll::Pending 时注册 Waker 让出执行权。tokio::spawn 会创建独立并发调度的 Task，而单纯写 .await 不会创建新 Task，连续两个 .await 会串行执行。">核心机制与易错点展开</QaTip>）：

- **Future 是惰性的（Lazy）**：调用 `async fn` 只返回一个状态机对象，**不会立即执行**；只有由 Executor 调用 `poll()` 驱动时才真正运行。遇到未就绪 IO 返回 `Poll::Pending`，并通过 `Waker` 通知执行器何时重新调度。
- **`tokio::spawn` vs `std::thread::spawn`**：

| 对比维度 | `std::thread::spawn` | `tokio::spawn` |
| :--- | :--- | :--- |
| 创建对象 | OS Thread | Tokio Task（轻量级绿色线程） |
| 调度者 | 操作系统内核（抢占式） | Tokio Runtime（协作式） |
| 资源开销 | 相对较大 | 相对较小 |
| 适合场景 | CPU 并行计算、阻塞任务 | 大规模异步 IO 并发 |

- **`spawn` 与 `.await` 的区别**：
  - `tokio::spawn(fut)`：提交给 Runtime 创建可并发调度的**独立新 Task**；
  - `fut.await`：只是让**当前 Task** 等待该 Future 完成，**不会**自动开新 Task。连续写 `task_a().await; task_b().await;` 是**串行执行**，要并发需用 `tokio::join!(task_a(), task_b())` 或分别 `tokio::spawn`。

### 2. 协作式调度与阻塞隔离 {#cooperative-scheduling}

Tokio 采用 <QaTip to="/rust/async/tokio-qa#q4-cooperative-scheduling" title="为什么不能在异步任务里写长耗时阻塞代码？" tip="Tokio 是协作式调度，Task 通常只在 .await 处让出线程。若在 Worker 线程里直接执行重 CPU 计算或同步阻塞 IO，会长时间霸占线程饿死其他任务；应使用 tokio::task::spawn_blocking 或 Rayon 线程池隔离。">协作式调度（Cooperative Scheduling）</QaTip>——Task 通常只在 `.await` 处让出执行权：

```text
Task A/B/C 入队 → 执行到 .await(Pending) 让出 Worker → IO/Timer 就绪通过 Waker 唤醒 → 恢复执行
```

- **避坑要点**：不要在异步 Worker 中直接跑同步阻塞 IO（如 `std::thread::sleep`、同步文件读写）或重 CPU 计算：
  - 同步阻塞操作 → 交由 `tokio::task::spawn_blocking(|| { ... })` 运行在独立阻塞线程池；
  - 大规模 CPU 密集计算 → 使用专门的 CPU 线程池（如 **Rayon**）。

---

## 四、常用模块速查与 Channel 通信 {#modules-and-channels}

| 模块 / 宏 | 核心职责 | 常见 API |
| :--- | :--- | :--- |
| `tokio::spawn` | 派发独立异步任务 | `spawn` |
| `tokio::time` | 定时与超时控制 | `sleep`、`timeout`、`interval` |
| `tokio::net` | 异步网络编程 | `TcpListener`、`TcpStream` |
| `tokio::sync` | 异步同步与消息通道 | `Mutex`、`RwLock`、`mpsc` / `oneshot` / `broadcast` / `watch` |
| `tokio::task` | 任务管理与阻塞隔离 | `spawn_blocking`、`yield_now` |
| `tokio::select!` | 竞争等待多个 Future | `select!` |

### 四种异步 Channel 选型

- **`mpsc`**：多发送者、单接收者（常见于请求队列、Actor 消息循环）；
- **`oneshot`**：一次性单值回传（常与 `mpsc` 搭配实现请求-响应）；
- **`broadcast`**：多对多广播；
- **`watch`**：仅保留最新状态值（如配置更新、优雅停机信号）。

<QaTip to="/rust/async/tokio-qa#q5-modules-channels" title="mpsc 在数据库请求队列中怎么用？" tip="通过 mpsc::channel 创建 (tx, rx)，后台 tokio::spawn 异步循环 rx.recv().await 消费 SQL 请求，调用方用 tx.send(...).await 异步提交，解耦连接处理与执行引擎。">典型用法示例（数据库请求队列）</QaTip>：

```rust
use tokio::sync::mpsc;

#[tokio::main]
async fn main() {
    let (tx, mut rx) = mpsc::channel::<String>(100);

    tokio::spawn(async move {
        while let Some(sql) = rx.recv().await {
            println!("Processing: {}", sql);
        }
    });

    tx.send("SELECT * FROM users".to_string()).await.unwrap();
}
```

---

## 五、跟读路线与章节进度

结合数据库 / 分布式系统方向，推荐按以下顺序逐步吃透（对照《Rust 入门秘籍》第 13 章）：

1. **Async 底层原理**：`async`/`await` → `Future` / `Poll` → `Waker` → `Pin`
2. **Runtime & Task**：[13.1 Runtime / 13.2 Task / 13.3 Timer](https://rust-book.junmajinlong.com/ch100/00.html)
3. **通信与同步**：13.4~13.6 Channel（`mpsc`/`oneshot`/`broadcast`/`watch`）与异步锁、`join!`/`select!`
4. **网络与异步 IO**：13.7~13.9 TCP 网络编程、`AsyncRead`/`AsyncWrite`、`Stream`/`Sink` 与 `Framed`/`Codec`
5. **动手实战**：写一个简易异步 KV Server（TCP 收包 → 协议解析 → Task 并发处理 → Channel 分发请求 → 返回结果）

---

## 六、个人思考与待深入疑问

- [ ] `Future` 状态机、`Poll`、`Waker` 与 `Pin` 在底层如何协作避免自引用结构体悬垂指针？
- [ ] `tokio::sync::Mutex` 与 `std::sync::Mutex` 在异步代码里分别该什么时候用（跨越 `.await` 持锁问题）？
- [ ] `tokio::select!` 的 **Cancellation Safety（取消安全）** 有哪些经典踩坑点？
- [ ] 结合 `tokio-util` 的 `Framed` / `Codec` 实现自定义协议编解码。

---

## 七、复习自检题

::: details Q1：为什么调用一个 `async fn` 但不 `.await`，函数体里的代码不会打印？
因为 Rust 中的 `Future` 是**惰性的（Lazy）**，调用 `async fn` 只是构造了一个待执行的状态机对象，并不会立即运行。只有当它被 `.await` 或通过 `tokio::spawn` 交给 Executor 不断调用 `poll()` 推进时，才会真正执行。
:::

::: details Q2：`task_a().await; task_b().await;` 在多线程 Tokio Runtime 下会并发执行吗？
**不会**。`.await` 只会让当前 Task 等待 `task_a()` 彻底完成后才创建并推进 `task_b()`，并不会自动拆分 Task。若想并发等待，需使用 `tokio::join!(task_a(), task_b())` 或分别用 `tokio::spawn` 派发为独立 Task。
:::

::: details Q3：为什么在 Tokio 异步任务里不能直接执行长时间的同步阻塞或 CPU 密集计算？怎么解决？
因为 Tokio 采用**协作式调度**，Task 通常只在 `.await` 处让出 Worker 线程；如果某个 Task 长时间阻塞或死算，会饿死同线程上的其他异步任务。阻塞操作应通过 `tokio::task::spawn_blocking` 隔离到专门的阻塞线程池，重 CPU 并行计算则建议交给 Rayon 等专用线程池。
:::

::: details Q4：`mpsc`、`oneshot`、`broadcast`、`watch` 四种 Channel 分别适合什么场景？
- `mpsc`：多生产者单消费者，适合请求队列 / Actor 模型；
- `oneshot`：一次性返回单个结果，常嵌在 `mpsc` 消息里做应答通道；
- `broadcast`：多对多事件广播；
- `watch`：只关心最新状态值的通知（如配置刷新、优雅关闭信号）。
:::

---

## 参考链接

- 中文系统教程：[Rust 异步编程和 Tokio 框架 - Rust 入门秘籍](https://rust-book.junmajinlong.com/ch100/00.html)
- 官方教程：[Tokio Official Tutorial](https://tokio.rs/tokio/tutorial) · [Async in depth](https://tokio.rs/tokio/tutorial/async) · [tokio::runtime Docs](https://docs.rs/tokio/latest/tokio/runtime/index.html)
- 配套疑难问答：[Rust Tokio 疑难问答与细节展开](./tokio-qa)（[原始 ChatGPT 对话](https://chatgpt.com/share/6b2a227f-2414-83eb-ad40-33de68a64b7f)）

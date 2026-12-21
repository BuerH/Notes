---
title: Paper Reading - The Cascades Framework for Query Optimization
date: 2026-12-21
status: reading
tags: [database, query-optimization, paper, cascades]
source: https://frankma.me/posts/papers/the-cascades-framework-for-query-optimization/
paper: https://www.cse.iitb.ac.in/infolab/Data/Courses/CS632/Papers/Cascades-graefe.pdf
qa: /database/query-optimization/cascades-qa
summary: 梳理 Goetz Graefe 1995 年经典论文 Cascades 查询优化框架的核心思想：Memo、Group/Multi-expression、Rule、Enforcer 与基于 Task 栈的 Top-Down 搜索。
---

# Paper Reading: The Cascades Framework for Query Optimization

## 一句话总结

> **Cascades** 是 Goetz Graefe 在 1995 年提出的**可扩展、自顶向下（Top-Down）**的代价优化器框架，它作为 **Volcano** 的演进版本，通过 **Memo 紧凑表示搜索空间 + 基于 Task 栈的按需探索 + 统一的 Rule / Enforcer 机制**，解决了 Volcano 将逻辑优化与物理优化强行割裂导致的巨大无效开销问题。

---

## 一、演进背景：为什么需要 Cascades？

在理解 Cascades 之前，最清晰的方式是把它放在查询优化器的演进脉络里看：

| 优化器框架 | 搜索方向 | 阶段划分 | 核心痛点 / 演进点 |
| :--- | :--- | :--- | :--- |
| **System R** | Bottom-Up（自底向上，动态规划） | 逻辑重写 + Join 顺序物理搜索 | 擅长 Join 重排，但扩展新算子/新规则较困难 |
| **Volcano** | Top-Down（自顶向下，记忆化搜索） | **严格割裂**两阶段：先穷举所有逻辑等价表达式，再做物理实现与代价估算 | 第一阶段必须提前展开整个逻辑搜索空间，产生大量最终根本不会用到的逻辑计划，开销极大 |
| **Cascades** | Top-Down（基于 **Task 栈**驱动） | **打破两阶段壁垒**：逻辑探索（Exploration）与物理实现（Implementation）交织进行、**按需展开** | 结合 Branch-and-Bound 剪枝，能更早拿到一个可行物理计划的上界（Upper Bound），从而避免大量无效的逻辑变换 |

---

## 二、核心数据结构

Cascades 的精髓之一在于用非常紧凑的结构表达指数级的等价执行计划空间。

### 1. Operator & Expression {#operator-expression}
- **Operator（算子）**：关系代数或物理执行中的单个操作节点，分为：
  - **Logical Operator**：描述“做什么”（如 `LogicalJoin`、`LogicalGet`、`LogicalProject`）。
  - **Physical Operator**：描述“怎么做”（如 `HashJoin`、`MergeJoin`、`IndexScan`）。
- <QaTip to="/database/query-optimization/cascades-qa#q1-expression" title="什么是 Plan 的基础构建模块？" tip="传统 Expression 描述「如何计算一个值」（如 price * quantity + 10）；Cascades 中的 Expression 则是高层次的逻辑算子及其输入（如 Join(Scan(A), Scan(B))），用来表达查询计划结构以便做等价变换与代价搜索。">Expression（表达式）</QaTip>：由一个 Operator 及其子 Expression 构成的树。

### 2. Group 与 Multi-Expression（核心抽象） {#group-multi-expression}
如果直接保存每一棵等价计划树，内存与搜索空间会迅速爆炸。Cascades 引入了两层去重结构：

- **Group（等价类）**：一组**逻辑等价**的表达式集合——它们虽然写法或物理实现不同，但对外输出完全相同的数据集（逻辑属性如 Schema、估算基数等共享）。
- <QaTip to="/database/query-optimization/cascades-qa#q2-multi-expression" title="Multi-Expression 如何减少复杂度？" tip="用子 Group 作为占位符（如 Join(Group1, Group2)）隐式表示多个具体组合，避免显式枚举；其代价直接复用下层 Group 的最优成本，从而减少 Transformation 次数、存储开销与重复代价估算。">Multi-Expression（组表达式 / Group Expression）</QaTip>：算子的输入不再指向某棵具体的子树，而是指向**子 Group 的 ID**。这样一来，子 Group 里的任何新等价变体都能自动被父 Group 复用，避免重复变换与重复代价估算。

### 3. Memo（全局搜索空间容器） {#memo-table}
<QaTip to="/database/query-optimization/cascades-qa#q4-memo-table" title="Memo Table 如何去重与共享？" tip="Memo Table 是搜索过程的中央记忆库，统一保存 Group、GroupExpression 及代价信息：对完全相同的表达式直接去重，对逻辑等价的表达式归入同一 Group，并让不同执行计划共享同一子 Group（类似动态规划子问题复用）。">Memo（Memo Table）</QaTip> 就是保存所有 `Group` 以及每个 `Group` 下所有 `Multi-Expression` 的全局数据结构（本质上是一个压缩的 AND/OR DAG）：

```text
Memo
├── Group 0  [Logical: Join(A, B, C)]
│   ├── LogicalJoin(Group 1, Group 3)
│   ├── LogicalJoin(Group 2, Group 4)
│   └── HashJoin(Group 1, Group 3)        <-- 物理表达式与逻辑表达式共存于同一个 Group
├── Group 1  [Logical: Join(A, B)]
│   ├── LogicalJoin(Group 2, Group 5)
│   ├── LogicalJoin(Group 5, Group 2)     <-- 交换律产生的等价表达式
│   └── MergeJoin(Group 2, Group 5)
├── Group 2  [Logical: Scan(A)]
│   ├── LogicalGet(A)
│   └── SeqScan(A) / IndexScan(A)
└── ...
```

---

## 三、核心机制：Rule、Properties 与 Enforcer

### 1. Rule（规则对象） {#rule-mechanism}
Cascades 把所有优化知识抽象成模块化的 <QaTip to="/database/query-optimization/cascades-qa#q3-rule" title="Rule 的 Pattern 与 Substitute 怎么工作？" tip="Rule 通过 Pattern 匹配树形结构（L1/L2/L3 为任意逻辑子表达式占位符），匹配后替换为 Substitute；Transformation Rule 负责扩展等价逻辑空间，Implementation Rule 负责映射为 HashJoin/MergeJoin 等物理实现。">Rule（规则）</QaTip>，使优化器极易扩展：
- **Transformation Rule（变换规则）**：Logical → Logical（如 Join 交换律 $A \bowtie B \to B \bowtie A$、结合律、谓词下推）。
- **Implementation Rule（实现规则）**：Logical → Physical（如 `LogicalJoin` → `HashJoin` / `MergeJoin`）。
- **Pattern & Substitute**：每条 Rule 通过 `Pattern` 匹配当前表达式结构，匹配成功后生成新的 `Substitute` 表达式并插回 Memo（若已存在则自动去重）。
- **Promise（优先级启发值）**：用来评估某条规则的“潜力”，决定先尝试哪些规则（例如通常先给能产生好物理计划的规则更高 Promise，尽早压低代价上界以利剪枝）。

### 2. Properties & Enforcer（物理属性与强制算子）
一个物理计划的合法性不仅取决于逻辑等价，还取决于**物理属性（Physical Properties）**，例如：
- 排序属性（Ordering，如 `ORDER BY a` 或 `MergeJoin` 要求输入按 Join Key 排序）
- 分布属性（Distribution，如分布式数据库中的 Hash Partition / Broadcast）

当父节点要求某个 `Required Property`，而当前子节点本身输出的 `Delivered Property` 不满足时，Cascades 不会强行把每个逻辑算子都和排序绑定，而是通过 **Enforcer（强制算子，如 `Sort`、`Exchange/Shuffle`）** 动态插入来补齐属性。

---

## 四、基于 Task 栈的 Top-Down 搜索

与 Volcano 使用函数递归不同，Cascades 将搜索过程拆解为显式的 **Task 对象**，压入一个 **LIFO 栈**（或任务调度器）中执行：

- **好处**：避免深递归栈溢出；可以精细控制搜索顺序（按 Promise 排序压栈）；甚至支持搜索预算/超时控制。

常见核心 Task 类型如下：

```text
OptimizeGroup (为一个 Group 在给定 Required Properties 下找最优物理计划)
  ├── OptimizeExpr (对单个表达式应用相关规则)
  │     ├── ApplyRule (执行某条匹配的 Transformation / Implementation Rule)
  │     │     ├── 若为变换规则产生新逻辑表达式 -> 继续 Explore / OptimizeExpr
  │     │     └── 若为实现规则产生新物理表达式 -> OptimizeInputs
  │     └── ExploreGroup / ExploreExpr (仅在需要匹配某条复杂 Rule 的 Pattern 时，按需展开子 Group)
  └── OptimizeInputs (计算当前物理算子自身代价，并递归优化其输入 Group，配合 Upper Bound 剪枝)
```

### Branch-and-Bound（分支定界）剪枝
每个优化请求都会携带一个当前已知的最优代价上界 `Cost Upper Bound`：
- 当计算某个物理表达式的**自身代价 + 已优化部分输入的代价**已经超过 `Upper Bound` 时，**直接放弃该分支**，不再继续优化剩余输入。
- 一旦找到更优的完整物理计划，就更新当前 `(Group, Required Properties)` 对应的 **Winner（最优胜者）**，供后续请求直接复用（Memoization）。

### Search Termination（搜索终止策略） {#search-termination}
多表 Join 时搜索空间极其庞大，不能为了追求理论最优而耗尽优化时间，因此需要通过 <QaTip to="/database/query-optimization/cascades-qa#q5-search-termination" title="优化器何时停止搜索？" tip="常见三种终止条件：Wall-clock time（超时即停，兜底延迟）、Cost Threshold（找到足够便宜的计划就提前返回）、Transformation Exhaustion（所有规则任务穷尽后自然结束）。前两者以一定最优性换取优化速度。">Search Termination</QaTip> 在计划质量与优化耗时之间权衡：
- **Wall-clock time**：达到预设时间上限即停止，返回当前最优计划。
- **Cost Threshold**：只要找到代价低于阈值的可行计划就提前终止。
- **Transformation Exhaustion**：当前规则集合与搜索约束下的所有候选变换均已探索完毕。

---

## 五、工业界与课程参考

Cascades 并非纸上谈兵，它是现代工业界优化器最重要的架构基石之一：
- **Microsoft SQL Server**（Goetz Graefe 参与设计）
- **Tandem NonStop SQL**
- **Greenplum ORCA**（开源 Cascades 优化器经典实现）
- **CockroachDB / TiDB / Apache Calcite**（均深度吸收了 Cascades / Volcano 的核心思想）
- 常出现在 **CMU 15-721 (Advanced Database Systems)** 等研究生数据库课程中。

---

## 六、个人思考与待深入疑问

- [ ] 结合一个具体的三表 Join 查询，手动推演一遍 Task 栈的入栈/出栈顺序。
- [ ] Transformation Rule 的循环应用怎么避免？（例如交换律 $A \bowtie B \leftrightarrow B \bowtie A$ 反复触发 —— Cascades 如何用 Rule Mask / Bitmap 防止重复触发同一规则？）
- [ ] Cascades 在面对几十张表的大规模 Join 时搜索空间依然很大，实际系统（如 SQL Server / ORCA）怎么做启发式裁剪或分阶段优化？

---

## 七、复习自检题

::: details Q1：Cascades 相比 Volcano 最核心的架构改进是什么？
Volcano 将「逻辑空间穷举」和「物理计划优化」割裂成两个独立阶段，必须先生成全部逻辑等价计划，开销很大；Cascades 打破了两阶段隔离，采用基于 Task 栈的 **按需探索（On-Demand Exploration）**，让逻辑变换与物理实现交织推进，从而尽早获得可行物理计划并利用 Branch-and-Bound 剪枝。
:::

::: details Q2：Group 和 Multi-Expression 分别解决什么问题？
`Group` 把逻辑等价的表达式归为一类并共享逻辑属性；`Multi-Expression` 让算子的子节点指向子 `Group`（而不是具体子树），从而将指数级的等价计划树压缩存储到 `Memo` 中，避免重复变换和重复估算代价。
:::

::: details Q3：Enforcer 在 Cascades 里扮演什么角色？
当父算子需要特定物理属性（如排序或数据分布），而子 Group 的计划原生不满足该属性时，Enforcer（如 `Sort`、`Shuffle`）负责动态插入以“强制满足”所需物理属性，使逻辑规则与物理属性约束解耦。
:::

::: details Q4：为什么 Cascades 要用显式的 Task 栈替代递归函数？
1）避免深层搜索导致调用栈溢出；2）可以结合 Rule 的 Promise 值动态调整任务执行顺序，优先探索更有希望的计划；3）更容易实现时间/步数预算控制和搜索策略扩展。
:::

---

## 参考链接

- 精读博客：[Paper Reading: The Cascades Framework for Query Optimization - frankma.me](https://frankma.me/posts/papers/the-cascades-framework-for-query-optimization/)
- 原始论文：Goetz Graefe, *The Cascades Framework for Query Optimization*, IEEE Data Engineering Bulletin, 1995.
- 配套疑难问答：[Cascades 疑难问答与细节展开](./cascades-qa)（[原始 ChatGPT 对话](https://chatgpt.com/share/6b28aac1-7190-83eb-b4fe-004d08da05c0)）

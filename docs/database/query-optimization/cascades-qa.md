---
title: Cascades 疑难问答与细节展开
date: 2026-12-21
excludeFromDashboard: true
hideInSidebar: true
prev: false
next: false
source: https://chatgpt.com/share/6b28aac1-7190-83eb-b4fe-004d08da05c0
---

# Cascades 疑难问答与细节展开

> **← 返回主笔记**：[Paper Reading: The Cascades Framework for Query Optimization](./cascades)
>
> 本页为精读 Cascades 过程中的**附属问答归档**（不展示在左侧目录与学习看板中），用于保留完整的概念追问、SQL 示例与对照表，方便从主笔记悬浮提示或链接直接跳转查看。

## 目录速览

**Part 1：Cascades 核心概念追问**（[原始对话 1](https://chatgpt.com/share/6b28aac1-7190-83eb-b4fe-004d08da05c0)）
- [Q1：什么是 Plan 的基础构建模块？（传统 Expression vs Cascades Expression）](#q1-expression)
- [Q2：Multi-Expression 如何避免显式枚举并复用子 Group Cost？](#q2-multi-expression)
- [Q3：Rule 的 Pattern / Substitute 与两类规则如何配合？](#q3-rule)
- [Q4：Memo Table 如何组织、去重并共享子问题？](#q4-memo-table)
- [Q5：Search Termination（何时停止搜索）的三种策略](#q5-search-termination)

**Part 2：Columbia 实现机制详解**（[原始对话 2](https://chatgpt.com/share/6b28d00a-b1bc-83eb-9133-bf06e8151f58)）
- [Q6：Columbia 的 SSP、Group 双链表分离与 Lower Bound 剪枝](#q6-columbia-group-ssp)
- [Q7：Columbia 的 Winner 数组、EXPR/M_EXPR、Rule 加速、Binding 与 Enforcer](#q7-columbia-winner-rules)
- [Q8：Columbia 五种 Task 栈调度全流程与 Top-Down / Bottom-Up 辨析](#q8-columbia-tasks)

---

## Q1：什么是 Plan 的基础构建模块？（传统 Expression vs Cascades Expression） {#q1-expression}

::: info 我的原始提问
> expression：我们以往理解的表达式是 plan 的基础构建块，比如 column ref、literal value、math function 等。但 cascades 中表达式代表一个 high level operator，它带着 input expression。比如 join with expr1 + expr2。
>
> 给我解释一下什么是 plan 的基础构建模块
:::

这里的「Plan 的基础构建模块（building blocks）」可以理解为：**组成一个查询执行计划的最小逻辑单元**。

你可以把它理解成搭积木：每个积木代表一个操作，多个积木组合起来，就形成完整的 Query Plan。不过，这里需要区分**传统数据库优化器中的 Expression** 和 **Cascades 优化器中的 Expression**。

### 1. 传统理解：Expression 是一个计算表达式

比如 SQL：

```sql
SELECT price * quantity + 10
FROM orders;
```

其中：
- `price`：Column Reference（列引用）
- `quantity`：Column Reference（列引用）
- `10`：Literal Value（常量）
- `price * quantity`：乘法表达式
- `price * quantity + 10`：加法表达式

这些都是 Expression。它们通常构成一棵表达式树：

```text
Add (+)
├── Multiply (*)
│   ├── price
│   └── quantity
└── 10
```

这里 Expression 描述的是**如何计算一个值**。

### 2. Cascades：Expression 是一个逻辑算子表达式

Cascades 优化器中的 Expression 概念更宽泛。它不只是加减乘除这样的计算，而是代表**一个完整的逻辑操作（Operator）以及它的输入**。

例如：

```sql
SELECT *
FROM A
JOIN B ON A.id = B.id;
```

可以构建成：

```text
Join
├── Scan(A)
└── Scan(B)
```

这里：
- `Join` 是一个 Operator。
- `Scan(A)` 是 Join 的第一个输入。
- `Scan(B)` 是 Join 的第二个输入。

在 Cascades 中，可以把它看成一个 GroupExpression：

```text
Join(Scan(A), Scan(B))
```

这就是一个 Expression。再看一个三表 Join 的例子：

```sql
SELECT *
FROM A
JOIN B ON A.id = B.id
JOIN C ON B.id = C.id;
```

逻辑计划：

```text
          Join
         /    \
       Join   Scan(C)
      /    \
  Scan(A) Scan(B)
```

它可以表示为：

```text
Join(
    Join(Scan(A), Scan(B)),
    Scan(C)
)
```

注意：这里的 Expression 不再是单纯的数学表达式，而是**整个查询计划中的一个逻辑操作节点及其输入**。

### 3. 为什么 Cascades 要这样设计？

假设有三个表 A、B、C：

```sql
SELECT *
FROM A, B, C;
```

实际上有不同的 Join 顺序：

```text
方案一：Join(Join(A, B), C)
方案二：Join(Join(A, C), B)
方案三：Join(Join(B, C), A)
```

这几个计划在逻辑上等价，但执行成本可能完全不同。Cascades 的核心工作就是：
- 使用规则（Transformation Rules）生成等价的逻辑表达式；
- 将等价表达式组织到同一个 Group 中；
- 使用 Cost Model 计算不同执行方案的成本；
- 选择成本最低的执行计划。

因此，它需要一个能够描述整个逻辑算子及其输入的 Expression。

### 4. 最重要的区别

| 对比 | 传统 Expression | Cascades Expression |
| :--- | :--- | :--- |
| 表示什么 | 值的计算 | 逻辑算子及其输入 |
| 例子 | `a + b` | `Join(A, B)` |
| 典型节点 | Column、Literal、Function | Scan、Join、Filter |
| 主要作用 | 描述数据计算逻辑 | 描述查询计划结构 |

补充两个容易混淆的概念：
- `GroupExpression`：一个具体的算子表达式，例如 `Join(A, B)`。
- `Group`：一组逻辑等价的 GroupExpression，它们代表相同的逻辑结果，但可能有不同的执行方式。

> **一句话记忆**：传统 Expression 主要描述**一个值是如何计算出来的**；Cascades Expression 描述**一个查询操作是如何由其他查询操作组合出来的**。这也是为什么 Cascades 中的 Expression 可以直接包含 input expressions。

[↑ 返回主笔记：Operator & Expression](./cascades#operator-expression)

---

## Q2：Multi-Expression 如何避免显式枚举并复用子 Group Cost？ {#q2-multi-expression}

::: info 我的原始提问
> multi-expression：它是上面 group 的优化情况，即取代明确地列出所有可能的 expression，通过 implicitly 将多余的 expressions 组成一个组概念的 placeholder，作为 multi-expression，它的 cost 从更下层的 group 来获得。目的：通过 placeholder 减少复杂度，即减少 transformation 次数，减少 storage overhead，减少重复的成本估算。
>
> 再给我解释一下这个
:::

**Multi-Expression（多重表达式）**解决的是 Cascades 优化器的一个核心问题：如果一个查询有大量等价的执行计划，我们是否一定要把它们全部真正创建出来并存储起来？

答案是不需要。Multi-Expression 就是为了**避免显式枚举所有可能的表达式**。

### 1. 先回顾 Group 是什么

假设有三个表 A、B、C，通过 Join Commutativity（交换律）、Join Associativity（结合律）可以生成不同但逻辑等价的计划：

```text
Group G1（相同的逻辑结果）：
  ├── Join(Join(A, B), C)
  ├── Join(Join(A, C), B)
  └── Join(Join(B, C), A)
```

问题在于：如果有几十张表，可能产生非常多的 Join 顺序。如果全部显式生成、存储，开销会极大。

### 2. Multi-Expression 是什么？

Multi-Expression 不再显式存储所有具体的表达式，而是使用一个抽象的占位结构，表示一批可能的表达式。例如：

```text
Join(Group1, Group2)
```

注意，这里的 `Group1` 和 `Group2` 不是具体的 Scan 或 Join，而是两个 **Group**，它代表：`Join(Group1 中任意一个等价表达式, Group2 中任意一个等价表达式)`。

举例来说，假设：

```text
Group1: Scan(A), Scan(B)
Group2: Scan(C), Scan(D)
```

- **显式枚举**需要存 4 种组合：`Join(A, C)`、`Join(A, D)`、`Join(B, C)`、`Join(B, D)`。
- **Multi-Expression** 只保存 `Join(Group1, Group2)`，隐式表示上面全部 4 种组合。

### 3. 它的 Cost 是怎么计算的？

原文提到：`its cost comes from the lower-level groups.`

假设 `Join(Group1, Group2)` 中：
- `Group1` 的最优执行成本是 `10`
- `Group2` 的最优执行成本是 `20`
- `Join` 本身的执行成本是 `5`

那么：

$$Cost(Join) = 10 + 20 + 5 = 35$$

也就是说，不需要先把 `Group1` 和 `Group2` 中的所有具体表达式组合出来再逐个算成本，而是直接复用子 Group 已经计算好的最优成本（实际 Cascades 还会结合物理属性 Physical Properties 和不同物理实现）。

### 4. 为什么能提高效率？（以及与动态规划的关系）

| 优化点 | 具体含义 |
| :--- | :--- |
| 减少 Transformation 次数 | 不必为了枚举所有子表达式组合而反复应用转换规则 |
| 减少 Storage Overhead | 不需要为每一种具体组合都分配和保存一个独立表达式 |
| 减少重复 Cost Estimation | 利用 Group 已有的最优成本信息，避免重复计算相同子问题 |

这与动态规划的思想非常相似：比如计算 $Join(A, B, C, D)$ 时，如果多个执行计划都包含 `Join(A, B)`，那么该子问题的最优成本可以被直接复用。

### 5. 三个核心概念辨析

- **Group（等价结果的集合）**：一组能够产生相同逻辑结果的表达式。
- **GroupExpression（具体表达式）**：一个具体的算子及其输入，例如 `Join(Group1, Group2)`。
- **Multi-Expression（隐式表达多个组合）**：用 Group 作为输入的占位形式表示多个可能的表达式组合，避免显式枚举（注意不要把它简单理解成「一个 Group 里有多个 Expression」，那是 Group 本身的概念）。

> **一句话记忆**：**Group** 解决的是逻辑等价表达式如何组织的问题，**Multi-Expression** 解决的是如何避免显式枚举这些表达式组合的问题。

[↑ 返回主笔记：Group 与 Multi-Expression](./cascades#group-multi-expression)

---

## Q3：Rule 的 Pattern / Substitute 与两类规则如何配合？ {#q3-rule}

::: info 我的原始提问
> - rule：logically equivalent expression 的 transformation。Transformation Rule：Logical to Logical。Implementation Rule：Logical to Physical。
> - 每个 rule 都包含了如下 attributes：
>   - pattern：定义能够 match 这个 rule 的 logical expression structure
>   - substitute：定义应用 rule 之后的 structure
> - 比如，定义的 pattern：`( L(1) join L(2) ) join L(3)`，它的 substitute：`L(1) join ( L(2) join L(3) )`
>
> 再给我解释一下这个
:::

前面学的 Group、GroupExpression、Multi-Expression 解决的是**如何组织和表示**不同查询计划；而 **Rule（规则）** 解决的是：**优化器如何从一个查询计划，自动推导出其他等价的查询计划？**

### 1. Pattern 与 Substitute（以 Join 结合律为例）

根据 Join 结合律：

$$(A \bowtie B) \bowtie C \equiv A \bowtie (B \bowtie C)$$

Rule 用两个属性描述这次变换：

```text
Pattern:                       Substitute:
       Join                           Join
      /    \                         /    \
   Join     L3         ==>         L1     Join
  /    \                                 /    \
 L1    L2                               L2    L3

Join(Join(L1, L2), L3)  ==>  Join(L1, Join(L2, L3))
```

### 2. 为什么 L1、L2、L3 是占位符？

假设当前表达式为：

```text
Join(
    Join(Filter(A), Scan(B)),
    Scan(C)
)
```

它同样匹配 `Join(Join(L1, L2), L3)`，只需令 `L1 = Filter(A)`、`L2 = Scan(B)`、`L3 = Scan(C)`，应用规则后立刻得到：

```text
Join(
    Filter(A),
    Join(Scan(B), Scan(C))
)
```

Rule 不关心 `L1`、`L2`、`L3` 内部具体是什么，只关心整体树形结构是否匹配——这就是 **Pattern Matching（模式匹配）** 的思想。

### 3. 两类 Rule 及其配合方式

- **Transformation Rule（`Logical → Logical`）**：把一个逻辑计划转成另一个逻辑等价计划（如 `(A JOIN B) JOIN C` → `A JOIN (B JOIN C)`），用于扩大搜索空间。
- **Implementation Rule（`Logical → Physical`）**：把逻辑算子转为具体物理实现（如 `LogicalJoin(A, B)` → `HashJoin` / `NestedLoopJoin` / `MergeJoin`），用于决定具体执行方式。

概念流程（实际 Cascades 中各步骤通过 Group 与 Task 栈交织进行，并非严格分阶段）：

```text
初始 Logical Plan: Join(Join(A, B), C)
  → Transformation Rule → 生成等价 Logical Plans
  → Implementation Rule → 生成 Physical Plans (HashJoin / MergeJoin / NestedLoopJoin)
  → Cost Estimation     → 计算不同物理方案的成本
  → Choose Best Physical Plan
```

::: details 随堂小测：Join(Join(A, B), C) → Join(A, Join(B, C)) 属于哪种 Rule？
**答案：Transformation Rule**。因为它只改变了 Logical Plan 的结构，还没有转成具体的物理执行算子。
:::

> **三个关键词**：**Pattern**（找什么结构）→ **Substitute**（变成什么结构）→ **Rule**（定义结构间的转换）。

[↑ 返回主笔记：Rule（规则对象）](./cascades#rule-mechanism)

---

## Q4：Memo Table 如何组织、去重并共享子问题？ {#q4-memo-table}

::: info 我的原始提问
> - Memo Table：保持上面各种结构的容器，在 search 过程中不断保存生成的 operator/expression/group，同时也负责消除 duplicate 的数据。参考配图：[cascades-memo-table.jpg](https://frankma.me/images/the-cascades-framework-for-query-optimization/cascades-memo-table.jpg)
>
> 再解释一下这个东西
:::

**Memo Table** 解决的核心问题是：搜索过程中产生的各种执行计划**存在哪里、如何共享子表达式、如何避免重复优化**？

### 1. Memo Table 里面存什么？

Memo Table 管理所有的 **Group**、**GroupExpression** 以及相关的物理属性和 Cost 等优化信息：

```text
Memo Table（示意）
├── Group G1: Scan(A)          -- 代表 A 的逻辑结果
├── Group G2: Scan(B)          -- 代表 B 的逻辑结果
├── Group G3: Join(G1, G2)     -- 代表 A JOIN B 的逻辑结果
└── Group G4: Join(G3, ...)    -- 引用子 Group，无需复制子树
```

GroupExpression 的输入只需引用其他 Group 的 ID（如 `Join(G1, G2)`），不需要把子树全部复制过来。

### 2. Memo Table 如何消除重复？

当不同转换路径再次生成 `Join(A, B)` 时，Memo Table 会先检查是否已存在：
- **完全相同的 GroupExpression**：直接去重，不再重复插入；
- **逻辑结果等价的不同 GroupExpression**：归入同一个 Group 统一管理。

### 3. 三大核心价值

| 好处 | 解释 |
| :--- | :--- |
| 去重 | 避免重复存储相同的 GroupExpression |
| 共享 | 不同执行计划（如 `Join(Join(A, B), C)` 与 `Join(Join(A, B), D)`）共享同一个 `Join(A, B)` 子 Group |
| 复用优化结果 | 子 Group 已经计算过的最优 Cost 等信息可直接复用（类似动态规划子问题复用） |

> **一句话记忆**：**Memo Table** 就是 Cascades 搜索过程中的中央记忆库，负责组织等价表达式、共享子问题和避免重复工作。

[↑ 返回主笔记：Memo（全局搜索空间容器）](./cascades#memo-table)

---

## Q5：Search Termination（何时停止搜索）的三种策略 {#q5-search-termination}

::: info 我的原始提问
> - Search Termination：设想一个问题，如果一条 SQL 包含许多 join，那么它可以一直 deep into query plan，直到找到 best plan。但这所消耗的时间和资源是不可接受的，因此需要决定何时 stop。如下：
>   - wall-clock time：通过具体时间长度去 stop optimizer
>   - cost threshold：只要当前 plan 的 cost 低于给定的 threshold，就 stop 返回当前 plan
>   - transformation exhaustion：当前 plan 的所有 transformation 都 visit 过了，即所有可能性都走完了
>
> 再解释一下这个东西
:::

当一条 SQL 涉及 10 张表 JOIN 时，Join 顺序、Join 算法和访问路径组合出的搜索空间会极其庞大。**查询优化本身不能花费太长时间**，否则还没开始执行 SQL 就已经浪费了大量时间，因此必须有 **Search Termination（搜索终止策略）**。

### 1. Wall-clock time（时间限制）

设定最大优化耗时（例如 `100ms`），无论搜索空间还剩多少，只要时间到就立刻停止并返回当前找到的最佳计划：
- **优点**：严格兜底优化耗时，实现简单，适合对延迟敏感的系统。
- **缺点**：不保证全局最优；不同 SQL 复杂度不同，同一时间预算的效果差异很大。

### 2. Cost Threshold（成本阈值）

设定一个可接受的成本阈值（如 $Cost_{threshold} = 100$），一旦找到低于阈值的可行计划就提前停止：

| 找到的计划 | Cost | 是否停止 |
| :--- | :--- | :--- |
| Plan 1 | 500 | 否 |
| Plan 2 | 250 | 否 |
| Plan 3 | 80 | 是（$80 < 100$） |

- 本质是**用一定程度的最优性换取优化时间**（可能还存在 $Cost_{best} = 20$ 的未探索计划）。
- 实践上需注意不同数据库的 Cost 量纲不同，固定阈值未必对所有查询通用。

### 3. Transformation Exhaustion（搜索空间耗尽）

在当前规则集合、搜索约束和优化策略下，所有可应用的 Transformation Rules 和搜索任务全部处理完毕、没有新候选表达式时自然停止。只要搜索空间完整且代价模型准确，就能找到该空间内的最优计划。

### 4. 三种策略对比

| 策略 | 停止条件 | 是否保证全局最优 |
| :--- | :--- | :--- |
| Wall-clock time | 时间耗尽 | 否 |
| Cost Threshold | 找到满足成本阈值的计划 | 否 |
| Transformation Exhaustion | 搜索任务全部完成 | 在完整搜索空间内可以 |

### 5. 六大核心概念总览

| 概念 | 解决的问题 |
| :--- | :--- |
| Expression | 如何表示查询操作及其输入？ |
| Group | 如何组织逻辑等价的表达式？ |
| Multi-Expression | 如何避免显式枚举大量组合？ |
| Rule | 如何生成新的等价表达式或物理实现？ |
| Memo Table | 如何统一管理搜索空间、去重与共享？ |
| Search Termination | 什么时候停止搜索，在质量与耗时间权衡？ |

[↑ 返回主笔记：Search Termination](./cascades#search-termination)

---

## Q6：Columbia 的 SSP、Group 双链表分离与 Lower Bound 剪枝 {#q6-columbia-group-ssp}

::: info 我的原始提问（Columbia Search Engine：SSP & Groups）
> 来源对话：[ChatGPT - Columbia 优化机制](https://chatgpt.com/share/6b28d00a-b1bc-83eb-9133-bf06e8151f58)
>
> **1. Class SSP**：Columbia 保持和 Cascades 一样，通过 task 组织优化流程；组织 search space 的结构是 **SSP**（类似 Cascades 的 Memo，参考配图 [columbia-figure12.png](https://frankma.me/images/the-cascades-framework-for-query-optimization/columbia-figure12.png)）：
> - SSP 包含 group ID [组成的数组](https://github.com/yongwen/columbia/blob/master/header/ssp.h#L143)
> - 一个 group 包含一组 multi-expressions；一个 multi-expression 由 operator + 其它 groups 组成
> - 初始化时通过 [`CopyIn`](https://github.com/yongwen/columbia/blob/master/header/ssp.h#L83) 将输入 expression 拆分成一系列基础 groups
>
> **2. Groups**：Columbia 的两个改进点：
> - 引入 **lower bound cost**，基于 group 的 logical property（cardinality、group schema）在 group 构造时算出，做更积极的 group pruning
> - 将 **logical multi-exprs** 和 **physical multi-exprs** 分开存储到两个链表，避免频繁 rule binding 检查 logical pattern 时读取大量 physical exprs 引起内存 page fault
:::

这部分是 **Columbia Optimizer 的核心实现机制**。先建立整体视角：
- **SSP、Group、Expression、Winner**：搜索空间的数据组织结构；
- **Rule、Binding**：定义和匹配搜索空间中的转换；
- **Task（Stack 调度）**：控制搜索过程实际如何执行、探索与剪枝。

### 1. SSP：搜索空间到底长什么样？

**SSP（Search Space）** 可以理解成 Columbia 中的 Memo——不保存一棵棵完整的执行计划树，而是保存很多 Group，每个 Group 内放逻辑等价的表达式。

例如 SQL：

```sql
SELECT *
FROM A JOIN B ON A.id = B.id
       JOIN C ON B.id = C.id;
```

初始计划 `JOIN(JOIN(A, B), C)` 通过 `CopyIn` 拆分成 Group：

```text
G1: JOIN(G2, C)
G2: JOIN(A, B)
```

当结合律发现 `(A JOIN B) JOIN C` 等价于 `A JOIN (B JOIN C)` 时，只需往对应 Group 新增引用，无需复制整棵树：

```text
G1:
    JOIN(G2, C)
    JOIN(A, G3)

G2:
    JOIN(A, B)

G3:
    JOIN(B, C)
```

区分两个概念：
- **Group**：一组逻辑等价的表达式集合（同时也是独立的优化单元）。
- **M-Expression**：一个 Operator 加上若干输入 Group ID 的引用（如 `JOIN(G2, G3)`）。

### 2. Group 改进一：Logical 与 Physical 双链表分离

一个 Group 中既包含 Logical M-Expr，也包含 Physical M-Expr（通常物理表达式是逻辑表达式的 2~3 倍）。例如一个 Group 有 10 个 Logical、30 个 Physical，如果混在一起存储，每次匹配 Logical Rule 都要把大量无关的 Physical 表达式读入内存：

```text
Group
 ├── Logical Expression List   <-- Logical Rule 匹配时只扫描这里
 └── Physical Expression List
```

这种数据结构拆分不仅减少遍历次数，更关键的是减少虚拟内存中的无效读取、降低 **memory page fault** 并显著改善 CPU 缓存局部性。

### 3. Group 改进二：Lower Bound Cost 剪枝

对比 Upper Bound 与 Lower Bound：
- **Upper Bound（上界剪枝）**：从**已找到的最优结果**出发。假设已有可行计划成本 $BestCost = 100$，新候选计划代价超过 100 就放弃。
- **Lower Bound（下界剪枝）**：从**候选 Group 可能达到的最低成本**出发。Columbia 在 Group 构造时就基于 Logical Properties（如 Cardinality、Schema）提前估算合法的成本下界：

$$LowerBound(G) = 120 > BestCost = 100$$

一旦发现下界已经高于当前最优解，就可以在更靠前的阶段直接剪掉整个 Group，无需继续展开。

> 注意：Lower Bound 必须是**有效下界**（不能高于真实最优成本，也不能随意拿基数估计直接当成真实成本下界），否则会误剪掉真正的最优计划。

[↑ 返回主笔记：Columbia 核心数据结构与工程改进](./cascades#columbia-ssp-group)

---

## Q7：Columbia 的 Winner 数组、EXPR/M_EXPR、Rule 加速、Binding 与 Enforcer {#q7-columbia-winner-rules}

::: info 我的原始提问（Winner / Expressions / Rules / Rule Binding / Enforcer Rule）
> - **Winner**：每个 group 会根据不同 search context（required physical properties + upper bound）反复优化，Columbia 简化后的 winner 结构为「最优 m-expr + cost + required physical property」（[ssp.h#L516](https://github.com/yongwen/columbia/blob/master/header/ssp.h#L516)）
> - **Expressions**：`EXPR` 与 `M_EXPR`（[ssp.h#L151](https://github.com/yongwen/columbia/blob/master/header/ssp.h#L151)）
> - **Rules**：[`rules.h#L322`](https://github.com/yongwen/columbia/blob/master/header/rules.h#L322)，包含 `top_match(OP *op_arg)` 和 `promise(OP *op_arg, int ContextID)`（`PHYS_PROMISE > LOG_PROMISE`）
> - **Rule Binding**：pattern `(L(1) join L(2)) join L(3)` → binding `(G7 join G4) join G10`
> - **Enforcer Rule**：如 `sort_rule`，`Pattern: L(1)` → `Substitute: QSORT L(1)`
:::

### 1. Winner：为什么一个 Group 会有多个 Winner？

假设 Group `G1` 有两种物理实现：`HashJoin`（成本 20，无序）与 `MergeJoin`（成本 30，按 id 有序）。`HashJoin` 不一定是唯一的 Winner——因为不同上层算子对**物理属性（Required Physical Properties）**的要求不同：

| Context | 要求（Search Context） | Winner | Cost |
| :--- | :--- | :--- | :--- |
| C1 | 不要求排序 | `HashJoin` | 20 |
| C2 | 要求按 `id` 排序 | `MergeJoin` | 30 |
| C3 | 要求按 `id` 排序，成本上限 40 | `MergeJoin` | 30 |

因此 Columbia 在 Group 内维护一个 `winners` 数组，记录每个 Search Context 对应的 `(最优 m-expr, cost, required physical property)`。它本质上是 Memo 里的缓存结果：后续其他 Group 以相同物理属性需求访问 `G1` 时可直接复用 Winner。

### 2. EXPR 与 M_EXPR 的区别

| 对象 | 主要作用 |
| :--- | :--- |
| `M_EXPR` | 搜索空间（SSP）中相对稳定的表达式节点（如 `JOIN(G2, G3)`） |
| `EXPR` | 优化过程使用的表达式对象，关联 `M_EXPR` 并承载 Context、Rule Binding、Task 等临时状态 |

> 注意：**不要**简单把 `EXPR` 和 `M_EXPR` 误解为 Logical Expression 与 Physical Expression 的区别，两者是「优化工作对象 vs 搜索空间存储节点」的分工。

### 3. Rules 加速：`top_match()` 与 `promise()`

- **`bool top_match(OP *op_arg)`**：快速预检查——先比对 Rule 的顶层算子和当前表达式顶层算子（例如 Join 规则遇到 `FILTER(A)` 立刻跳过），避免昂贵的完整树形匹配。
- **`int promise(OP *op_arg, int ContextID)`**：对规则打分决定调度优先级。典型设置是 `PHYS_PROMISE > LOG_PROMISE`（如 `20 > 10`），优先触发物理实现规则，尽早拿到可行物理计划和 Cost Bound 以便后续剪枝。（注意：Promise 只决定搜索顺序，不代表低优先级规则不会执行。）

### 4. Rule Binding：把抽象规则绑定到实际 Group

对于 Join 结合律：
- **Pattern**：`JOIN(JOIN(L1, L2), L3)`
- **搜索空间中的实际结构**：`JOIN(JOIN(G7, G4), G10)`
- **Binding**：`L1 → G7`、`L2 → G4`、`L3 → G10`
- **Substitute**：生成 `JOIN(G7, JOIN(G4, G10))`

完整链路为：

```text
Rule → Pattern Matching → Binding → Substitute → CopyIn → 新的 M_EXPR / Group
```

Binding 本身不创建 Group，而是确定变量与已有 Group ID 的映射，真正落库由 `CopyIn` 完成（同时去重）。

### 5. Enforcer Rule vs Implementation Rule

- **Implementation Rule**：把逻辑算子翻译为物理实现（如 `Logical Join → HashJoin`）。
- **Enforcer Rule**：不改变逻辑结构，而是在物理计划外层补齐所需的物理属性（如 `Pattern: L1` → `Substitute: QSORT(L1)`，把无序的 `HashJoin(A, B)` 包装为 `Sort(HashJoin(A, B))` 以满足排序要求）。

[↑ 返回主笔记：Winner、Rule 与 Binding](./cascades#columbia-winner-rules)

---

## Q8：Columbia 五种 Task 栈调度全流程与 Top-Down / Bottom-Up 辨析 {#q8-columbia-tasks}

::: info 我的原始提问（Task 类型与栈调度）
> Task 是组织优化流程的基础单元，以 stack 方式调度（参考配图 [columbia-figure17.png](https://frankma.me/images/the-cascades-framework-for-query-optimization/columbia-figure17.png)、[columbia-figure18.png](https://frankma.me/images/the-cascades-framework-for-query-optimization/columbia-figure18.png)）：
> - `O_GROUP`：group optimization，在给定 context 下找 cheapest plan 存入 winner（logical 建 `O_EXPR`，physical 建 `O_INPUTS`）
> - `E_GROUP`：group exploration，扩展一个 group（创建 `O_EXPR`）
> - `O_EXPR`：expression optimization，优化一个 logical expr（创建 `APPLY_RULE`）
> - `APPLY_RULE`：把 rule 应用到 logical expr，按规则类型建 `O_EXPR` 或 `O_INPUTS`
> - `O_INPUTS`：优化 physical m-expr 的输入、计算总 cost 并执行剪枝
:::

### 1. 五种 Task 职责对照

| Task | 核心职责 | 典型派生子 Task |
| :--- | :--- | :--- |
| `O_GROUP` | 在给定 Context 下寻找 Group 的最优物理计划并更新 Winner | Logical → `O_EXPR`；Physical → `O_INPUTS` |
| `E_GROUP` | 探索 Group、扩展等价逻辑空间（不负责选最优物理计划） | `O_EXPR` |
| `O_EXPR` | 针对单个 Logical Expression 筛选并调度适用规则 | `APPLY_RULE` |
| `APPLY_RULE` | 执行 `top_match` → Binding → Substitute → `CopyIn` | Transformation Rule → `O_EXPR`；Implementation Rule → `O_INPUTS` |
| `O_INPUTS` | 递归优化物理算子的输入 Group、累加代价、剪枝并更新 Winner | 子 Group 的 `O_GROUP` |

### 2. 端到端走查：`SELECT * FROM A JOIN B ON A.id = B.id`

初始 SSP：`G1: JOIN(G2, G3)`、`G2: Scan(A)`、`G3: Scan(B)`，从 `O_GROUP(G1, Context1)` 启动：

1. **`O_GROUP(G1)`**：遍历 `G1` 发现 Logical `JOIN(G2, G3)`，压入 `O_EXPR`。
2. **`O_EXPR(JOIN(G2, G3))`**：筛选适用规则，压入 `APPLY_RULE(HashJoinRule)` 等任务。
3. **`APPLY_RULE(HashJoinRule)`**：生成物理表达式 `HashJoin(G2, G3)` 并加入 SSP，压入 `O_INPUTS(HashJoin)`。
4. **`O_INPUTS(HashJoin)`**：为了算总成本，压入子任务 `O_GROUP(G2)` 与 `O_GROUP(G3)`。
5. **`O_GROUP(G2)`、`O_GROUP(G3)`**：各自算出 `Scan(A)`（假设成本 10）与 `Scan(B)`（假设成本 20）的 Winner。
6. **回到 `O_INPUTS(HashJoin)`**：结合 HashJoin 自身代价（假设 30）算总成本：

$$Cost(HashJoin) = 10 + 20 + 30 = 60$$

7. **剪枝与更新 Winner**：若当前已有 Winner 成本为 50（`60 > 50`）则丢弃；若更优且满足物理属性，则更新 `Winner(G1, Context1) = HashJoin(Winner(G2), Winner(G3))`。若某个子 Group 的 Lower Bound 已超过上界，也可直接提前终止该候选分支。

### 3. 为什么 Top-Down 优化里代价计算看起来像 Bottom-Up？

两者描述的是不同维度，并不矛盾：
- **Top-Down（搜索与需求下传方向）**：从根 Group 出发，自顶向下决定需要优化哪些子 Group 以及传递什么 `Required Physical Properties` 和 `Cost Bound`。
- **Bottom-Up（代价汇总方向）**：一个物理算子的总代价依赖输入子 Group 的 Winner 代价，因此代价计算天然需要等子节点返回后自底向上累加。

### 4. 为什么用 Stack（LIFO）调度替代函数递归？

1. 把复杂的优化流程拆成独立、可组合的 Task，降低实现复杂度；
2. 灵活控制探索与优化的执行顺序，结合 `Promise` 让物理实现优先落地；
3. 探索与优化交织进行，尽早拿到可行物理计划的 Cost Bound 触发剪枝。

::: details 随堂小测：HashJoin(G2, G3) 生成后，为什么要创建 O_INPUTS Task？
**选项**：
- A. 为了继续应用 Join Associativity，扩展逻辑搜索空间
- B. 为了优化 G2、G3 的输入，获取它们的 Winner，再计算 HashJoin 的成本
- C. 为了将 HashJoin 转换成 Logical Join
- D. 为了直接将 HashJoin 设置成 G1 的 Winner，不再需要计算成本

**答案：B**。`HashJoin` 已经是物理算子，必须先在对应 Context 下优化输入 Group `G2`、`G3` 得到它们的 Winner，再累加计算总成本并判断是否更新 `G1` 的 Winner。
:::

[↑ 返回主笔记：五种核心 Task 与调度链路](./cascades#columbia-tasks)


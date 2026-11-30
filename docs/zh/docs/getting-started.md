---
title: Weyl 语言概览与设计哲学
description: 面向理论与数学物理的编译型声明式语言：静态物理不变量、五条设计原则、“自由与优雅”，以及 Z2 toric code 边界相变的端到端实战。
group: 入门与语言基础
subgroup: 概览
order: 1
---

Weyl 是一门面向理论凝聚态与数学物理的编译型声明式语言。物理学家用 `.weyl` 编写格点哈密顿量、对称性、拓扑序和微扰推导意图，编译器 `weylc` 在确定性内核中完成全部符号代数、微扰展开与有理系数重建，并通过独立数值或解析裁判核验结果。

与传统“脚本拼装 CAS + 数值库”的工作流不同，Weyl 把**物理守恒律与精确结构规则放进静态类型系统**，用误差标签记录**截断阶数与外推不确定度**，并且不允许 LLM 直接修改代数结果。

## 为什么需要 Weyl

高阶理论推导（如多参数 pCUT 微扰展开、拓扑序边界凝聚、多轨道 Schrieffer–Wolff 变换）长期面临三类系统性脆弱点。首先，物理规则往往只在人脑中检查——维度不匹配、反厄米生成元写错符号、破坏声明对称性的耦合项，乃至把非等间距谱送入 pCUT，常常要等到数小时后的数值结果出现异常才暴露出来。其次，近似与精确在通用脚本里容易混为一谈：截断到 $O(x^{15})$ 的微扰级数、dlog-Padé 外推得到的临界点 $x_c$ 以及有限尺寸精确对角化（ED）本征值，都表现为裸浮点数或普通多项式，极易被误当作精确量继续代换。最后，验证与推导常常共享同一条代码路径；在 Notebook 中手写一套展开代码，再用同一份稳定子映射或坐标变换去反查，充其量只能发现算术笔误，无法捕获系统性建模错误。

::: info Phase 1 端到端靶点
Weyl v0.1 以**$\mathbb{Z}_2$ toric code 的 rough–smooth 柱面边界相变**作为首个端到端验证靶点，分两个阶段推进。Stage A 对应 $\kappa_1 = \kappa_2 = 0$、$J \to \infty$ 的投影极限：编译器从拓扑序类型自动推出边界有效代数，执行 pCUT 至 14 阶（余项 $O(x^{15})$），并将所有系数与 Jordan–Wigner 自由费米子精确解逐项作有理数比对。Stage B 进入有限体能隙 $J \in \{1, 2\}$，在准一维边界微扰模型上执行三参数 $(x, \kappa_1, \kappa_2)$ 多粒子 pCUT 至总阶 10 阶，经由独立双双精度（double-double）ED 裁判差分核验，再用 dlog-Padé 外推临界点 $x_c$ 与临界指数 $z\nu$。
:::

## 设计原则与“自由与优雅”

Weyl 的实现遵循以下五条原则，其他页面按编号引用它们：

| 原则 | 约束 | 后果 |
| --- | --- | --- |
| **1. LLM 不碰代数** | LLM 只能输出调度计划、Pass 参数与候选重写 | 系数与展开结果只由确定性内核产生；将 LLM 换成随机调度器，输出要么完全一致，要么被裁判拒绝 |
| **2. 每个值都带误差标签** | 所有数值与表达式携带误差标签 `Err = Trunc × EpiKind` | 误差按单调子类型格与精确算术规则传播，禁止手工覆盖或降级 |
| **3. 验证与推导隔离** | 类型器、确定性内核与独立裁判分别判定 | 裁判直接从 HIR 读取原始微观哈密顿量，不复用 pCUT 映射；浮点 ED 数据永不回流结果 |
| **4. 确定性与可重放** | 结果与线程数、内存预算、外存溢写策略无关 | 字节级一致；素数选择、采样点与 Lanczos 初始向量全部由显式种子控制并写入日志 |
| **5. 符号中端禁用 LLVM/MLIR** | SSA 与堆对象重写不适合非交换分次代数和 $10^7$ 量级的项流 | 符号与项流归约由专用 SIR/KIR 完成，MLIR 仅出现在验证后的数值 TIR 之下 |

在此之上，语言表层遵循**“自由与优雅”**的设计哲学。类型系统只管对错、不管风格：每一条类型报错都对应一条被违反的物理或数学规则，逐项手写、冗长但正确的哈密顿量一律通过，编译器不设立“优雅度”警告。与此同时，对称性、对偶（`dual`）、任意子凝聚（`condense`）、规范化（`gauge`）、叠放（`stack` / `⊠`）、耦合（`couple`）与重整化（`integrate out`）都被提升为贴合物理学家思维的一等构造，而非矩阵和索引循环；这些高层构造彼此正交且可组合，往往一行声明（例如 `define 𝒟 ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)`）即可由类型器自动算出融合规则与拓扑序。编译器也从不改写用户源码——算符正规形只在内部核验时计算，诊断信息、`weylc explain` 与 `weylc fmt` 始终保留作者写下的物理结构，不强加正规形。

## 工具链快速上手：`weylc` CLI

Weyl 工作区由 18 个 Rust crate 组成，但只产出一个统一的可执行文件 `weylc`。它内置完整的启发式调度器，在没有 LLM 连接时也能离线跑通所有编译与验证流程：

```bash
# 1. 静态类型检查与物理规则核验（厄米性、局域性、等间距谱、边界凝聚）
$ weylc check examples/toric_boundary.weyl
ok: 4 claims verified statically (Hermitian, local, [A_v, B_p] = 0, [P_i, σˣ_{d_i}]₊ = 0)
ok: boundary condensates ∂Λ → {1, e}, ∂top → {1, m} verified at fixed point (x=0, κ₁=0, κ₂=0)

# 2. 执行高阶 pCUT 展开并输出带误差标签的观测量级数
$ weylc expand examples/toric_boundary.weyl --stage A
ok: H_eff expanded via pCUT to O(x¹⁵) [Exact rational coefficients reconstructed over 4 primes]
    e₀ = -1 - 1/4 x² - 1/64 x⁴ - 1/256 x⁶ - 25/16384 x⁸ + ... + O(x¹⁵)
    Δ  =  2 - 2 x + O(x¹⁵)

# 3. 完整运行：包含 dlog-Padé 外推、自由费米子精确比对与 ED 裁判
$ weylc run examples/toric_boundary.weyl --seed 20261128
ok: compare H_eff with free fermions (κ₁=κ₂=0) -> PASS (14/14 orders exact rational match)
ok: estimate (x_c, zν) -> x_c = 1.0000(2) [Epi{PadeSpread(dlog-Padé)}], zν = 1.000(1) [Epi{PadeSpread(dlog-Padé)}]

# 4. 将全称命题（theorem for all G, K）导出至 Lean 4 沙盒进行反例预检与证明搜索
$ weylc prove examples/quantum_double_boundary.weyl

# 5. 启动 MCP 服务，允许外部 LLM 代理通过受限 JSON Schema 调度 Pass
$ weylc mcp --replay-log run.jsonl
```

::: tip 可读性诊断与源码解释
使用 `weylc explain examples/toric_boundary.weyl` 可以查看编译器为每个算符推导出的物理类型（厄米性、任意子荷、支撑与误差标签）；加上 `--expand` 标志则会展开 `gauge`、`condense` 等高层组合子对应的微观格点项，同时保持原文件不变。
:::

## 端到端实战：Z2 Toric Code 边界模型

考虑一个周长为 $L$、高度为 $W$ 的 rough–smooth 柱面方格 $\Lambda$，共 $(2W+2)L$ 个量子比特。下边界 $y=0$ 带有悬挂边 $d_i$（rough 边界），上边界 $y=W$ 为截断星（smooth 边界）。体系哈密顿量为：

$$H = -J \sum_v A_v - J \sum_{p \in \mathrm{bulk}} B_p - \sum_i P_i - x \sum_i \sigma^x_{d_i} - \kappa_1 \sum_i \sigma^z_{d_i} - \kappa_2 \sum_i \sigma^z_{h_i}$$

其中 $P_i = \sigma^z_{d_i}\sigma^z_{h_i}\sigma^z_{d_{i+1}}$ 是下边界三体算符。当 $\kappa_1 = \kappa_2 = 0$ 时，边界算符在体稳定子 $+1$ 扇区精确映射为一维横场 Ising 链 $H_\partial = -\sum \tau^x - x \sum \tau^z \tau^z$，其准粒子色散为 $\omega(k) = 2\sqrt{1 + x^2 - 2x\cos k}$，临界点严格位于 $x_c = 1$。当 $\kappa_1, \kappa_2 \neq 0$ 时，$\sigma^z_{d_i}$ 以 $2J$ 的代价翻转边界星算符 $A_{i,0}$，体任意子 $e$ 的虚涨落从 $x\kappa_1^2$ 阶开始修正边界耦合。

在 Weyl 中，这个完整的物理模型、类型断言、高阶展开与双重裁判验证只需 40 行声明式代码（`examples/toric_boundary.weyl`）：

```weyl
model  Z₂ toric code with a rough boundary

given  Λ  : square lattice on a cylinder (circumference L, height W)
given  ∂Λ : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W
given  σ  : qubit on edges(Λ)
given  J  : positive integer                  -- 等间距谱前提（假设 A3）
given  x, κ₁, κ₂ : small parameter            -- 展开变量，结果携带 Trunc 理想

define A_v ≔ ∏_{l ∋ v} σˣ_l                    for v ∈ vertices(Λ)
define B_p ≔ ∏_{l ∈ ∂p} σᶻ_l                   for p ∈ plaquettes(Λ)
define P_i ≔ σᶻ_{d_i} σᶻ_{h_i} σᶻ_{d_{i+1}}      for i ∈ cells(∂Λ)

given  𝒞 : topological order D(ℤ₂)
           with  e ↔ A_v = −1,   m ↔ B_p = −1 or P_i = −1

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define V  ≔ − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
define H  ≔ H₀ + V

claim  H : Hermitian, local
claim  [A_v, B_p] = 0   and   [P_i, σˣ_{d_i}]₊ = 0
claim  ∂Λ condenses {1, e}   at x = 0, κ₁ = 0, κ₂ = 0
claim  ∂top condenses {1, m} at x = 0, κ₁ = 0, κ₂ = 0

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1

define E_bulk ≔ −J (2W + 1) L
define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x

compare H_eff with free fermions at κ₁ = κ₂ = 0
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

如果将第 7 行误写为 `given J : real number`，编译器甚至不会进入微扰内核，而是在静态检查阶段直接报错：

```bash
error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> toric_boundary.weyl:7:8
   |  given  J : real number
   |  excitation energies of H₀ are {2 (P_i), 2J (A_v), 2J (B_p)}: J is a continuous symbol,
   |  so no common energy quantum exists for all J
   = help: write `given J : positive integer` (assumption A3), or use epCUT (planned for Phase 2)
```

同一模型也可以用高层组合子优雅地写出（`examples/toric_gauge_combinators.weyl`），无需手工定义 $A_v, B_p, P_i$：

```weyl
define bulk ≔ gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J
define R    ≔ boundary terms of bulk at ∂Λ condensing {1, e}
define S    ≔ boundary terms of bulk at ∂Λ condensing {1, m}

define H₀ ≔ bulk − R
define H  ≔ H₀ − x S − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}

claim  dual of (R + x S) under KW(∂Λ) = S + x R      -- 边界链在 x = 1 自对偶
claim  H = H_explicit                                -- 内核按正规形证实两种写法等价
```

## 全局工程假设（A1–A7）

为了在 Phase 1 保持工程范围紧凑且可验证，Weyl v0.1 明确声明了七条全局假设：

| 编号 | 工程假设 | 影响范围 |
| --- | --- | --- |
| **A1** | Rust Edition 2024，MSRV 跟随最新 stable 减两个版本 | 全部 18 个 crate |
| **A2** | Phase 1 支持量子比特（Pauli 代数）与小有限阿贝尔群的 $D(G)$ | 类型系统、正规化 |
| **A3** | pCUT 要求未微扰谱等间距，Stage B 取 $J$ 为边界能隙整数倍 | 靶点范围与前置检查 `E0412` |
| **A4** | 系数域为 $\mathbb{Q}$ 或 $\mathbb{Q}(\lambda_1,\dots,\lambda_k)$，内核在 63 位素数域上计算后重建 | CAS、有限域重建、裁判 |
| **A5** | 单机目标（64 核、256 GB 内存、本地 NVMe 溢写）；分布式延后 | 外存归约引擎 |
| **A6** | LLM 通过 MCP 接入且可替换；离线时由内置启发式调度器完整运行 | `weyl-mcp`、`weylc` |
| **A7** | 不链接 GPL（FORM/GAP）或商业许可（Symbolica）库，仅借鉴算法或走进程隔离 | 许可证与互操作层 |

## 与现有生态的对比定位

Weyl 并非要取代通用编程语言或通用定理证明器，而是填补**“物理语义静态检查 + 大规模非交换微扰符号引擎 + 独立裁判闭环”**之间的空白：

| 维度 | Weyl | Mathematica / SymPy | Lean 4 | Julia (ITensor / QuantumClifford) |
| --- | --- | --- | --- | --- |
| **核心抽象** | 格点算符、对称群、拓扑序、误差格 | 通用符号树与模式重写 | 依赖类型与构造性证明 | 高性能数组、张量网络、多重派发 |
| **物理规则检查** | 编译期静态判定（尺寸多态、多项式时间） | 无（依赖运行时断言或人工核对） | 可形式化，但证明工程成本极高 | 仅基础类型/单位包，无融合环或选择定则 |
| **误差与近似语义** | 误差标签（单项式理想 + 误差来源） | 手动维护 `SeriesData` 或浮点 | 仅精确逻辑，不跟踪外推误差 | 浮点误差或区间算术，不区分截断与外推 |
| **非交换高阶微扰** | 专用流式 KIR + 63 位素数域 CRT 重建 | 千万级项时易受通用对象堆分配拖累 | 不适合大规模项流计算 | 需手写领域代码，无统一符号中端 |
| **互操作与协同** | 导出 ITensor/TeNPy，全称命题交给 Lean 4 | 闭源生态或 Python 胶水 | 作为 Weyl 的 `theorem` 证明后端 | 可作为 Weyl TIR 的下游数值执行器 |

::: warning 边界与定位
Weyl 遵循“只自研别处没有的东西”原则：Gröbner 基计划交给 `msolve`、群数据计划由 `GAP` 离线生成并复核（目前两者都由 `weyl-num` 与 `weyl-topo` 在进程内计算），全称数学定理交由 `Lean 4` 沙盒证明，而底层大尺寸数值求解则通过 TIR 导出给现成 ED 或张量网络库执行。
:::

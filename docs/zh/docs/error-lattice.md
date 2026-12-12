---
title: 误差标签
description: Weyl 给每个值附带的误差标签 Err = Trunc × EpiKind：截断余项用单项式理想表示，外推与采样误差记录来源；本页说明它们的序关系、四则运算下的传播规则和 require 检查。
group: 入门与语言基础
subgroup: 误差语义
order: 3
---

一个精确有理数、一个只算到某阶的级数、一个由 Padé 外推得到的临界点，在数值上可能都只是一个数，但可信程度完全不同。Weyl 在类型里记录每个值属于哪一种，并在运算中自动传播，避免近似结果在下游被当成精确值使用。

## 两个分量

误差标签是类型的一部分，写作 `τ @ ε`，其中

$$\varepsilon = (I, E) \in \mathrm{Trunc} \times \mathrm{EpiKind}$$

其中 $I$ 是截断余项，作为一个单项式理想表示结果为 $f + O(I)$，精确值对应零理想 $(0)$；$E$ 则是记录非精确来源的集合，涵盖 Padé 外推、蒙特卡洛采样、神经网络代理模型等，精确值对应空集 $E = \varnothing$。

两个分量独立。`Exact` 就是 $((0), \varnothing)$，记作 $\bot$；只有 $I \neq (0)$ 的值通常称为微扰值，只有 $E \neq \varnothing$ 的称为估计值；两者也可以同时非平凡，例如把精确级数乘上一个外推得到的常数。

序关系按分量取包含：

$$(I_1, E_1) \sqsubseteq (I_2, E_2) \iff I_1 \subseteq I_2 \;\land\; E_1 \subseteq E_2$$

$\varepsilon_1 \sqsubseteq \varepsilon_2$ 的意思是 $\varepsilon_1$ 的保证至少和 $\varepsilon_2$ 一样强，所以类型为 `τ @ ε₁` 的值可以用在要求 `τ @ ε₂` 的地方。

::: warning 格的 join 不是算术规则
$\varepsilon_1 \sqcup \varepsilon_2 = (I_1 + I_2,\, E_1 \cup E_2)$ 只用于子类型弱化和 `if` 等控制流分支的合并。乘法的截断要用下文的 `mul_err` 计算；数值方差的合成要考虑协方差，也不是幂等的 join。
:::

## 截断分量：单项式理想

在形式幂级数环 $\mathbb{Q}[\![x_1, \dots, x_d]\!]$ 中，截断余项由一个单项式理想 $I$ 描述。由 Dickson 引理，每个单项式理想都有唯一的极小生成元集，即一组两两互不整除的单项式。Weyl 内部就存这组生成元的指数向量。

记号约定：阶数 $n$ 指第一个未知的阶。算到并包含 10 阶，余项写作 $O(x^{11})$。

| 记法 | 理想 $I$ | 极小生成元 |
| --- | --- | --- |
| `Exact` | $(0)$ | 无 |
| `Box{x: n, y: m}` | $\langle x^n, y^m \rangle$ | $(n, 0),\ (0, m)$ |
| `Total{(x, y): n}` | $\langle x^a y^{n-a} : 0 \le a \le n \rangle$ | $(n, 0), (n-1, 1), \dots, (0, n)$ |
| 一般情形 | $\langle x^{\alpha_1}, \dots, x^{\alpha_r} \rangle$ | 约简后的指数向量 |

单项式理想上的全部格运算都可以直接对极小生成元计算：包含关系 $I \subseteq J$ 成立当且仅当 $I$ 的每个生成元都能被 $J$ 的某个生成元整除；理想之和 $I + J$ 通过合并两组生成元并删去可被其余项整除的冗余元得到；理想之交 $I \cap J$ 则对两组生成元两两取最小公倍式 $\mathrm{lcm}$ 后再作约简。

### 为什么不把一般理想近似成 Box 或 Total

多参数展开（例如 $(x, \kappa_1, \kappa_2)$）中，乘法很容易得到既非 Box 也非 Total 形状的理想，如下文示例中的乘积余项 $\langle x^4,\ x^3\kappa_1^2,\ \kappa_1^3 \rangle$。若将它放宽为一个包含它的 Box 或 Total 理想，就不可避免地丢弃已知系数：换成 $\langle x^3, \kappa_1^3 \rangle$ 会丢掉已知的 $x^3$ 与 $x^3\kappa_1$ 两项，换成 $\langle x^4, \kappa_1^2 \rangle$ 会丢掉 $\kappa_1^2$、$x\kappa_1^2$ 与 $x^2\kappa_1^2$，而换成 `Total: 3` 更会一并丢弃所有已知的三次项。反之，若收紧成更小的理想则是错误的，因为它会把未知余项误当作零。因此 Weyl 始终保存完整的极小生成元集，不对生成元个数设上限。

### 加法与乘法

设 $a = a_0 + O(I)$，$b = b_0 + O(J)$，其中 $a_0, b_0$ 是已知的多项式部分，$\mathrm{Supp}(a_0)$ 是 $a_0$ 中非零单项式生成的理想。则

$$\mathrm{add\_err}(a, b) = I + J$$

$$\mathrm{mul\_err}(a, b) = I \cdot \mathrm{Supp}(b_0) + J \cdot \mathrm{Supp}(a_0) + I \cdot J$$

$I \cdot J$ 这一项不能省。当 $a_0 = 0$ 或 $b_0 = 0$（例如低阶恰好全部相消）时，前两项都是零理想，省掉 $IJ$ 会错误地得到 `Exact`。单变量时公式退化为熟悉的

$$n(ab) = \min\big(n(a) + v(b),\; n(b) + v(a)\big)$$

其中 $v$ 是最低非零阶。对常数项非零的 $a$，形式逆 $a^{-1}$、$\sqrt{a}$、$\ln a$ 的截断理想与 $a$ 相同。编译器的每个 Pass 都通过 `add_err`、`mul_err` 和 `div_err` 计算输出标签，不手写。

### 除法

除以常数项非零的量就是上面的形式逆，截断理想不变。除以正赋值的量则不同：余项向*下*平移，精度降低。单变量时 $O(x^n) / x^k = O(x^{n-k})$。对理想 $I$ 与支撑理想 $D$，记 $I \div D$ 为所有生成元 $g \in I$、$d \in D$ 的指数差 $g - d$（在 $0$ 处截止）生成的理想。取 $D = \mathrm{Supp}(b_0)$，

$$\mathrm{div\_err}(a, b) = (I \div D) + (J \div D^2) \cdot \mathrm{Supp}(a_0) + (I \div D)\cdot(J \div D^2)$$

中间一项是 $b$ 相对其主部的余项 $1/(b_0 + O(J)) = b_0^{-1}\,(1 + O(J \div D))$ 经 $a_0 / b_0$ 传过来的部分。$a$ 为精确零时结果为 `Exact`。认知来源总是取并 $E_a \cup E_b$，所以由估计值构造的量取逆后仍带着该估计的来源：$x_c$ 来自 dlog-Padé 拟合时，`define inv_xc ≔ 1 / x_c` 仍带 `PadeSpread`，`claim inv_xc = 1` 与 `claim x_c = 1` 一样以 `E0330` 拒绝。

以 Hubbard 二聚体为例，`H_eff` 的余项为 $O(t^5)$。`H_eff / t²`、`H_eff / (t * t)` 和先定义 `define q ≔ t²` 再写的 `H_eff / q` 都得到 $O(t^3)$。编译器沿定义追踪分母中小参数的幂次，因此三种写法都损失两阶精度。

### 一个双参数例子

取

$$a = x + O(x^4, \kappa_1^2), \qquad b = \kappa_1 + O(x^3, \kappa_1^3)$$

即 $I = \langle x^4, \kappa_1^2 \rangle$，$J = \langle x^3, \kappa_1^3 \rangle$，$\mathrm{Supp}(a_0) = \langle x \rangle$，$\mathrm{Supp}(b_0) = \langle \kappa_1 \rangle$。加法 $a + b$ 的截断理想为 $I + J = \langle x^4, \kappa_1^2, x^3, \kappa_1^3 \rangle$，约简后得到 $\langle x^3, \kappa_1^2 \rangle$。乘法 $a \cdot b$ 的三项贡献分别为 $I \cdot \mathrm{Supp}(b_0) = \langle x^4\kappa_1,\ \kappa_1^3 \rangle$、$J \cdot \mathrm{Supp}(a_0) = \langle x^4,\ x\kappa_1^3 \rangle$ 以及 $I \cdot J = \langle x^7,\ x^4\kappa_1^3,\ x^3\kappa_1^2,\ \kappa_1^5 \rangle$，求和约简后即得 $\langle x^4,\ x^3\kappa_1^2,\ \kappa_1^3 \rangle$。作为边界情形，若已知部分均为零——例如 $a = O(x^4)$ 且 $b = O(x^3)$——则前两项消失，唯有 $I \cdot J = \langle x^7 \rangle$ 留存，乘积余项精确给出 $O(x^7)$。

### 展开与外推的类型规则

`expand` 引入截断理想，`estimate` 将单变量级数变为数值，同时在静态与运行时截断标签中投影掉被外推的变量，并把所用方法 $M$ 记进来源集合。当 `estimate … at J = …, κ₁ = …` 在非零 $\kappa$ 处对多参数总阶级数切片时，切片保留每个非零 $\kappa$ 的总阶截断余项（不退化为纯 `Box{x: N}`）并附加 `TruncationAt` 来源，随后外推再加入 `PadeSpread`。下式中 $\varepsilon \oplus (I, \varnothing)$ 即按 `add_err` 合并两个标签：

$$\frac{\Gamma \vdash H_0 \Leftarrow \{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid \mathrm{Pcut}(v)\} \mathbin{@} \bot \quad \Gamma \vdash V \Rightarrow \mathrm{Op}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \quad \Phi \models \mathrm{val}_{\vec x}(V) \ge 1}{\Gamma \vdash \mathrm{expand}_{\mathrm{pCUT}}(H_0; V; I) \Rightarrow \mathrm{Series}_{\vec x}[0](\{v \mid [v, Q] = 0\}) \mathbin{@} \varepsilon \oplus (I, \varnothing)}\;(\textsc{Expand})$$

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Series}_x[v](\mathrm{Scalar}[d; p]) \mathbin{@} (I, E)}{\Gamma \vdash \mathrm{estimate}_M(e) \Rightarrow \mathrm{Scalar}[d'; p'] \mathbin{@} ((0),\; E \cup \{M\})}\;(\textsc{Est})$$

## 来源分量与运行时不确定度

静态的 `EpiKind` 只记录来源集合和传播方法，不含具体数值，否则类型的哈希和去重会随浮点数变化。来源有：

| 来源 | 含义 |
| --- | --- |
| `PadeSpread{family}` | dlog-Padé 外推，误差取同族不同 $[L/M]$ 近似的离散度。即使离散度恰好为 0，来源标签也保留；离散度仅作诊断，不满足 `require uncertainty` 门控 |
| `TruncationAt{var, order}` | 多参数总阶级数在非零小参数处的定点切片，记录被截断的变量与阶数 |
| `MonteCarlo{samples}` | 采样统计误差 |
| `NeuralPotential{model}` | 神经网络代理模型的预测 |
| `External(name)` | 外部程序给出的结果，例如代理模型失效后的回退求解器 |

具体的数值放在运行时的 `RuntimeUncertainty` 里，可以是方差 $\sigma^2$，也可以是样本集合。传播方法 `EpiMethod` 有三种：保留联合样本（`JointEnsemble`）、一阶 delta 方法（`LinearizedDelta`）、保守上界（`ConservativeBound`）。同一批样本参与多个量时优先保留联合样本，这样相关性不会丢。例如

$$\mathrm{Var}(a + b) = \mathrm{Var}(a) + \mathrm{Var}(b) + 2\,\mathrm{Cov}(a, b)$$

所以 $a + a$ 的方差是 $4\,\mathrm{Var}(a)$。相关性未知时，结果要么保持"未知"，要么给出 Cauchy–Schwarz 上界并标为 `ConservativeBound`。

## Rust 中的定义

以下摘自 `weyl-types/src/err.rs`，省略了 derive 和方法：

```rust
pub struct Trunc {
    pub vars: VarSet,
    pub generators: Vec<ExponentVector>, // 极小生成元
}

pub enum EpiSource {
    PadeSpread { family: String },
    TruncationAt { var: SmolStr, order: u32 },
    MonteCarlo { samples: u64 },
    NeuralPotential { model: String },
    External(String),
    ScalingLimit,
}

pub enum EpiMethod { Exact, JointEnsemble, LinearizedDelta, ConservativeBound }

pub struct EpiKind {
    pub sources: Vec<EpiSource>,
    pub method: EpiMethod,
}

pub struct Err {
    pub trunc: Trunc,
    pub epi: EpiKind,
}

pub struct RuntimeUncertainty {
    pub sigma2: Option<f64>,
    pub ensemble: Option<Vec<f64>>,
}

pub trait ErrLattice {
    fn join(&self, other: &Self) -> Self;
    fn leq(&self, other: &Self) -> bool;
}

pub fn add_err(a: &ValueInfo, b: &ValueInfo) -> Err;
pub fn mul_err(a: &ValueInfo, b: &ValueInfo) -> Err;
pub fn div_err(a: &ValueInfo, b: &ValueInfo) -> Err;
```

理论态射（`TheoryMorphism`：`Fourier`、`Gauge`、`Dual`、`SchriefferWolff`、`ScalingLimit`）通过统一的 `error_contract` 传播输入误差等级：代数精确态射（`fourier`、`gauge`、`dual`）原样保持输入等级；`SchriefferWolff` 与 `pCUT` 在保留输入 `epi` 与原有截断的前提下合入本次截断理想；`scaling_limit of M [by theorem T]` 若未引用通过 Lean 审计的收敛定理（`WeylLib.ScalingFamily.Converges`），则附加 `EpiSource::ScalingLimit` 且禁止手工剥离。

## `require`：精度要求与回退

源码中可以用 `require` 写出对精度的要求：

```weyl
-- 类型检查时判定：Δ 的截断余项必须包含于 O(x¹¹)，否则报 E0331
require Δ known to O(x¹¹)

-- 运行时判定：x_c 的不确定度超过阈值时，提高展开阶数重算
require uncertainty of x_c < 10⁻³
        otherwise expand to higher order
```

这两类检查分别落于编译期与运行时。截断要求在类型检查阶段直接核验理想包含关系 $I \subseteq I_{\text{req}}$，不满足即报错。不确定度要求则在数值求得之后判定：若附带 `otherwise` 子句，驱动会执行回退动作并重新检查，直至满足阈值或达到轮数上限；若未提供 `otherwise`，则直接报 `E0331`。神经网络代理模型运行时的置信度检查沿用同一套机制——当预测方差超过阈值时自动切换至精确求解器，并将结果来源记为 `External(...)`。

每次检查的结果都写入遥测记录（`weyl-mcp` 的 `TelemetryRecord`），包括节点名、状态（如 `pass`、`not_needed`）和该节点的误差标签，可用于重放和审阅。

## 误差标签不负责什么

误差标签回答的是一个值“差多少、差在哪”，而不是“算没算对”；后者交由独立裁判负责，两者边界分明。裁判只产出 `Pass`、`Fail(OracleDiag)` 或 `Inconclusive` 判定，不生成可供下游引用的证书对象。有限尺寸 ED 的数值比对只能说明在测试尺寸上结果吻合，既不能证明一般符号恒等式，也不会把截断值或估计值提升为 `Exact`。同样，ED 算出的 double-double 本征值只用于残差拟合，绝不作为系数写回 `H_eff` 或用户表达式；LLM 提出的重写也必须先经过确定性内核与裁判核验方能生效，且全程受同一误差标签体系约束。

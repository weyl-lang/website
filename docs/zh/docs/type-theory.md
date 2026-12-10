---
title: 类型系统与核心类型论 λ_Weyl
description: λ_Weyl 的精确定位、签名、语法、判断、类型规则与误差分级，并逐条标明实现状态与元理论的证明状态。
group: 编程语言与形式化
subgroup: 类型系统
order: 13
---

本页给出 Weyl 核心类型系统 $\lambda_{\mathrm{Weyl}}$ 的精确定义。规则实现于 `weyl/crates/weyl-types`（规则与类型表示）和 `weyl/crates/weyl-hir`（精化器，负责调用规则）。编译器实际检查的内容比规则窄的地方，本页逐条列出。

::: warning 阅读约定
除另有标注外，本页的内容都由当前编译器检查，实现比规则窄的地方在正文中写明。演算中编译器尚未实现的部分带有 <Badge type="warning" text="设计稿" /> 徽章。§8 的元理论陈述都是**猜想**：目前没有任何一条有完整的纸面证明，也没有任何一条被机器证明。
:::

## 1. 定位

**定义。** $\lambda_{\mathrm{Weyl}}$ 是一个**一阶**类型系统，带有**指标类型**（indexed types）、少量**可判定的精化类**，以及附在类型判断上的**误差分级**（grade）。它的项语言是格点算符代数的表达式语言。

下表回答几个常见问题：

| 说法 | 是否成立 | 理由 |
| :--- | :--- | :--- |
| $\lambda_{\mathrm{Weyl}}$ 是 λ 演算或类型化 λ 演算 | **否** | 项语法中没有 λ 抽象 $\lambda x.\,e$，没有一等函数，没有 β 归约。名字里的 "λ" 只是沿用命名惯例。 |
| $\lambda_{\mathrm{Weyl}}$ 是依赖类型论 | **否**（只在受限意义上成立） | 类型只能依赖**指标**，不能依赖**项**；也没有基于项归约的定义等价（definitional equality）。它属于 Dependent ML（Xi–Pfenning）一族的指标类型系统。 |
| 类型可以对指标多态（$\Pi\,\alpha{:}\kappa.\,\tau$） | 规格中有，**实现中没有** | 实现中所有指标都是具体值。$L$ 无关性不是靠 $\Pi$ 得到的，而是因为类型里根本不出现 $L$（§5.6）。 |
| 这是一个 graded monad | **不严格** | 演算中没有 `return` / `bind` 项，分级只是附在判断 $e \Rightarrow \tau \mathbin{@} \varepsilon$ 上。准确的说法是"带分级标注的类型判断"。 |
| 这是证明助手 | **否** | 它不能表达任意命题。全称命题路由到 Lean（§7）。 |
| 元定理已经证明 | **否** | 见 §8。 |

与已有系统的关系：

| 来源 | 借用了什么 | 没有借用什么 |
| :--- | :--- | :--- |
| Kennedy 的 units-of-measure 类型 | 量纲作为自由阿贝尔群 $\mathbb{Z}^4$ 中的指标，相加时比较 | 量纲变量与量纲多态（实现中没有） |
| Dependent ML / ATS | 指标层与项层分离，约束交给判定过程 | 指标变量、$\Pi$、存在类型（实现中没有） |
| 精化类型（DML、Liquid Types） | 规格中的 $\{v : \tau \mid \varphi\}$ | 实现中没有一般精化类型，只有固定的几个"类"字段（厄米类、宇称等） |
| 分级效应（graded monad / coeffect） | 分级取自带序的代数结构，并沿规则合成 | 没有 monad 的项构造 |
| 双向类型检查 | 综合（$\Rightarrow$）与检查（$\Leftarrow$）分开 | 实现中只有综合；检查（$\Leftarrow$）只出现在 `claim`，做法是先综合再比较 |

## 2. 签名 $\Sigma$

签名是全局固定的上下文，由源文件中的 `given` 与 `units` 声明构造，规则中省略不写。它由四部分组成：首先是格点 $\Lambda$，描述单胞、子格（如 `d`、`h`、`u`）、拓扑（`Cylinder` / `Torus` / `Plane`）以及开边界的终止方式（`weyl-hir/src/lattice.rs`；只支持正方格与有限链）；其次是算符代数族 $\mathfrak{A}$，指定生成元、生成元的分次以及交换双特征 $\epsilon : \Gamma \times \Gamma \to U(1)$（Pauli 代数按双特征定型，分次群为 $\mathbb{F}_2^{2n}$；费米子、玻色子、Majorana、自旋 $S$ 与 $\mathbb{Z}_N$ 平行费米子模式按精确正规序定型，见 §5.1 与 §5.4）；第三是拓扑理论 $\mathcal{C}$，给出任意子标签与融合规则（类型检查器覆盖阿贝尔理论；非阿贝尔 $D(G)$ 经规范模型检查）；最后是对称群 $G$ 与自然单位关系（如 `units ℏ = 1`）（对算符类型而言，对称群只记录“是否含空间反演 / 时间反演”以及生成元名字；写成 `[R_spin ‖ R_space]` 的自旋群则保留为显式有限群，用于选择定则，见 [自旋电子学](./spintronics)）。

签名良构 $\vdash \Sigma\ \mathsf{sig}$（ε 是双特征，五边形、六边形方程成立等）在实现中没有统一的检查入口，而是分散在 `weyl-topo` 等 crate 中的数据验证里。

## 3. 语法

### 3.1 规格语法

```text
指标种类   κ ::= Dim | Vec | Par | Grade(𝔄) | Charge(𝒞) | Rep(G) | Herm | Supp(Λ) | Val | FPar
指标       i ::= α | c | i · i | i⁻¹ | i ⊔ i | i ⊗ i | supp(i)
约束       φ ::= i = i | i ≤ i | 1 ∉ i | φ ∧ φ | ∀α:κ. φ
误差分级   ε ::= (I, E, m)                         -- 定义见 §6

类型       τ ::= Scalar[σ]
               | Op_𝔄[γ; q; ρ; h; S; σ; f]
               | State[q; ρ]
               | Series_x⃗[v](τ)
               | Zero
               | {v : τ | φ}
               | Π α:κ. τ
               | Model[Λ; 𝔄; G; 𝒞@θ]                -- 高层构造，§5.9

项         e ::= x | n | c                         -- 变量、整数、标量常量
               | g_s                               -- 签名中的生成元 g 作用在格点 s
               | e e | e + e | e − e | c · e | e†
               | [e, e] | [e, e]₊
               | Σ_{s ∈ D} e | ∏_{s ∈ D} e          -- D 为有限格点域
               | ⟨ψ| e |ψ′⟩
               | f(e, …, e)                        -- 签名中的原语（cos、exp、log…），必须饱和应用
               | expand_M(e; e; I) | estimate_M(e)
               | Λα. e | e[i]                      -- 指标抽象与指标应用

声明       d ::= units … | given x : τ | define x ≔ e | claim P | require … | expand … | estimate …
```

其中 $\sigma = (d, v, t, p)$ 是**严格指标**：量纲 $d \in \mathbb{Z}^4$（能量、长度、时间、电荷的指数），$O(3)$ 变换特征 $v \in \{\mathrm{Scalar}, \mathrm{Polar}, \mathrm{Axial}, \mathrm{PseudoScalar}\}$，时间反演宇称 $t$ 与空间反演宇称 $p$（取值 $\{\mathrm{Even}, \mathrm{Odd}\}$ 或"未知"）。$f \in \mathbb{Z}_2$ 是费米子宇称。

关于语法有三点说明。其一，没有函数类型 $\tau \to \tau$：项语法没有对应的引入形式（λ 抽象），`cos`、`exp` 这类函数是签名 $\Sigma$ 中的一阶原语，必须饱和应用。其二，标量乘法记作 $c \cdot e$。其三，算符类型常被简写为五分量 $\mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S]$，但规则（Add 的严格指标检查、T-Ham 的费米子宇称检查）还要用到 $\sigma$ 与 $f$，所以这两个分量在本页直接属于类型。

### 3.2 语法的结构性事实

仅从语法本身即可直接读出几个不依赖任何定理的结构性事实。项层只存在两种约束子（binder）：约束格点变量的 $\Sigma_{s\in D}$ 与 $\prod_{s\in D}$（其中格点域 $D$ 有限），以及约束指标变量的 $\Lambda\alpha$（<Badge type="warning" text="设计稿" />）；语言里根本没有约束项变量的抽象。由此直接推出，演算中**没有高阶函数，没有 β 归约，也没有递归**，`define` 仅仅是给表达式命名。另一方面，类型中只出现指标而从不出现项，因此类型等价完全归结为各指标理论上的等式判定，无需对项求值。

### 3.3 实现中的类型表示

实现只覆盖规格语法的一个子集。`weyl-types/src/ty.rs`：

```rust
pub enum Ty {
    Scalar(ScalarTy),                                   // Nat | Int | Real | Complex | Bool
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Op(OpTyId),                                         // 驻留在 TypeInterner 中
    Zero,
    Model(Box<ModelTy>),
}

pub struct OpTy {
    pub alg: AlgId,              // 𝔄
    pub grade: GradeSet,         // γ：Single(PauliGrade) | Mixed(SmallVec<PauliGrade>)
    pub charge: ChargeSet,       // q：任意子形式和，Single | Mixed
    pub herm: Herm,              // h：Herm | AntiHerm | Gen
    pub supp: SuppTemplate,      // S：区域类 + (单胞偏移, 子格标签) 的有限集
    pub strict: StrictIndices,   // σ = (dim: [i8; 4], vector_kind, t_parity, p_parity)
    pub fermion_grade: Grade,    // f：Even | Odd
}

pub struct Typed { pub ty: Ty, pub err: Err }           // τ @ ε
```

与规格的差距：

| 规格中的成分 | 实现状态 |
| :--- | :--- |
| 表示分量 $\rho$ | **没有**。对称性信息只以 $\sigma$ 中的宇称与 $O(3)$ 特征出现；`Sel` 里的不可约表示是字符串（§5.7） |
| $\mathrm{Scalar}[\sigma]$ | 标量类型 `Ty::Scalar` 不带 $\sigma$；标量的严格指标由精化器另行记录（`weyl-hir/src/elaborate/strict.rs`） |
| $\mathrm{State}[q; \rho]$ | **没有** |
| 精化类型 $\{v : \tau \mid \varphi\}$ | **没有**。厄米性等精化以固定字段（如 `herm`）的形式出现 |
| $\Pi\,\alpha{:}\kappa.\,\tau$、$\Lambda\alpha.\,e$、$e[i]$ | **没有**。不存在指标变量 |
| 指标种类 `κ` | 没有统一表示，每个种类直接实现为一个 Rust 类型。`ty.rs` 中的 `enum Kind`（`Nat`、`Group`、`Lattice`……）是名字空间分类，规则不使用它，不要和指标种类混淆 |

`TypeInterner` 对 `OpTy` 做哈希驻留，所以算符类型的相等比较是一次整数比较。

## 4. 判断

| 判断 | 读法 | 实现状态 |
| :--- | :--- | :--- |
| $\vdash \Sigma\ \mathsf{sig}$ | 签名良构 | 分散实现（§2） |
| $\Delta \vdash i : \kappa$ | 指标 $i$ 属于种类 $\kappa$ | 由 Rust 类型保证，没有显式判断 |
| $\Delta; \Phi \models \varphi$ | 在假设 $\Phi$ 下约束 $\varphi$ 成立 | 没有 $\Delta$、$\Phi$；所有约束都是闭的，直接计算判定 |
| $\Delta; \Phi \vdash \tau <: \tau'$，$\varepsilon \sqsubseteq \varepsilon'$ | 子类型与分级序 | $\sqsubseteq$ 已实现（`Err::leq`）；没有一般的子类型关系 |
| $\Delta; \Phi; \Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ | 综合 | 已实现：`synth_*` 系列函数 |
| $\Delta; \Phi; \Gamma \vdash e \Leftarrow \tau \mathbin{@} \varepsilon$ | 检查 | 只在 `claim` 处出现，做法是先综合再比较（`check_*` 系列函数） |
| $\Delta; \Phi; \Gamma \vdash P\ \mathsf{ok}$ | 命题判定 | §7 |

$\Delta$ 是指标变量上下文，$\Phi$ 是约束假设，$\Gamma$ 是项变量上下文。在实现中 $\Delta = \Phi = \varnothing$，下面的规则省略它们。

## 5. 类型规则

记号：$\oplus$、$\circledast$ 是分级上的加法与乘法，$\bot$ 是 Exact（§6）。所有规则都是语法导向的，每种项形式恰好对应一条综合规则。

### 5.1 生成元 Gen

$$\frac{(g : \mathrm{Gen}_{\mathfrak{A}}(\gamma_g, q_g, h_g, f_g)) \in \Sigma \qquad s \in \mathrm{Site}(\Lambda)}{\Gamma \vdash g_s \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_g@s;\ q_g@s;\ \rho_g;\ h_g;\ \{s\};\ \sigma_0;\ f_g] \mathbin{@} \bot}\;(\textsc{Gen})$$

$\sigma_0$ 表示无量纲、$O(3)$ 标量、宇称未知。

在实现（`synth_gen`、`synth_fermion_gen`）中，两类生成元分别处理：Pauli 生成元 $\sigma^{x,y,z}_s$ 的 $\gamma$ 为单点 Pauli 分次，取 $h = \mathrm{Herm}$、$f = \mathrm{Even}$，荷 $q$ 由签名给出；费米子模式 $c_s$ 与 $c^\dagger_s$ 的 $\gamma$ 则取**单位分次**，取 $h = \mathrm{Gen}$、$f = \mathrm{Odd}$，这一选择引发的偏差见 §8.2（费米子算符的对易判零）。玻色子模式 `a : boson` 为偶宇称、$h = \mathrm{Gen}$；Majorana 模式 `γ : Majorana` 为奇宇称、$h = \mathrm{Herm}$；`S : spin-S`（$S \ge 1$）的分量 `Sˣ`、`Sʸ`、`Sᶻ` 为偶宇称、$h = \mathrm{Herm}$，`S⁺`、`S⁻` 为偶宇称、$h = \mathrm{Gen}$；平行费米子 `χ : ℤ_N parafermion` 为偶宇称、$h = \mathrm{Gen}$。声明为 `spin-S` 的场的分量 `Sˣ`、`Sʸ`、`Sᶻ`（包括 `spin-½` 场的 Pauli 分量）带轴矢量、$\mathcal{T}$ 奇分量的严格指标；`S⁺`、`S⁻` 没有 $\mathcal{T}$ 宇称：在含时间反演的对称群下，含升降分量的算符与它在正规形中的精确像 $\Theta X \Theta^{-1}$ 比较（$S^\pm \mapsto -S^\mp$，系数取共轭，$\mathcal{T}$ 奇耦合变号），像不同或在上限内算不出时报 `E0520`。凡由这些模式构成的表达式，精化器还会在这些代数的分次张量积（CAR ⊗ CCR ⊗ SU(2) ⊗ 平行费米子，系数取 $\mathbb{Q}(\zeta_{\mathrm{lcm}(N,4)})$）中算出精确的正规序多项式（符号实耦合常数作为对易的不定元保留），`define` 的厄米类与宇称取自该正规形，而不是取自分次。

### 5.2 乘法 Mul

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; q_1; \rho_1; h_1; S_1; \sigma_1; f_1] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; q_2; \rho_2; h_2; S_2; \sigma_2; f_2] \mathbin{@} \varepsilon_2}{\Gamma \vdash a\,b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1 \gamma_2;\ q_1 \otimes q_2;\ \rho_1 \otimes \rho_2;\ h_1 \star_{\epsilon(\gamma_1,\gamma_2)} h_2;\ S_1 \cup S_2;\ \sigma_1 \cdot \sigma_2;\ f_1 + f_2] \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Mul})$$

其中 $\sigma_1 \cdot \sigma_2$ 的含义是：量纲相加，$O(3)$ 特征按乘法表相乘，宇称在两者都已知时相乘，否则为未知。

**厄米运算 $\star_\epsilon$。** 设 $a$、$b$ 齐次且满足 $ab = \epsilon\, ba$。当 $\epsilon = \pm 1$ 时有 $\epsilon^{-1} = \epsilon$，于是若 $a^\dagger = a$ 且 $b^\dagger = b$，则 $(ab)^\dagger = ba = \epsilon\, ab$；若 $a^\dagger = a$ 且 $b^\dagger = -b$，则 $(ab)^\dagger = -ba = -\epsilon\, ab$；若 $a^\dagger = -a$ 且 $b^\dagger = -b$，则 $(ab)^\dagger = ba = \epsilon\, ab$。由此得到下表（`herm_product`）：

| $h_1$ | $h_2$ | $\epsilon = +1$ | $\epsilon = -1$ | $\epsilon \notin \{\pm 1\}$ |
| :--- | :--- | :--- | :--- | :--- |
| `Herm` | `Herm` | `Herm` | `AntiHerm` | `Gen` |
| `Herm` | `AntiHerm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `Herm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `AntiHerm` | `Herm` | `AntiHerm` | `Gen` |
| 任一为 `Gen` | 任意 | `Gen` | `Gen` | `Gen` |

这张表成立的前提是 $ab = \epsilon\, ba$ 对所涉及的算符**精确成立**。Pauli 字满足这个前提。正则反对易（CAR）或正则对易（CCR）关系在重叠支撑上不满足（交换后多出收缩项），群 qudit 也不满足。对这些代数，规格要求由正规形计算厄米类，算不出时取 `Gen`；**实现中没有这条回退路径**，因为实现中带非平凡分次的只有 Pauli 代数。

实现（`synth_mul`）与规格存在几处差异。首先，当 $\mathfrak{A}_1 \neq \mathfrak{A}_2$ 时直接报错 `E0101`。若 $\gamma_1$ 或 $\gamma_2$ 为 `Mixed`（非齐次和），结果分次取所有两两乘积的集合，且只有当全部两两配对的 $\epsilon$ 一致时才按上表计算 $h$，否则退回 $h = \mathrm{Gen}$。荷的合成在两边均为 `Single` 时按位置做**按位异或**（`fuse_z2`），有一边为 `Mixed` 时取并集；按位异或仅对融合群为 $\mathbb{Z}_2^k$ 且标签按位编码的理论（例如 $D(\mathbb{Z}_2)$）成立，其余理论的问题见 §8.2（荷的合成）。此外，分级调用 $\circledast$ 时将两个因子的赋值一律取为 $0$，由 §6 可知此时 $\circledast$ 退化为 $\oplus$。

### 5.3 加法 Add 与标量乘法 Scale

$$\frac{\Gamma \vdash a \Rightarrow \tau_1 \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \tau_2 \mathbin{@} \varepsilon_2 \qquad \sigma(\tau_1) \equiv_U \sigma(\tau_2)}{\Gamma \vdash a + b \Rightarrow \tau_1 \sqcup \tau_2 \mathbin{@} \varepsilon_1 \oplus \varepsilon_2}\;(\textsc{Add})$$

**严格指标的等价 $\equiv_U$**（`check_strict_add`）。设 $U \subseteq \mathbb{Z}^4$ 是由 `units` 声明生成的子格（例如 `units ℏ = 1` 加入 $(1, 0, 1, 0)$）。规则同时要求三项条件：量纲之差 $d_1 - d_2 \in U$（实现中用整数 Hermite 标准形判定，不满足报 `E0510`）；$O(3)$ 变换特征 $v_1 = v_2$（不满足报 `E0521`）；若 $t_1$ 与 $t_2$ 都已知则必须有 $t_1 = t_2$，空间反演宇称 $p$ 同理（不满足报 `E0520`）。

**可混指标的合并 $\tau_1 \sqcup \tau_2$**：

| 分量 | 合并方式 |
| :--- | :--- |
| $\gamma$、$q$ | 取并（结果可能是 `Mixed`） |
| $S$ | 取并 |
| $h$ | $h_1 = h_2$ 时保留，否则为 `Gen`。所以 `AntiHerm + AntiHerm` 仍是 `AntiHerm` |
| $f$ | $f_1 = f_2$ 时保留，否则为 `Odd`，表示"可能含奇宇称部分"。对"是否为偶"这个检查是可靠的过近似，但丢失了信息 |
| $t$、$p$ | 两边都已知且相等时保留，否则为未知 |

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Op}[\ldots; h; \ldots; (d, v, t, p); f] \mathbin{@} \varepsilon \qquad c : \mathrm{cls} \in \{\mathbb{R},\ i\mathbb{R},\ \mathbb{C}\}}{\Gamma \vdash c \cdot e \Rightarrow \mathrm{Op}[\ldots; h'; \ldots; (d, v, t', p); f] \mathbin{@} \varepsilon_c \circledast \varepsilon}\;(\textsc{Scale})$$

| $c$ 的类别 | $h'$ | $t'$ |
| :--- | :--- | :--- |
| 实数 | $h$ | $t$ |
| 纯虚数 | 翻转（`Herm` ↔ `AntiHerm`，`Gen` 不变） | 翻转 |
| 一般复数 | `Gen` | 未知 |

### 5.4 对易子 Comm

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; \ldots] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; \ldots] \mathbin{@} \varepsilon_2 \qquad \epsilon(\gamma_1, \gamma_2) = +1}{\Gamma \vdash [a, b] \Rightarrow \mathrm{Zero} \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Comm-Zero})$$

反对易子 $[a, b]_+$ 的规则相同，只是条件换成 $\epsilon = -1$。

在实现（`synth_comm`）中，当 $\gamma$ 为 `Mixed` 时，只有所有两两分次都满足条件才判为 `Zero`——这是一个充分而非必要条件。若判不出 `Zero`，结果类型直接取 $a\,b$ 的类型（即 Mul 的结论）；对齐次分次而言这是正确的，因为 $\epsilon = -1$ 时 $[a, b] = 2ab$。费米子、玻色子、Majorana、自旋 $S$ 或平行费米子表达式之间的声明 `[a, b] = n`、`[a, b]₊ = n` 完全不走这条规则：括号按各代数的定义关系化为正规序，再与声明的右端比较（不符时报 `E0340`）。

### 5.5 哈密顿量声明 T-Ham

`claim H : Hermitian, local` 检查（`check_hermitian_local`）：

$$\frac{\Gamma \vdash H \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; \sigma; f] \mathbin{@} \varepsilon \qquad h = \mathrm{Herm} \qquad f = \mathrm{Even} \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathtt{claim}\ H : \mathrm{Hermitian, local}\ \ \mathsf{ok}}\;(\textsc{T-Ham})$$

三个前提分别对应 `E0301`、`E0305`、`E0303`。$\mathrm{diam}(S)$ 是支撑模板中单胞偏移的最大曼哈顿距离。

这条规则只给出**充分条件**：厄米类的计算会丢失信息（例如 Add 的 `Gen` 回退），所以存在物理上厄米、但被拒绝的哈密顿量。

### 5.6 有限求和 Sum 与 $L$ 无关性

规则的完整表述如下，编译器与之不同之处随后说明：

$$\frac{D = \bigsqcup_{c \in \mathcal{C}} D_c \qquad \forall c \in \mathcal{C}.\ \ \Gamma,\ s : D_c \vdash e \Rightarrow \tau_c \mathbin{@} \varepsilon_c}{\Gamma \vdash \sum_{s \in D} e \Rightarrow \bigsqcup_c \tau_c \mathbin{@} \bigoplus_c \varepsilon_c}\;(\textsc{Sum})$$

其中 $\mathcal{C}$ 是平移等价的**区域类**集合，每个类只在一个符号代表元上推导。

在实现层面，区域类划分（`lattice.rs`）沿开边界方向将距开端小于 $R_{\max}$ 的每一行各自划为一类，其余行统一归入 `BULK`，参考条带高度为 $\max(2R_{\max} + 1, 3)$。不过一般 Sum 规则**并没有**按区域类分别推导：$\sum_{s\in D} e$ 的类型直接取 $e$ 在代表元上的类型，区域类划分只在边界检查（`bdy.rs` 中的守恒量与边界凝聚）以及降低（lowering）阶段使用。至于有限连乘 $\prod$，目前仅对正方格的星 $\{l \ni v\}$ 与面边界 $\{l \in \partial p\}$ 这两种域硬编码，通过 `synth_gen` 与 `synth_mul` 折叠出 4 条边上的乘积。

**$L$ 无关性的确切含义。** 类型中的支撑 $S$ 和分次 $\gamma$ 用"相对代表元的单胞偏移 + 子格标签"表示，从不包含绝对坐标，也不包含 $L$。所以"类型检查的结果与 $L$ 无关"在构造上就成立。而"检查通过的程序对所有 $L \ge L_0$ 在语义上都正确"是定理 1 的内容，**尚未证明**。

### 5.7 选择定则 Sel

规格：

$$\frac{\Gamma \vdash \psi \Rightarrow \mathrm{State}[q_1; \rho_1] \quad \Gamma \vdash O \Rightarrow \mathrm{Op}[\gamma; q; \rho; \ldots] \quad \Gamma \vdash \psi' \Rightarrow \mathrm{State}[q_2; \rho_2] \quad 1 \notin \bar\rho_1 \otimes \rho \otimes \rho_2 \ \lor\ q_1 \neq q \otimes q_2}{\Gamma \vdash \langle \psi | O | \psi' \rangle \Rightarrow \mathrm{Zero} \mathbin{@} \bot}\;(\textsc{Sel})$$

`Sel` 是 `Zero` 的唯一引入规则（`Comm-Zero` 是关于算符的，不是标量）。除法与 `log` 拒绝 `Zero` 类型的参数（`E0530`）。

实现（`synth_select_expectation`、`synth_select_braket`）**并未**采用上述规则。代码中既没有 $\mathrm{State}$ 类型，也没有表示环 $R(G)$ 上的计算；期望值 $\langle O \rangle$ 只要满足以下任一条件就会判为 `Zero`：$O$ 的荷非平凡、$O$ 的不可约表示非平凡、对称群含空间反演且 $O$ 为 $\mathcal{P}$-奇（或属 Polar / PseudoScalar），或者对称群含时间反演且 $O$ 为 $\mathcal{T}$-奇。这里的不可约表示仅以**字符串**记录，平凡表示也只识别 `"1"`、`"A1"` 与 `"A1g"` 三个名字。

### 5.8 微扰展开 Expand 与外推 Est

规格：

$$\frac{\Gamma \vdash H_0 \Leftarrow \{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid \mathrm{Pcut}(v)\} \mathbin{@} \bot \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad \mathrm{val}_{\vec{x}}(V) \ge 1}{\Gamma \vdash \mathrm{expand}_{\mathrm{pCUT}}(H_0; V; I) \Rightarrow \mathrm{Series}_{\vec{x}}[0](\{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid [v, Q] = 0\}) \mathbin{@} \varepsilon \oplus (I, \varnothing, \mathrm{Exact})}\;(\textsc{Expand})$$

$\mathrm{Pcut}(v)$ 的含义：$H_0$ 的各项两两对易、平方为 $1$、系数为整数（保证谱等间距）。

实现（`check_pcut`）依赖精化器给出的标志位（即系数是否被声明为 `positive integer`）来检查“系数为整数”（不满足报 `E0412`），并通过 Pauli 分次的双特征检查“两两对易”（不满足报 `E0413`）。至于“平方为 $1$”，代码**不单独检查**，因为对厄米 Pauli 字而言该性质自动成立；结论中的精化 $[v, Q] = 0$（准粒子数守恒）也因为实现缺少精化类型而**不记录在类型中**。

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Series}_{x}[v](\mathrm{Scalar}[\sigma]) \mathbin{@} (I, E, m)}{\Gamma \vdash \mathrm{estimate}_M(e) \Rightarrow \mathrm{Scalar}[\sigma'] \mathbin{@} (0,\ E \cup \{M\},\ m \vee m_M)}\;(\textsc{Est})$$

`Est` 是唯一把截断分量清零、同时引入认知来源的规则。于是"外推值不再是定理"这一点在类型上可见。

实现（`elaborate_estimate`）：结果为 `Scalar(Real)`，来源集合为 $E \cup \{\mathrm{PadeSpread}(M)\}$。源级数原有的认知分量与新的 Padé 来源取并，不会被覆盖，所以链式外推保留上游来源。截断理想中只投影掉被外推的变量（`Trunc::extrapolate_var`）：多元级数在其余变量上的截断会保留下来，因此只有单变量时第一分量才是 $0$。

**精确等式 ClaimEq。** `claim a = b` 要求两侧的分级都是 $\bot$，否则报 `E0330`。算符等式推迟到正规形阶段判定（`weyl-canonical`）。带误差的比较只能写成 `≈ … within k`。

### 5.9 高层构造与可容许性

规格把 `stack`、`couple`、`gauge`、`dual` 等构造定义为**导出形式**：每个构造 $k(\ldots)$ 有一个展开 $\lfloor k(\ldots) \rfloor$，它是核心项。构造的类型规则是**可容许规则**，不增加可推导的判断。规格还规定 $\mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C}@\theta] <: \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; \ldots]$，其中拓扑序指标只在参数点 $\theta$ 处有效。

$$\frac{\Gamma \vdash M_1 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1; G_1; \mathcal{C}_1 @ \theta_1] \qquad \Gamma \vdash M_2 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_2; G_2; \mathcal{C}_2 @ \theta_2]}{\Gamma \vdash \mathrm{stack}(M_1, M_2) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1 \hat{\otimes} \mathfrak{A}_2; G_1 \times G_2; \mathcal{C}_1 \boxtimes \mathcal{C}_2 @ (\theta_1, \theta_2)]}\;(\textsc{Stack})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad K = \mathrm{Stab}_G(V) \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathrm{couple}(M; V) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; K; \mathcal{C} @ (\theta, V = 0)] \mathbin{@} \varepsilon}\;(\textsc{Couple})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad N \trianglelefteq G\ \text{on-site} \qquad [\omega_M]\big|_N = 1 \in H^{d+1}(N, U(1))}{\Gamma \vdash \mathrm{gauge}_N(M) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A} \otimes \mathrm{Qudit}\langle N \rangle_{\mathrm{edges}}; G/N \times \widehat{N}^{(d-2)}; (\mathcal{C} /\!/ N) @ \theta]}\;(\textsc{Gauge})$$

实现（`combinators.rs`，`expand_model.rs`）：`rule_stack`、`rule_couple`、`rule_gauge`、`rule_dual` 已实现阿贝尔情形。可容许性**不是证明出来的，而是每次运行时检查**：`check_admissible` 把构造的类型擦除为 `OpTy`，与展开式的类型比较，不一致即报内部错误 `E0001`。比较的分量是 $h$、$f$、$\mathfrak{A}$、$\sigma$、$\gamma$；**$q$ 与 $S$ 不在比较范围内。**

## 6. 误差分级

**定义。** 分级集合为

$$\mathbb{E} = \mathcal{I} \times \mathcal{P}_{\mathrm{fin}}(\mathrm{Src}) \times \mathcal{M},$$

其中三个分量各司其职：$\mathcal{I}$ 是固定变量集 $\vec{x}$ 上的单项式理想（截断余项），在 `Trunc` 中以 Dickson 基（极小生成元反链）唯一表示；$\mathrm{Src}$ 为认知来源标签（`EpiSource`），包含 `PadeSpread`、`TruncationAt`、`MonteCarlo`、`NeuralPotential`、`ScalingLimit` 与 `External` 六种；$\mathcal{M}$ 则是传播方法（`EpiMethod`），构成全序 $\mathrm{Exact} < \mathrm{JointEnsemble} < \mathrm{LinearizedDelta} < \mathrm{ConservativeBound}$——因此分级是三元组，而不是非正式记号 $(I, E)$ 所暗示的二元组。

在核心值类型上，`weyl-types` 已将 `Op` 与 `Model` 收拢为哈密顿语境 `Ty::Ham(HamTy)`，使 `Scalar`、`Series`、`Zero` 成为跨语境顶层类型，并列提供协变微扰 `Ty::Cov(CovTy)`、一等态与精化态集合 `Ty::State(StateTy)` / `Ty::States(StateTy)`（支持 `StateTy::refines` 子类型关系）、态上泛函 `Ty::Functional(FunctionalTy)` 以及理论态射的陪域 `Ty::Theory(TheoryTy)`。严格指标已升级为签名注册的开放指标表 `IndexRegistry` 与广义量纲 $\mathbb{Z}^k \oplus \mathbb{Q}\cdot\varepsilon$（`RatExp`）。理论态射（`Fourier`、`Gauge`、`Dual`、`SchriefferWolff`、`ScalingLimit`）通过统一的 `TheoryMorphism::error_contract` 传播输入误差等级，其中 `scaling_limit` 若无 Lean 证明则引入 `Epi{ScalingLimit}`。

**序与运算**（`err.rs`）：

$$(I, E, m) \sqsubseteq (J, F, n) \iff I \subseteq J \ \wedge\ E \subseteq F \ \wedge\ m \le n$$

$$(I, E, m) \oplus (J, F, n) = \big(I + J,\ E \cup F,\ \mu\big), \qquad \mu = \begin{cases} \mathrm{Exact} & E \cup F = \varnothing \\ \max(m, n) & \text{否则} \end{cases}$$

$$(I, E, m) \circledast_{v_a, v_b} (J, F, n) = \big(I \cdot \langle \vec{x}^{v_b} \rangle + J \cdot \langle \vec{x}^{v_a} \rangle + I J,\ E \cup F,\ \mu\big)$$

其中 $v_a$、$v_b$ 是两个因子的赋值下界，$\bot = (0, \varnothing, \mathrm{Exact})$。约定：若某个因子是精确零（分级为 $\bot$ 且值恒为 $0$），则乘积分级为 $\bot$。

上述定义具备若干可直接验证的代数性质。首先，$(\mathcal{I}, \subseteq)$ 是以 $I + J$ 为并、$I \cap J$ 为交的分配格；实现中的单元测试 `trunc_monomial_ideal_lattice_axioms` 检查了交换律、结合律、吸收律与分配律（这只是测试而非形式证明，但本身都是标准代数事实）。其次，$\oplus$ 恰好是 $\sqsubseteq$ 上的并运算，以 $\bot$ 为单位元。第三，当 $v_a = v_b = 0$ 时，$\langle \vec{x}^0 \rangle = \langle 1 \rangle$ 为整个环且 $IJ \subseteq I$，于是 $\circledast$ 的截断分量退化为 $I + J$，整体退化为 $\oplus$。最后，由于理想的加法与乘法对包含单调、集合并 $\cup$ 与 $\max$ 亦单调，$\oplus$ 与 $\circledast$ 对 $\sqsubseteq$ 均保持单调。

**$\circledast$ 依赖赋值，这是本系统与普通分级效应的区别：** 分级的合成由类型中的指标 $v$（`Series[v]`）参数化。不过在当前实现中，`synth_mul`、`synth_scale` 和精化器调用 $\circledast$ 时赋值一律取 $0$，所以由上述退化性质，**乘法目前实际按 $\oplus$ 传播截断**。这在保守的方向上是安全的，但比规格粗。

认知分量的数值（方差、集成样本）不属于类型，只在运行时携带（`RuntimeUncertainty`），也不参与类型驻留与哈希。

## 7. 命题判定的三个层级

$\lambda_{\mathrm{Weyl}}$ 将类型（只能表达约束 $\varphi$）与命题 $P$（`claim` 中写出的任意陈述）严格区分，判定 `Γ ⊢ P ok` 时按三个层级依次尝试。第一级处理类型层的约束，涵盖厄米类、费米子宇称、局域性、严格指标、pCUT 前提、`E0330` / `E0331` 以及阿贝尔理论中 Lagrangian 子群的有界枚举，由 `weyl-types` 直接计算。第二级处理 Exact 层的闭等式或有限实例：不含量词的算符等式交由 `weyl-canonical` 的正规形判定，有限群上的命题则以穷举判定。第三级面向带 `for all` 的全称命题，交给 `weyl-lean` 生成 Lean 4 证明义务并由 Lean 内核检查（见 [Lean 定理证明](./lean-proving)）。

每一级只在自己的范围内作答。`E0301` 这类第一级诊断表示该性质无法从推导出的类型得出（例如 Add 之后厄米类为 `Gen`），并非找到了反例。第二级对命题所列的实例精确成立，第三级覆盖定理的全部实例。

第 3 级证明的是关于**物理对象**的命题，例如群上同调或带状算符的恒等式，**不是**关于类型系统本身的命题。

## 8. 元理论

### 8.1 陈述与状态

**指称。** 记 $\llbracket \tau \rrbracket_L$ 为类型在尺寸 $L$ 的格点上的指称。具体而言，$\llbracket \mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S; \sigma; f] \rrbracket_L$ 定义为 $\mathfrak{A}(\Lambda_L)$ 中同时满足如下条件的元素集合：分次属于 $\gamma$、荷属于 $q$、按 $\rho$ 变换、属于厄米类 $h$、支撑含于 $S$ 的平移像、严格指标为 $\sigma$ 且费米子宇称为 $f$。带分级的类型 $\llbracket \tau \mathbin{@} (I, E, m) \rrbracket_L$ 则表示所有满足以下要求的二元组（真值，算出的值）：两者之差落入 $I$ 生成的形式级数理想，且算出的值仅依赖 $E$ 中的认知来源。

在这个指称下，演算的设计目标是满足以下陈述。它们目前只有证明思路，没有完成的证明，本页把它们称为**猜想**。

| 编号 | 陈述 | 状态 | 已有的证据 |
| :--- | :--- | :--- | :--- |
| 猜想 1（对 $L$ 一致的可靠性） | 若 $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ 且环境 $\eta$ 满足 $\Gamma$，则存在只依赖程序的 $L_0$，使得对所有 $L \ge L_0$ 有 $\llbracket e \rrbracket_{\eta, L} \in \llbracket \tau \mathbin{@} \varepsilon \rrbracket_L$ | **未证明**；且当前实现**已知不满足**（§8.2） | 单元测试，例如 $\sigma^x \sigma^z$ 被判为反厄米 |
| 猜想 2（重写保持） | 若 $e \mapsto e'$ 是内核的一步重写，且 $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$，则 $\Gamma \vdash e' \Leftarrow \tau \mathbin{@} \varepsilon$ | **未证明** | e-graph 核验器对**每一次**重写在运行时检查"正规形之差为零"并复核类型标签（[E-Graph 重写](./egraph-rewriting)）。这是运行时检查，不是定理 |
| 猜想 3（全性） | 良类型闭程序的求值要么得到带分级的值，要么停在显式的运行时门处 | **未证明**，但由 §3.2 的结构性事实，可以预期证明是直接的 | — |
| 猜想 4（可判定性与复杂度） | 类型检查可判定，代价对程序规模为多项式且与 $L$ 无关；某些片段存在主类型 | **可判定**对实现成立：每条规则都是有限计算，没有不动点迭代。**多项式界未证明。** 主类型问题在实现中不出现，因为没有指标变量 | — |
| 猜想 5（Exact 无干扰） | 若 $\Gamma \vdash e \Rightarrow \tau \mathbin{@} (I, \varnothing, \mathrm{Exact})$，则 $e$ 的值不依赖任何认知来源 | **核心片段已在 Lean 中证明**：`WeylLib.Metatheory.exact_noninterference` 覆盖精确常数、认知输入、$+$、$\times$、$\div$ 与 `Est`。完整判断仍**未证明**。 | `epiOf e = [] → eval o₁ e = eval o₂ e` |
| 猜想 6（可容许性） | 高层构造的类型等于其展开式类型的擦除 | **未证明**；实现中做运行时部分检查（§5.9） | `check_admissible` |

**Lean 形式化的状态。** `weyl/lean/WeylLib/Metatheory.lean`（无 `sorry`、无 `native_decide`，只用标准公理）对个别规则的**简化模型**证明了三条命题。它们证明的是规则的重述，不是完整的类型判断，与 Rust 实现之间也没有机械化的对应：

1. `exact_noninterference`（猜想 5 的片段）。表达式为 `CoreExpr`（整数常数、认知输入、`add`/`mul`/`div`、`est`），综合出的来源列表为 `epiOf`，预言机把每个来源映射为一个值。若 `epiOf e = []`，则在任意两个预言机下 `eval` 的结果相同。`est s e` 记录 `s :: epiOf e`，对应上文 $E \cup \{M\}$ 的修复。
2. `no_parity_laundering` 与 `complex_scale_breaks_t_invariance`，针对 `check_strict_add` 的宇称表。`even` 与未标注（`none`）算符相加，不能把结果洗成 `none`、从而放行之后的 `odd`。一般复标量缩放给出 `mixed`，含 $\mathcal{T}$ 的对称性会拒绝它。
3. `herm_mul_sound`，针对 T-Mul 的厄米性表（`herm_product`）。若 $A^\dagger = s_1 A$、$B^\dagger = s_2 B$ 且 $AB = \epsilon BA$，则表给出的结果符号为 $s_1 s_2 \epsilon$。

指标理论的代数律、猜想 1 的 Pauli 片段与 Sel 仍在**计划**中。其余 `WeylLib` 文件（`Boundary`、`DoubleCoset`、`Duality`、`Gauge`、`Modular`、`Ribbon`/`RibbonDefs`、`Scaling`、`Twisted`、`Topo`）是关于物理模型与标度极限的引理，以及定理参数用的抽象载体。

### 8.2 当前实现中已知的偏差

此前代码审查定位的费米子对易判零（模式生成元不再按 Pauli 双特征判零）与阿贝尔荷融合（`synth_mul` 改用 `ChargeSet::fuse_pairwise` 按理论融合而非按位异或）两处偏差均已修复并由回归测试固定。`Est` 丢失来源的偏差也已修复，现在按 $E \cup \{M\}$ 取并（§5.8）。仍残留两处偏差，分别在选择定则和可容许性检查。其一，一般表示选择定则中的不可约表示标签仍存在按名比较的路径（§5.7）；自旋群与点群 $k$ 空间谐波则已按特征标表与群平均精确判定。其二，可容许性检查只比对 $h$、$f$、$\mathfrak{A}$、$\sigma$ 与 $\gamma$，未涵盖 $q$ 与 $S$（§5.9）。

### 8.3 不声称的性质

$\lambda_{\mathrm{Weyl}}$ 明确不声称四项性质。一是完备性：物理上正确但被类型检查器拒绝的程序始终存在（例如厄米性在 Add 中退化为 `Gen`）。二是相的正确性：拓扑序与凝聚类型只在声明的固定点 $\theta$ 处成立，离开固定点并不自动继承。三是级数收敛：$+\,O(x^n)$ 仅是形式级数层面的陈述，不蕴含级数收敛。四是认知数值的准确度：类型只保证来源被如实记录，并不保证 $\sigma$ 的数值大小本身可信。

## 9. 示例推导

以环面码边界上的微扰项 $V = -x \sum_i \sigma^x_{d_i} \sigma^z_{d_i}$ 为例。首先由 Gen 规则，$\sigma^x_{d_i}$ 与 $\sigma^z_{d_i}$ 的厄米类都是 `Herm`，支撑均为 $\{d_i\}$；两者在 $d_i$ 上的 Pauli 分次分别为 $X$ 与 $Z$，辛内积为 $1$，因而 $\epsilon = -1$。接着由 Mul 及其厄米表推出 $\mathrm{Herm} \star_{-1} \mathrm{Herm} = \mathrm{AntiHerm}$。由于标量系数 $-x$ 是实数，Scale 规则保持 $h$ 不变，仍为 `AntiHerm`；再由 Sum 规则，求和的类型等于被加项的类型。随后通过 Add 规则与哈密顿量其余各项相加时，若其他项的 $h$ 不同则结果为 `Gen`，若其余各项亦为 `AntiHerm` 则结果仍为 `AntiHerm`——无论哪种情况都不是 `Herm`。最终在 T-Ham 规则处，`claim H : Hermitian, local` 因不满足前提 $h = \mathrm{Herm}$ 而触发诊断 `E0301`：

```text
error[E0301]: `H` is claimed Hermitian but inferred as anti-Hermitian
   = reasoning (T-Ham): hermiticity synthesis yielded `anti-Hermitian`
     (note: product of anticommuting Hermitian generators is anti-Hermitian under T-Mul)
   = help: ensure every term is Hermitian (e.g. multiply anticommuting Pauli products by i
           or replace σˣ σᶻ with -i σʸ)
```

其中从 Gen、Mul 到 T-Ham 的推导链对应 `weyl-types` 的单元测试 `type_rules_hermiticity_and_pcut_diagnostics`。

## 10. 诊断码目录

| 诊断码 | 规则 | 含义 |
| :--- | :--- | :--- |
| `E0101` | Mul、Add、Comm、T-Ham | 运算对象不是算符，或代数不一致 |
| `E0201` | 指标仿射归约 | 指标越过开边界，或模板与自身重叠 |
| `E0301` | T-Ham | 声明为厄米但推出的厄米类不是 `Herm` |
| `E0303` | T-Ham | 支撑直径超过 $R_{\max}$ |
| `E0305` | T-Ham | 含费米子奇宇称项，或 $\mathbb{Z}_N$ 平行费米子荷非零（或无法判定）的项 |
| `E0330` | ClaimEq | 非 Exact 的值出现在精确等式中 |
| `E0331` | `require` | 截断阶数不足，或缺少所需的认知分量 |
| `E0412` | T-Pcut | 系数不是整数，无法保证谱等间距 |
| `E0413` | T-Pcut | $H_0$ 的项不两两对易 |
| `E0510` | Add、原语 | 量纲不符（模去 `units` 关系） |
| `E0520` | Add、T-Sym | $\mathcal{T}$ / $\mathcal{P}$ 宇称不符，或项破坏声明的对称性 |
| `E0521` | Add、原语 | $O(3)$ 特征不符（极矢量与轴矢量等） |
| `E0530` | 除法、`log` | 参数的类型是 `Zero` |
| `E0001` | 可容许性检查 | 内部错误：高层构造的类型与其展开式不一致 |

下面各检查阶段的复杂度是**设计估计**，没有经过证明，也没有系统地测量。

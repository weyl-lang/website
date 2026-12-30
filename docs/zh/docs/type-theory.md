---
title: 类型系统与核心类型论 λ_Weyl
description: λ_Weyl 的定位、签名、语法、类型规则与误差分级，编译器比规则检查得少的地方，以及在 Lean 中证明的元理论。
group: 编程语言与形式化
subgroup: 类型系统
order: 13
---

本页定义 Weyl 的核心类型系统 $\lambda_{\mathrm{Weyl}}$。规则实现于 `weyl/crates/weyl-types`（规则与类型表示）和 `weyl/crates/weyl-hir`（调用规则的精化器）。编译器比规则检查得少的地方，在该规则下写明。编译器没有实现的部分带有 <Badge type="warning" text="设计稿" /> 徽章。

## 1. 定位

$\lambda_{\mathrm{Weyl}}$ 是一个**一阶**类型系统，带有**指标类型**、少量**可判定的精化类**，以及附在类型判断上的**误差分级**。它的项是格点算符代数中的表达式。

| 说法 | 是否成立 | 理由 |
| :--- | :--- | :--- |
| 它是带类型的 λ 演算 | 否 | 没有 λ 抽象、一等函数和 β 归约；"λ" 只是名字 |
| 它是依赖类型论 | 仅在 Dependent ML 的意义下 | 类型只依赖指标，不依赖项，也没有基于归约的定义等价 |
| 它是分级单子 | 否 | 没有 `return` / `bind` 项；分级附在判断 $e \Rightarrow \tau \mathbin{@} \varepsilon$ 上 |
| 它是证明助手 | 否 | 全称量化的命题交给 Lean（§7） |

它借用了 Kennedy 单位类型中以 $\mathbb{Z}^4$ 为指标的量纲、Dependent ML 中指标层与项层的分离，以及双向类型检查中综合与检查的区分。实现中没有指标变量、没有一般的精化类型，检查模式只在 `claim` 处以"先综合再比较"出现。

## 2. 签名 $\Sigma$

签名是由 `given` 与 `units` 声明构成的固定上下文，规则中不显式写出。它包括：

- 格点 $\Lambda$：原胞、子格（`d`、`h`、`u` 等）、拓扑（`Cylinder`、`Torus`、`Plane`）与开端终止方式（`weyl-hir/src/lattice.rs`）；
- 算符代数 $\mathfrak{A}$：生成元、分次与对易双特征 $\epsilon : \Gamma \times \Gamma \to U(1)$。Pauli 字由 $\mathbb{F}_2^{2n}$ 上的双特征定型；费米子、玻色子、Majorana、自旋 $S$ 与 $\mathbb{Z}_N$ 平行费米子由精确正规序定型（§5.1、§5.4）；
- 拓扑理论 $\mathcal{C}$：任意子标签与融合规则；
- 对称群 $G$ 与自然单位关系（`units ℏ = 1` 等）。自旋群 `[R_spin ‖ R_space]` 是显式的有限群（[自旋电子学](./spintronics)）。

$\Sigma$ 的良构性（ε 是双特征、五边形与六边形方程成立等）由 `weyl-topo` 等 crate 中的数据校验检查，没有单一的判断。

## 3. 语法

### 3.1 规格语法

```text
index sorts  κ ::= Dim | Vec | Par | Grade(𝔄) | Charge(𝒞) | Rep(G) | Herm | Supp(Λ) | Val | FPar
indices      i ::= α | c | i · i | i⁻¹ | i ⊔ i | i ⊗ i | supp(i)
constraints  φ ::= i = i | i ≤ i | 1 ∉ i | φ ∧ φ | ∀α:κ. φ
grades       ε ::= (I, E, m)                       -- §6

types        τ ::= Scalar[σ]
                 | Op_𝔄[γ; q; ρ; h; S; σ; f]
                 | State[q; ρ]
                 | Series_x⃗[v](τ)
                 | Zero
                 | {v : τ | φ}
                 | Π α:κ. τ
                 | Model[Λ; 𝔄; G; 𝒞@θ]              -- §5.9

terms        e ::= x | n | c
                 | g_s                             -- 格点 s 上的生成元 g
                 | e e | e + e | e − e | c · e | e†
                 | [e, e] | [e, e]₊
                 | Σ_{s ∈ D} e | ∏_{s ∈ D} e        -- D 为有限格点域
                 | ⟨ψ| e |ψ′⟩
                 | f(e, …, e)                      -- 饱和调用原语（cos、exp、log 等）
                 | expand_M(e; e; I) | estimate_M(e)
                 | Λα. e | e[i]

declarations d ::= units … | given x : τ | define x ≔ e | claim P | require … | expand … | estimate …
```

$\sigma = (d, v, t, p)$ 是**严格指标**：量纲 $d \in \mathbb{Z}^4$（能量、长度、时间、电荷）、$O(3)$ 特征 $v \in \{\mathrm{Scalar}, \mathrm{Polar}, \mathrm{Axial}, \mathrm{PseudoScalar}\}$，以及时间反演与空间反演宇称 $t$、$p$（`Even`、`Odd` 或未知）。$f \in \mathbb{Z}_2$ 是费米子宇称。

语法中没有函数类型：`cos`、`exp` 是只能饱和调用的一阶原语。仅有的绑定子是有限格点域上的 $\Sigma_{s\in D}$、$\prod_{s\in D}$ 和指标上的 $\Lambda\alpha$（<Badge type="warning" text="设计稿" />）。因此没有递归，`define` 只是给表达式命名，类型相等就是指标相等，从不需要对项求值。

### 3.2 实现中的表示

取自 `weyl-types/src/ty.rs` 与 `reps.rs`，有简化：

```rust
pub enum Ty {
    Scalar(ScalarTy),
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Zero(ZeroOf),
    Ham(HamTy),               // Op(OpTyId) | Model(Box<ModelTy>)
    Cov(CovTy),               // Amplitude | LoopIntegral | IbpRelation
    State(StateTy),           // 可观测量代数上的态 ω
    States(StateTy),          // 态的集合，如矩锥
    Functional(FunctionalTy), // 由态给出的值
    Theory(TheoryTy),
}

pub struct OpTy { pub alg: AlgId, pub supp: SuppTemplate, pub herm: Herm, pub reps: Reps }

pub struct Reps {
    pub pauli: GradeSet,          // γ
    pub factors: AlgFactors,      // 出现了哪些代数族
    pub parity: ParitySet,        // f
    pub anyon: ChargeSet,         // q
    pub spacetime: StrictIndices, // σ
}

pub struct Typed { pub ty: Ty, pub err: Err }   // τ @ ε
```

`TypeInterner` 对 `OpTy` 做哈希合并，比较算符类型只需比较一个整数。严格指标存放在由签名注册的开放指标表（`IndexRegistry`）中，量纲取值于 $\mathbb{Z}^k \oplus \mathbb{Q}\cdot\varepsilon$（`RatExp`）。

实现比语法窄的地方：

| 组分 | 实现 |
| :--- | :--- |
| $\mathrm{Op}$ 中的 $\rho$ | 不是 `OpTy` 的字段；表示声明另行由特征标表精确判定（§5.7） |
| $\mathrm{Scalar}[\sigma]$ | 标量的严格指标由精化器跟踪（`weyl-hir/src/elaborate/strict.rs`） |
| $\{v : \tau \mid \varphi\}$ | 固定字段，如 `herm`；`States` 精化 `State`（`StateTy::refines`） |
| $\Pi\,\alpha{:}\kappa.\,\tau$、$\Lambda\alpha.\,e$、$e[i]$ | 没有：所有指标都是具体的 |

## 4. 判断

| 判断 | 读法 | 实现 |
| :--- | :--- | :--- |
| $\Delta; \Phi \models \varphi$ | 约束成立 | 所有约束都是闭的，直接计算判定 |
| $\varepsilon \sqsubseteq \varepsilon'$ | 分级序 | `Err::leq` |
| $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ | 综合 | `synth_*` 函数 |
| $\Gamma \vdash e \Leftarrow \tau \mathbin{@} \varepsilon$ | 检查 | 只在 `claim` 处，以先综合再比较实现（`check_*`） |
| $\Gamma \vdash P\ \mathsf{ok}$ | 命题成立 | §7 |

$\Delta$（指标变量）与 $\Phi$（约束假设）在实现中为空，下文省略。

## 5. 类型规则

$\oplus$、$\circledast$ 是分级的加法与乘法，$\bot$ 即 Exact（§6）。所有规则都是语法导向的：每种项形式只有一条综合规则。

### 5.1 生成元 Gen

$$\frac{(g : \mathrm{Gen}_{\mathfrak{A}}(\gamma_g, q_g, h_g, f_g)) \in \Sigma \qquad s \in \mathrm{Site}(\Lambda)}{\Gamma \vdash g_s \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_g@s;\ q_g@s;\ \rho_g;\ h_g;\ \{s\};\ \sigma_0;\ f_g] \mathbin{@} \bot}\;(\textsc{Gen})$$

$\sigma_0$ 表示无量纲、$O(3)$ 标量、宇称未知。

Pauli 生成元 $\sigma^{x,y,z}_s$ 得到单格点 Pauli 分次、$h = \mathrm{Herm}$、$f = \mathrm{Even}$ 以及签名给出的荷（`synth_gen`）。模生成元得到恒等 Pauli 分次（`synth_fermion_gen`）：

| 生成元 | $f$ | $h$ |
| :--- | :--- | :--- |
| 费米子 $c_s$、$c^\dagger_s$ | Odd | `Gen` |
| 玻色子 `a` | Even | `Gen` |
| Majorana `γ` | Odd | `Herm` |
| 自旋 `Sˣ`、`Sʸ`、`Sᶻ` | Even | `Herm` |
| 自旋 `S⁺`、`S⁻`，平行费米子 `χ` | Even | `Gen` |

`spin-S` 场的分量（包括 `spin-½` 场的 Pauli 分量）带有轴矢量、$\mathcal{T}$ 奇的严格指标。在含时间反演的群下，带升降分量的算符与其精确像 $\Theta X \Theta^{-1}$ 比较（$S^\pm \mapsto -S^\mp$，系数取共轭，$\mathcal{T}$ 奇耦合变号）；像不同，或在预算内算不出，即 `E0520`。

对由模构成的每个表达式，精化器还在 CAR ⊗ CCR ⊗ SU(2) ⊗ 平行费米子中计算精确的正规序多项式，系数属于 $\mathbb{Q}(\zeta_{\mathrm{lcm}(N,4)})$，符号实耦合作为对易的未定元。`define` 的厄米类与宇称取自这一正规形。

### 5.2 乘法 Mul

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; q_1; \rho_1; h_1; S_1; \sigma_1; f_1] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; q_2; \rho_2; h_2; S_2; \sigma_2; f_2] \mathbin{@} \varepsilon_2}{\Gamma \vdash a\,b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1 \gamma_2;\ q_1 \otimes q_2;\ \rho_1 \otimes \rho_2;\ h_1 \star_{\epsilon(\gamma_1,\gamma_2)} h_2;\ S_1 \cup S_2;\ \sigma_1 \cdot \sigma_2;\ f_1 + f_2] \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Mul})$$

$\sigma_1 \cdot \sigma_2$ 把量纲相加、$O(3)$ 特征相乘，宇称在两者都已知时相乘。

若 $ab = \epsilon\, ba$ 精确成立且 $\epsilon = \pm 1$，则 $(ab)^\dagger = \pm\epsilon\, ab$，$a$、$b$ 厄米类相同时取 $+$。由此得到 `herm_product`：

| $h_1$ | $h_2$ | $\epsilon = +1$ | $\epsilon = -1$ | 其他 |
| :--- | :--- | :--- | :--- | :--- |
| `Herm` | `Herm` | `Herm` | `AntiHerm` | `Gen` |
| `Herm` | `AntiHerm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `AntiHerm` | `Herm` | `AntiHerm` | `Gen` |
| `Gen` | 任意 | `Gen` | `Gen` | `Gen` |

这张表要求 $ab = \epsilon\, ba$ 精确成立。Pauli 字满足；支撑重叠时的 CAR、CCR 关系以及群 qudit 不满足，所以两个因子都含模、或任一因子含群 qudit 时，`synth_mul` 给出 `Gen`。Pauli 因子与所有模因子对易，所以 Pauli 乘模仍用此表。`Mixed` 分次（非齐次和）只有在两两 $\epsilon$ 全部一致时才查表。

不同代数的算符相乘以 `E0101` 拒绝。荷在声明的理论中融合（`ChargeSet::fuse_pairwise`）：每个分支与每个分支、在每个通道中融合。此规则调用 $\circledast$ 时赋值取 $0$，由 §6 它退化为 $\oplus$。

### 5.3 加法 Add 与标量乘法 Scale

$$\frac{\Gamma \vdash a \Rightarrow \tau_1 \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \tau_2 \mathbin{@} \varepsilon_2 \qquad \sigma(\tau_1) \equiv_U \sigma(\tau_2)}{\Gamma \vdash a + b \Rightarrow \tau_1 \sqcup \tau_2 \mathbin{@} \varepsilon_1 \oplus \varepsilon_2}\;(\textsc{Add})$$

$\equiv_U$（`check_strict_add`）：设 $U \subseteq \mathbb{Z}^4$ 为 `units` 关系生成的子格（`units ℏ = 1` 加入 $(1, 0, 1, 0)$），要求 $d_1 - d_2 \in U$（整数 Hermite 标准形；`E0510`）、$v_1 = v_2$（`E0521`），且两边都已知的 $t$、$p$ 相等（`E0520`）。

合并 $\tau_1 \sqcup \tau_2$ 对 $\gamma$、$q$、$S$ 取并；$h$、$f$、$t$、$p$ 一致时保留，否则分别得到 `Gen`、`Odd`（"可能含奇部分"）与未知宇称。

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Op}[\ldots; h; \ldots; (d, v, t, p); f] \mathbin{@} \varepsilon \qquad c : \mathrm{cls} \in \{\mathbb{R},\ i\mathbb{R},\ \mathbb{C}\}}{\Gamma \vdash c \cdot e \Rightarrow \mathrm{Op}[\ldots; h'; \ldots; (d, v, t', p); f] \mathbin{@} \varepsilon_c \circledast \varepsilon}\;(\textsc{Scale})$$

实数 $c$ 保持 $h$ 与 $t$；纯虚数 $c$ 交换 `Herm` 与 `AntiHerm` 并翻转 $t$；一般复数 $c$ 给出 `Gen` 与未知的 $t$。

### 5.4 对易子 Comm

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; \ldots] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; \ldots] \mathbin{@} \varepsilon_2 \qquad \epsilon(\gamma_1, \gamma_2) = +1}{\Gamma \vdash [a, b] \Rightarrow \mathrm{Zero} \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Comm-Zero})$$

反对易子 $[a, b]_+$ 的规则相同，条件换成 $\epsilon = -1$。对 `Mixed` 分次，`synth_comm` 要求每一对都满足条件，这是充分条件。否则括号取 $ab$ 的类型。模表达式之间的声明 `[a, b] = n`、`[a, b]₊ = n` 改在正规形中判定（不符时为 `E0340`）。

### 5.5 哈密顿量声明 T-Ham

$$\frac{\Gamma \vdash H \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; \sigma; f] \mathbin{@} \varepsilon \qquad h = \mathrm{Herm} \qquad f = \mathrm{Even} \qquad Q_{\mathrm{para}}(H) = 0 \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathtt{claim}\ H : \mathrm{Hamiltonian, local}\ \ \mathsf{ok}}\;(\textsc{T-Ham})$$

`check_operator_properties` 按声明检查算符。单独声明 `Hermitian` 只要求自伴（`E0301`）。`Hamiltonian` 还要求费米子宇称为偶，且前端能确认平行费米子的总荷为零（`E0305`）。`local` 也要求偶宇称和荷中性，并将支撑直径限制在 4 以内（`E0303`）。

支撑直径是任意两个支撑格点之间距离的最大值。对有限簇上的具体格点，编译器按晶格几何和边界条件计算最短距离。例如，十格点开链上格点 1 和 10 相距 9，在环上只相距 1。对符号原胞偏移，编译器使用曼哈顿距离，有限环上的位移按周期折回。

### 5.6 有限求和 Sum 与 $L$ 无关性

$$\frac{D = \bigsqcup_{c \in \mathcal{C}} D_c \qquad \forall c \in \mathcal{C}.\ \ \Gamma,\ s : D_c \vdash e \Rightarrow \tau_c \mathbin{@} \varepsilon_c}{\Gamma \vdash \sum_{s \in D} e \Rightarrow \bigsqcup_c \tau_c \mathbin{@} \bigoplus_c \varepsilon_c}\;(\textsc{Sum})$$

$\mathcal{C}$ 是平移等价的**区域类**集合，由 `lattice.rs` 构造：沿开方向，离端点不到 $R_{\max}$ 的每一行自成一类，其余行合为 `BULK`，得到高度为 $\max(2R_{\max} + 1, 3)$ 的参考条带。通用的 Sum 只在代表元上为 $e$ 定型一次；区域类由边界检查（`bdy.rs`）和下降使用。$\prod$ 只定义在正方晶格的星 $\{l \ni v\}$ 与方块边界 $\{l \in \partial p\}$ 上，对四条边折叠 `synth_gen` 与 `synth_mul`。

支撑与分次存为"相对代表元的原胞偏移 + 子格标签"，从不含绝对坐标，所以类型检查的结果与 $L$ 无关。算符定型对超过某个下限的每个 $L$ 都可靠，这一点对规则的模型已经证明（§8）。

### 5.7 选择定则 Sel

$$\frac{\Gamma \vdash O \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; (d, v, t, p); f] \qquad G \text{ 对模型 } H \text{ 已验证} \qquad 1 \notin q \ \lor\ (\mathcal{P} \in G \wedge \mathcal{P}\text{-odd}(v, p)) \ \lor\ (\mathcal{T} \in G \wedge h = \mathrm{Herm} \wedge t = \mathrm{Odd})}{\Gamma \vdash \langle O \rangle \Rightarrow \mathrm{Zero} \mathbin{@} \bot}\;(\textsc{Sel})$$

`Sel` 是唯一引入标量 `Zero` 的规则。除法与 `log` 拒绝 `Zero` 参数（`E0530`）。

$\langle O \rangle$ 是模型哈密顿量平衡态中的期望值，或在声明为 $G$ 不变的态中的 $\langle \psi | O | \psi \rangle$。$p$ 为 `Odd`，或 $v$ 为 `Polar`、`PseudoScalar` 时，$\mathcal{P}\text{-odd}(v, p)$ 成立。超选择（$1 \notin q$：纯费米子奇，或没有含真空的融合通道）在任何态中都禁止该期望值，与态的对称性无关。只有对模型哈密顿量验证过的对称性才计入（`synth_select_expectation_with_herm`）；由其他算符的对称性得出的零，在模型确定后报告（`E0530`）。不同态之间的矩阵元 $\langle \psi | O | \psi' \rangle$ 的类型为 `Complex`，从不化为 `Zero`。

对格点调和函数 $\Delta(k)$ 的声明 `Δ : ρ of G` 与 `Δ : ρ at k₀ of G` 被精确判定：`RepTy` 是 $G$ 的不可约表示上的重数向量，经 `weyl-topo` 构造的特征标表算出（`check_irrep_claim`，`E0520`）。

### 5.8 微扰展开 Expand 与外推 Est

$$\frac{\Gamma \vdash H_0 \Leftarrow \{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid \mathrm{Pcut}(v)\} \mathbin{@} \bot \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad \mathrm{val}_{\vec{x}}(V) \ge 1}{\Gamma \vdash \mathrm{expand}_{\mathrm{pCUT}}(H_0; V; I) \Rightarrow \mathrm{Series}_{\vec{x}}[0](\{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid [v, Q] = 0\}) \mathbin{@} \varepsilon \oplus (I, \varnothing, \mathrm{Exact})}\;(\textsc{Expand})$$

$\mathrm{Pcut}(v)$：$H_0$ 的各项两两对易、平方为 $1$、系数为整数，因而谱等间距。`check_pcut` 检查整数系数（`E0412`，依据 `positive integer` 声明）和两两对易（`E0413`）；厄米 Pauli 字的平方自然为 $1$。精化 $[v, Q] = 0$ 不记录在类型中。

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Series}_{x}[v](\mathrm{Scalar}[\sigma]) \mathbin{@} (I, E, m)}{\Gamma \vdash \mathrm{estimate}_M(e) \Rightarrow \mathrm{Scalar}[\sigma'] \mathbin{@} (0,\ E \cup \{M\},\ m \vee m_M)}\;(\textsc{Est})$$

`Est` 是唯一清除截断并加入认知来源的规则，于是外推值不再是定理这一点在类型上可见。`elaborate_estimate` 返回 `Scalar(Real)`，来源为 $E \cup \{\mathrm{PadeSpread}(M)\}$，保留上游来源。只有被外推的变量离开截断理想（`Trunc::extrapolate_var`）；多元级数中其他变量的截断保留。

**ClaimEq。** `claim a = b` 要求两边分级都为 $\bot$，否则 `E0330`。算符等式在正规形中判定（`weyl-canonical`）。带误差的比较写作 `≈ … within k`。

### 5.9 高层构造与可容许性

`stack`、`couple`、`gauge`、`dual` 是**派生形式**：每个构造都有到核心项的展开 $\lfloor k(\ldots) \rfloor$，其规则必须是可容许的。$\mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C}@\theta] <: \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; \ldots]$，拓扑指标只在参数点 $\theta$ 处有效。

$$\frac{\Gamma \vdash M_1 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1; G_1; \mathcal{C}_1 @ \theta_1] \qquad \Gamma \vdash M_2 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_2; G_2; \mathcal{C}_2 @ \theta_2]}{\Gamma \vdash \mathrm{stack}(M_1, M_2) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1 \hat{\otimes} \mathfrak{A}_2; G_1 \times G_2; \mathcal{C}_1 \boxtimes \mathcal{C}_2 @ (\theta_1, \theta_2)]}\;(\textsc{Stack})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad K = \mathrm{Stab}_G(V) \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathrm{couple}(M; V) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; K; \mathcal{C} @ (\theta, V = 0)] \mathbin{@} \varepsilon}\;(\textsc{Couple})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad N \trianglelefteq G\ \text{on-site} \qquad [\omega_M]\big|_N = 1 \in H^{d+1}(N, U(1))}{\Gamma \vdash \mathrm{gauge}_N(M) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A} \otimes \mathrm{Qudit}\langle N \rangle_{\mathrm{edges}}; G/N \times \widehat{N}^{(d-2)}; (\mathcal{C} /\!/ N) @ \theta]}\;(\textsc{Gauge})$$

`rule_stack`、`rule_couple`、`rule_gauge`、`rule_dual`（`combinators.rs`、`expand_model.rs`）覆盖阿贝尔情形。可容许性在每次运行时检查：`check_admissible` 把构造的类型擦除为 `OpTy`，与展开式的类型比较 $h$、$f$、$\mathfrak{A}$、$\sigma$、$\gamma$，不一致时报内部错误 `E0001`。$q$ 与 $S$ 不参与比较。

## 6. 误差分级

分级是如下集合中的三元组：

$$\mathbb{E} = \mathcal{I} \times \mathcal{P}_{\mathrm{fin}}(\mathrm{Src}) \times \mathcal{M}.$$

$\mathcal{I}$ 是变量 $\vec{x}$ 上的单项式理想（截断余项），各以极小生成元组成的反链存储（`Trunc`）。$\mathrm{Src}$ 是认知来源（`EpiSource`：`PadeSpread`、`TruncationAt`、`MonteCarlo`、`NeuralPotential`、`ScalingLimit`、`External`）。$\mathcal{M}$ 是传播方法（`EpiMethod`），全序为 $\mathrm{Exact} < \mathrm{JointEnsemble} < \mathrm{LinearizedDelta} < \mathrm{ConservativeBound}$。

序与运算（`err.rs`）：

$$(I, E, m) \sqsubseteq (J, F, n) \iff I \subseteq J \ \wedge\ E \subseteq F \ \wedge\ m \le n$$

$$(I, E, m) \oplus (J, F, n) = \big(I + J,\ E \cup F,\ \mu\big), \qquad \mu = \begin{cases} \mathrm{Exact} & E \cup F = \varnothing \\ \max(m, n) & \text{否则} \end{cases}$$

$$(I, E, m) \circledast_{v_a, v_b} (J, F, n) = \big(I \cdot \langle \vec{x}^{v_b} \rangle + J \cdot \langle \vec{x}^{v_a} \rangle + I J,\ E \cup F,\ \mu\big)$$

$v_a$、$v_b$ 是两个因子赋值的下界，$\bot = (0, \varnothing, \mathrm{Exact})$。若有一个因子是精确的零，乘积为 $\bot$。

$\oplus$ 是 $\sqsubseteq$ 的并，单位元为 $\bot$，两种运算都单调。与通常的分级效应不同，$\circledast$ 依赖 `Series[v]` 的赋值指标 $v$。`synth_mul`、`synth_scale` 和精化器传入 $v_a = v_b = 0$；此时 $\langle \vec{x}^0 \rangle$ 是整个环，$\circledast$ 等于 $\oplus$，这是安全的，但比规则粗。

理论态射（`Fourier`、`Gauge`、`Dual`、`SchriefferWolff`、`ScalingLimit`）经 `TheoryMorphism::error_contract` 传递分级；未经证明的 `scaling_limit` 加入 `Epi{ScalingLimit}`。数值不确定度（方差、系综样本）不属于类型，只在运行时以 `RuntimeUncertainty` 携带。见[误差标签](./error-lattice)。

## 7. 命题判定的三个层级

类型表达约束 $\varphi$，`claim` 陈述命题 $P$。$\Gamma \vdash P\ \mathsf{ok}$ 依次在三个层级判定：

1. `weyl-types` 消解类型层约束：厄米类、费米子宇称、局域性、严格指标、pCUT 前提、`E0330` / `E0331`，以及阿贝尔理论的 Lagrangian 子群。
2. 精确的闭等式与有限实例不经证明搜索直接判定：算符等式由 `weyl-canonical` 正规形判定，有限群上的命题逐一枚举。
3. 含 `for all` 的命题由 `weyl-lean` 翻译为 Lean 4，由 Lean 内核检查（[Lean 定理证明](./lean-proving)）。

`E0301` 这类第一层诊断说明该性质不能从综合出的类型推出，并不是反例。第三层证明的是关于物理对象的命题，如群上同调或 ribbon 恒等式，而不是关于类型系统本身的命题。

## 8. 元理论

$\llbracket \mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S; \sigma; f] \rrbracket_L$ 是 $\mathfrak{A}(\Lambda_L)$ 中分次属于 $\gamma$、荷属于 $q$、按 $\rho$ 变换、厄米类为 $h$、支撑在 $S$ 的平移之内、严格指标为 $\sigma$、宇称为 $f$ 的元素之集。$\llbracket \tau \mathbin{@} (I, E, m) \rrbracket_L$ 是（真值，计算值）对的集合，其差属于 $I$ 生成的理想，计算值只依赖 $E$ 中的来源。

### 8.1 Lean 中证明的结果

`weyl/lean/WeylLib/Metatheory.lean`（无 `sorry`、无 `native_decide`，只用标准公理）对规则的模型证明了下列结果。模型重述规则，并非从 Rust 代码提取。

| 结果 | 内容 | 定理 |
| :--- | :--- | :--- |
| Exact 无干扰 | 推出的来源集为空的项，在任意两个预言下求值相同。对 `CoreExpr`（常数、认知输入、`add`/`mul`/`div`、`est`）和 `Core.Term`（变量、应用、λ、`let`、指标族、矩阵元、`expand`、`solve`、折叠）分别证明，并推广到算符表达式 | `OpExpr.exact_noninterference` |
| 算符定型 | 在任意 `OperatorModel`（生成元厄米、平方为 1、以符号 $\varepsilon$ 交换）中，推出的交换符号、厄米类、分次、荷与表示扇区以及支撑对指称成立，对超过某个下限的每个格点尺寸、对平移区域上的求和都成立。已实例化到 Pauli 与 Majorana 生成元 | `OperatorTyping.sound`、`pauli_sound`、`operator_sound_at_size`、`region_family_sound`、`chargeSector_mul` |
| 截断 | 单项式理想的格律与乘积律；`Add`、`Mul` 在标量与矩阵上的误差理想；整个表达式 | `remainder_add_sound`、`remainder_mul_sound`、`matrix_remainder_mul`、`HasRemainder.sound` |
| 保持性 | Pauli 字重写保持值、余项与来源；项流合并保持正规形、键类型与系数误差；代换与重命名保持推导 | `PauliRewrite.preservation`、`core_subject_reduction`、`TermStream.preservation` |
| 规则表 | `Add`、`Scale` 下的严格宇称；Mul 下的厄米性 | `no_parity_laundering`、`complex_scale_breaks_t_invariance`、`herm_mul_sound` |

`Sel` 与表示环的定律没有形式化。可容许性（§5.9）与 e-graph 重写下的保持性（[E-Graph 重写](./egraph-rewriting)）在每次使用时于运行时检查。类型检查必然终止：每条规则都是有限计算，没有不动点迭代。

### 8.2 不声称的性质

- **完备性。** 有些正确的程序会被拒绝，例如厄米性在 Add 下退化为 `Gen`。
- **$\theta$ 之外的相。** 拓扑序与凝聚类型只在声明的不动点处成立。
- **收敛性。** 余项 $+\,O(x^n)$ 是关于形式幂级数的命题。
- **认知误差的大小。** 类型如实记录来源，不担保 $\sigma$ 的数值。

## 9. 示例推导

考虑 toric code 边界微扰 $V = -x \sum_i \sigma^x_{d_i} \sigma^z_{d_i}$。由 Gen，$\sigma^x_{d_i}$ 与 $\sigma^z_{d_i}$ 都是 `Herm`，支撑为 $\{d_i\}$；它们的分次 $X$、$Z$ 辛积为 $1$，故 $\epsilon = -1$，Mul 给出 $\mathrm{Herm} \star_{-1} \mathrm{Herm} = \mathrm{AntiHerm}$。实数 $-x$ 的 Scale 保持 `AntiHerm`，Sum 把它传给求和。与 $H$ 的其余项做 Add 得到 `Gen` 或 `AntiHerm`，总之不是 `Herm`，于是 `claim H : Hermitian, local` 不满足 T-Ham：

```text
error[E0301]: `H` is claimed Hermitian but inferred as anti-Hermitian
   = reasoning (T-Ham): hermiticity synthesis yielded `anti-Hermitian`
     (note: product of anticommuting Hermitian generators is anti-Hermitian under T-Mul)
   = help: ensure every term is Hermitian (e.g. multiply anticommuting Pauli products by i
           or replace σˣ σᶻ with -i σʸ)
```

`weyl-types` 的单元测试 `type_rules_hermiticity_and_pcut_diagnostics` 覆盖其中的 Gen、Mul 与 T-Ham 步骤。

## 10. 诊断码目录

当前生效的权威诊断码列表（见 `weyl-syntax/src/diag.rs` 中的 `DiagCode`）：

| 诊断码 | 规则 | 含义 |
| :--- | :--- | :--- |
| `E0001` | Syntax / 可容许性 | 词法错误，或高层构造的类型与其微观展开式不一致的内部错误 |
| `E0002` | Syntax | 解析错误、未知声明形式或表达式嵌套超限 |
| `E0003` | Syntax | 脚本或表达式中的未闭合分隔符（如 `{`、`⟨`） |
| `E0101` | Kind-Check | 运算对象不是算符、代数不一致，或无法识别的物理身份子句 |
| `E0201` | Index-Infer | 指标越过开边界、模板与自身重叠，或 Core/弦图规则类型错误 |
| `E0210` | Index-Infer | 未绑定的重复格点/动量指标，或 `Σ` 绑定变量遮蔽了已声明的 `given` |
| `E0301` | T-Ham | 声明为厄米但推出的厄米类不是 `Herm` |
| `E0302` | T-Ham | 声明的幺正性或投影算符精化不成立 |
| `E0303` | T-Ham | 支撑直径超过 $R_{\max}$ |
| `E0305` | T-Ham | 含费米子奇宇称项、$\mathbb{Z}_N$ 仲费米子荷非零（或无法判定），或标架不匹配 |
| `E0306` | T-Ham | 统计性/对易关系不匹配（例如对费米子声明玻色对易关系） |
| `E0311` | T-Bdy | 声明的边界凝聚子群与推导结果不符，或存在未抵消的净拓扑荷 |
| `E0320` | Conserves | `claim H conserves …` 与守恒集 $\mathrm{Cons}(H)$ 冲突 |
| `E0330` | Err-Lattice | 非 Exact 的值出现在精确等式（`ClaimEq`）中 |
| `E0331` | Err-Lattice | `require` 要求的截断阶数不足，或缺少所需的认知分量 |
| `E0340` | T-Braid | 声明的编织相位或交换关系与 $\varepsilon(g_a, g_b)$ 不符 |
| `E0341` | ClaimEq | 精确算符、标量或代数等式断言被反驳 |
| `E0342` | Claim | 断言未决（正规形/格点序/对称覆盖/前置条件或资源上限） |
| `E0343` | Claim | 当前判定器不支持该断言形式 |
| `E0350` | Cocycle | 2-/3-上闭链条件不成立，或上同调核验超出预算 |
| `E0360` | Lagrangian | 边界子群不满足 Lagrangian 条件（非玻色、无能隙或约束不足） |
| `E0370` | NonAbelian-Topo | 非法融合范畴 / $F$-符号（如违反五边形方程）或量子双定向错误 |
| `E0371` | NonAbelian-Topo | 非阿贝尔 `Ungraded` 代数不匹配或弦网相干性失败 |
| `E0372` | NonAbelian-Topo | 非法 Lagrangian 代数、上闭链/相位阻碍，或 Core 推导核验失败 |
| `E0373` | NonAbelian-Topo | 微观边界实现不匹配（$n^\partial \neq n$）或 PEPS/MPO 拉穿条件失败 |
| `E0374` | T-Solve | `solve` 契约错误（含非精确量或未声明的未知量） |
| `E0375` | T-Solve | `solve` 方程不变性或求解前置条件失败 |
| `W0376` | T-Solve | 警告：`solve` 解集的完备性未能由 Lean 认证 |
| `E0412` | T-Pcut / T-SW | 展开前提不满足（$H_0$ 非等间距、不支持的几何、符号能标或扇区） |
| `E0413` | T-Pcut | $H_0$ 的项不两两对易 |
| `E0510` | T-Dim | 量纲不符（模去 `units` 关系） |
| `E0520` | T-Sym | $\mathcal{T}$ / $\mathcal{P}$ 宇称不符、项破坏声明的对称性，或表示声明不成立 |
| `E0521` | T-Sym | $O(3)$ 极/轴矢量特征不符 |
| `E0530` | T-Select | 选择定则禁戒（除法/`log` 或非零声明遇到 `Zero` 类型） |

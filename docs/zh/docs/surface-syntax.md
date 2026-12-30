---
title: 表层语法与物理 DSL
description: Weyl 表层语法、“类型即物理规则”体系、17 种顶层声明、Unicode/ASCII 记号规范，以及向 HIR 与核心演算 λ_Weyl 的类型引导精化。
group: 入门与语言基础
subgroup: 表层语法
order: 2
---

Weyl 的表层语法遵循一条核心准则：**源码读起来应当像理论物理论文中的“模型”一节**。程序中没有 `fn`、`::`、尖括号泛型或可变循环；求和、共轭、对易子、bra-ket 与拓扑序组合子直接采用物理学家的标准记号，并由类型系统将每一条精确物理规则编译为静态检查。

## 顶层声明体系

`.weyl` 程序由 17 种英文动词开头的顶层声明构成。所有推导短语（如 `pCUT of H around H₀ to O(x¹⁵)`）都有唯一、严格的文法产生式，而非模糊的自然语言解析。

| 顶层动词 | 语义角色 | 典型写法 |
| --- | --- | --- |
| `model` | 声明模块名称与物理体系描述 | `model Z₂ toric code with a rough boundary` |
| `units` | 设定自然单位制或物理能量标度（对 $\mathbb{Z}^k$ 取商） | `units ℏ = k_B = 1`、`units U = 1 eV`、`units h = meV = 1` |
| `given` | 引入格点、自由度、参数、对称群、数据集、遗漏相互作用或拓扑序 | `given σ : qubit on edges(Λ)`、`given J_perp : omitted interaction "…" at scale 1/5 on H_eff` |
| `define` | 定义算符、哈密顿量、观测量（`spin_manifold`、`spin_wave_dispersion`、`static_structure_factor`、`doubleCylinder`、`inverse_fourier`）或高层组合子模型 | `define A_v ≔ ∏_{l ∋ v} σˣ_l for v ∈ vertices(Λ)` |
| `claim` | 提出待核验的物理命题（三级判定：类型器 → 内核 → Lean） | `claim H : Hermitian, local` |
| `check` | 在指定有限实例集合上触发确定性内核的精确检查 | `check all claims for G = S₃, K ∈ subgroups(S₃)` |
| `require` | 声明截断阶数或认知不确定度的静态/运行时门控阈值 | `require uncertainty of x_c [at J = 1, κ₁ = 1/100] < 10⁻³ otherwise ...` |
| `expand` | 声明正则微扰展开（pCUT / SW）的基态、阶数与扇区，可选 `starting at order N` | `expand H_eff ≔ pCUT of H around H₀ to O(x¹⁵)` |
| `solve` | 从代数一致性方程反解未知算符系数（`weyl-topo` 在 $\mathbb{Q}(\zeta_n)$ 上的精确 Gröbner 基） | `solve for a such that a a = a, S[a] = a modulo G` |
| `estimate` | 对截断级数执行外推或对实验数据拟合参数（支持 `plus offset`、`by least squares [backend python_gls seed S samples M]`） | `estimate (t, U) from ω with E of LCO_K10 by least squares` |
| `compare` | 调度独立裁判、与实验数据比对，或用多个 `against` 竞争模型执行 AIC 比对 | `compare ω against ω_nn with E of LCO_K10 at U = 22/10` |
| `theorem` | 声明带全称量词的数学命题，先反例预检再交 Lean 4 证明 | `theorem for all G, K : [A_v^K, T_l^K] = 0` |
| `theory` | 声明弦图演算的对象、生成元、关系与规则 | `theory Fibonacci { … }` |
| `rule` | 在所属理论内部或显式指定作用域写出带误差等级的重写规则（`rule unit in T : …`） | `rule bubble : adj(v) ; v ⇝ scale(phi_inv, id(tau)) @ exact` |
| `transform` | 用凝聚或对偶联系两个理论 | `transform Condense_e : Z_Vec_Z2 → Bdy_Dirichlet = condense {1, e}` |
| `derive` | 按步骤重写一个项并记录轨迹 | `derive derive_snake from … { … }` |
| `realize` | 把对象与生成元映到另一理论或格点模型 | `realize KW_Map : Bdy_Dirichlet → Bdy_Neumann { … }` |

用 `claim A : Hermitian` 检查自伴性，用 `claim H : Hamiltonian` 检查哈密顿量的物理条件。要同时检查作用范围，可写 `claim H : Hamiltonian, local`。例如，费米子算符 `c_1 + c†_1` 自伴但宇称为奇，因此只能通过这里的第一种声明。详见[类型系统](./type-theory)。

::: info 有限检查与全称定理的语法隔离
Weyl 在语法层面严格区分 `check … for G = S₃`（有限实例精确核验）与 `theorem for all G, K`（一般全称命题）。类型器永远不会将有限实例的通过结果冒充为一般定理。
:::

参数类 `given` 用逗号分隔的子句写出物理身份：量纲（支持 `energy per length` 这类复合写法）、宇称（`𝒯-odd`、`𝒫-even`）、矢量性（`polar vector`、`pseudoscalar`）以及已注册的指标（`valley 1`）。子句按整词匹配，不做子串匹配，因此仅仅包含 `t-odd` 字样的单词不会设定宇称。无法识别的子句报 `E0101`（`unrecognized physical identity clause`）：`given t : energy, bogus_modifier` 会被拒绝，不会被悄悄当作 `energy`。其余 `given` 形式支持声明多双重态 $\mathrm{SU}(2)$ 对称性（`given 𝒮 : spin rotations of (a↑, a↓, b↑, b↓)`）、实验数据表（`given D : data from "…" with columns …`）以及显式模型遗漏（`given J_perp : omitted interaction "…" [at scale 1/5] [on H_eff, …]` 或 `model assumption`），后者会沿误差格传播并在数据排除预言时进入 `suspected_assumptions`。

## Unicode 物理记号与 ASCII 等价写法

Weyl 以 Unicode 作为规范源码形式，但每个数学符号都提供 LaTeX 风格的 ASCII 回退写法。`weylc fmt` 统一将 ASCII 规范化为 Unicode，并检查形近字符（例如希腊字母 `ν` 与拉丁字母 `v`）。

| 物理规范写法 | 含义 | ASCII 回退 |
| --- | --- | --- |
| `A ≔ …` | 声明式定义 | `:=` |
| `Σ_{v ∈ V}`、`Σ_⟨i,j⟩`、`∏_{l ∋ v}` | 区域求和、最近邻求和、区域求积 | `\sum_{v \in V}`、`\sum_<i,j>`、`\prod` |
| `σˣ_l`、`S^a_i`、`c†_{kσ}` | 分量指标在上、格点/动量指标在下、厄米共轭 | `sigma^x_l`、`c^\dagger_{k sigma}` |
| `[A, B]`、`[A, B]₊` | 对易子、反对易子（花括号 `{…}` 仅表集合） | `[A, B]`、`[A, B]_+` |
| `\|ψ⟩`、`⟨φ\|`、`⟨φ\|O\|ψ⟩` | ket、bra、矩阵元与期望值 | `\|psi>`、`<phi\|`、`<phi\|O\|psi>` |
| `A ⊗ B`、`M₁ ⊠ M₂`、`Γ₁ ⊕ Γ₂` | 算符张量积、体系叠放、表示直和 | `\otimes`、`\boxtimes`、`\oplus` |
| `g ▷ O`、`𝒯 ▷ O` | 群元或反幺正对称性在算符上的作用 | `act(g, O)` |
| `… + O(x¹⁵)` | 截断余项单项式理想标签 | `O(x^15)` |
| `a = b`、`a ≈ b within …` | 精确相等（仅限 Exact）、带误差界近似相等 | `~=` |

### 消除数学记号歧义的解析规则

为了让物理板书记号具备无歧义的文法，解析器与精化器共同遵循六条约定。在运算与作用域方面，并置即乘积，`J A_v B_p` 始终解析为三者之积，唯有显式声明为函数的标识符（如 `ε(k)`）才按函数应用处理；求和 `Σ` 与求积 `∏` 的优先级高于加减 `+`/`−`、低于并置乘积，其作用范围延续至同层下一个 `+` 或 `−`，与物理板书习惯完全一致。此外，反对易子专以 `[A, B]₊` 表示，不再复用花括号，以免与集合或子群记号 `{1, e}` 混淆。

在指标处理上，上标与下标的角色并非在纯词法阶段猜测，而是在类型引导精化阶段依据 `given` 声明确定——因此 `σˣ_l` 中的 `x` 被识别为分量指标，而 `x²` 中的 `2` 被识别为幂次。Einstein 求和约定仅适用于重复的分量指标（如 `S^a_i S^a_j` 会自动求和）；若重复出现的格点或动量指标未被 `Σ` 绑定，编译器直接报 `E0210`，防止漏写求和号。`Σ` 的绑定变量也不得与已声明的 `given` 同名：声明 `given a : length` 后再写 `Σ_a σˣ_a` 会报 `E0210`，不会悄悄遮蔽该参数。至于 `define A_v ≔ … for v ∈ vertices(Λ)` 这类定义，其中的自由指标 `v` 隐含全称量化，作用域覆盖整个定义体。

## 格点、希尔伯特空间与算符代数

`given` 右侧的物理身份直接决定了后续表达式的代数结构、类型指标与允许的操作：

```weyl
-- 格点几何与边界终止
given  Λ    : square lattice on a cylinder (circumference L, height W)
given  ∂Λ   : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W

-- 局域希尔伯特空间自由度（单句声明即提供完整代数与对称性质）
given  σ    : qubit on edges(Λ)                  -- Pauli 代数，Herm 生成元
given  c↑, c↓ : fermion on vertices(Λ)            -- CAR；另有 `boson`（CCR）与 `Majorana`
given  S    : spin-1 on vertices(Λ)               -- SU(2) 生成元 Sˣ、Sʸ、Sᶻ、S⁺、S⁻（S ≥ 1）
given  χ    : ℤ_3 parafermion on vertices(Λ)      -- χ^N = 1，χ_i χ_j = ω χ_j χ_i（i < j）
given  |g⟩  : basis of ℂ[G] on edges(Λ) for g ∈ G -- 有限群代数基

-- 参数身份
given  J    : positive integer                   -- 编译期符号整数，满足 pCUT 等间距前提
given  x, κ₁, κ₂ : small parameter               -- 微扰展开变量，引入截断理想
```

对称性陈述的写法与论文一致，并由表示论判定。自旋群分别作用于自旋与实空间，写作 `[R_spin ‖ R_space]`；先声明态以及在该态中测量的张量，每条声明都被精确检查：布里渊区函数的不可约表示由特征标投影算出，节线由把函数限制到该线上判定，张量分量为零或允许则由张量在群作用下的不变子空间判定。

```weyl
model  d-wave altermagnet on the square lattice

units  ℏ = 1
given  Λ : square lattice (lattice constant a : length)
given  t, t_J : energy
given  𝒢 : spin group generated by [E ‖ mmm], [C₂⊥ ‖ C₄z], [𝒯_s C₂⊥ ‖ 𝒯_r], spin rotations about z
given  ρ : equilibrium state invariant under 𝒢
given  M : magnetization in ρ
given  σ_ij : charge conductivity, response of electric current to electric field in ρ
given  σˢ_ij : z-spin conductivity, response of z-spin current to electric field in ρ

define ε(k) ≔ − 2 t (cos(k_x a) + cos(k_y a))
define J(k) ≔ 2 t_J (cos(k_x a) − cos(k_y a))
define Δ(k) ≔ 2 J(k)

claim  Δ : B₁g of 4/mmm
claim  Δ(k) = 0  on  k_x = ± k_y
claim  M_z = 0
claim  σ_[xy] = 0
claim  σ_(xy) = 0
claim  σ_xy = 0
claim  σˢ_xx − σˢ_yy : allowed
```

把 `B₁g` 改成 `A₁g`、把节线改成 `k_x = 0`，或把 `M_z = 0` 改成 `M_z : allowed`，都会被 `E0520` 或 `E0530` 拒绝。把 `[C₂⊥ ‖ C₄z]` 换成 `[E ‖ C₄z]` 描述的是铁磁体，此时磁矩与 $d$ 波自旋电导两条声明的结论同时翻转。

编译器从动量空间哈密顿量，或经 `fourier of H_r` 从实空间跃迁哈密顿量，推出能带色散 `one-particle dispersion of H`、验证 `H : Hermitian, invariant under 𝒢, conserves N and Sᶻ` 并检查全部选择定则（见 `examples/altermagnet_selection.weyl`）：

```weyl
units  ℏ = 1
given  Λ : square lattice (lattice constant a : length)
given  c_{kσ} : fermion, k ∈ BZ(Λ), σ ∈ {↑, ↓}
given  t, t_J : energy
given  𝒢 : spin group generated by [E ‖ mmm], [C₂⊥ ‖ C₄z], [𝒯_s C₂⊥ ‖ 𝒯_r], spin rotations about z
given  ρ : equilibrium state of H invariant under 𝒢

define ε(k) ≔ − 2 t (cos(k_x a) + cos(k_y a))
define J(k) ≔   2 t_J (cos(k_x a) − cos(k_y a))
define H    ≔ Σ_k Σ_σ (ε(k) + σ J(k)) c†_{kσ} c_{kσ}

claim  H : Hermitian, invariant under 𝒢, conserves N and Sᶻ

define E_σ(k) ≔ one-particle dispersion of H
define Δ(k) ≔ E_↑(k) − E_↓(k)
define Mᶻ   ≔ Σ_k ⟨c†_{k↑} c_{k↑} − c†_{k↓} c_{k↓}⟩

claim  Δ(k) = 2 J(k)                      -- 内核计算，精确
claim  Δ : B₁g of 4/mmm
claim  Mᶻ = 0                             -- 选择定则：在 [C₂⊥ ‖ C₄z] 下为奇，类型为 Zero
```

如果在这个模型里把 `J(k)` 换成破缺 `[C₂⊥ ‖ C₄z]` 的 $A_{1g}$ 谐波，或加入自旋混合项，编译器会在前端直接报 `E0520` / `E0320`；<Badge type="warning" text="设计稿" /> 对含一般自旋轨道耦合的 Rashba 项，规划中的完整诊断格式如下：

```bash
error[E0520]: term is not invariant under the declared symmetry 𝒢
   |  + α Σ_k (k_x σʸ − k_y σˣ)_{σσ′} c†_{kσ} c_{kσ′}
   |  k is a polar vector (𝒫-odd), σ is an axial vector (𝒫-even): the term is 𝒫-odd,
   |  but 𝒫 ∈ mmm ⊂ 𝒢; it also breaks spin rotations about z
```

### 高层物理组合子

Weyl 提供 7 个正交、可嵌套的高层组合子，全部具备确定的微观格点展开（可通过 `weylc explain --expand` 查看）：

```weyl
define TC ≔ gauge ℤ₂ in (paramagnet on vertices(Λ))        -- 推出拓扑序 D(ℤ₂)
define 𝒟  ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)            -- 类型器算出 𝒟 ≅ D(ℤ₂)
define ∂  ≔ boundary terms of TC at ∂Λ condensing {1, e}   -- 自动生成 rough 边界固定点项
claim  dual of (R + x S) under KW(∂Λ) = S + x R            -- 边界 Kramers–Wannier 自对偶
```

组合子展开是卫生的：展开过程引入的绑定变量（例如 `gauge ℤ₂` 的 Gauss 律项中的顶点变量）会避开所有用户声明的名字（`v` 已被占用时改用 `v1`），因此即使文件中声明了 `given v : real number`，`gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J` 也能正常精化。

### Core 推导与 SymTFT

`theory`、`rule`、`transform`、`derive`、`realize` 直接书写弦图演算与对称拓扑场论。项中 `;` 表示复合，`*` 表示张量积：

```weyl
theory Fibonacci {
    obj 1, tau
    gen v : tau * tau → tau

    rule bubble : adj(v) ; v ⇝ scale(phi_inv, id(tau)) @ exact

    derive derive_double_bubble from (adj(v) ; v) ; (adj(v) ; v) {
        saturate(bubble, limit = 16, nodes = 2000)
        extract(min_size)
    }
}
```

重写规则可以写在所属 `theory` 块内部，也可以用 `in` 显式指明理论作用域，如 `rule unit in T : g ; id(A) ~> g @ exact`。只有声明的生成元可以带指标；绑定变量（如 `fn (f : End(Q)) => f` 中的 `f`）不可索引。`weylc run FILE --json` 记录每个中间项，Lean 在所声明的规则下检查弦图等式。不存在的凝聚或对偶报告为受阻（obstructed），没有证明的义务保持未决。完整程序见 `examples/core_fibonacci_derivation.weyl` 与 `examples/symtft_closed_loop.weyl`。

## 类型即物理规则

Weyl 将“物理量的类型”统一定义为**基类型 × 代数指标元组**。算符乘法在指标上构成同态（量纲相加、宇称相乘、群表示取张量积），加法要求严格指标（量纲、$\mathcal{P}/\mathcal{T}$ 宇称、极/轴矢量）完全一致，可混指标（分次、守恒荷、不可约表示）取并集：

$$\frac{\Gamma \vdash a : \tau\langle d, \pi, \rho \rangle \quad \Gamma \vdash b : \tau'\langle d', \pi', \rho' \rangle}{\Gamma \vdash a\,b : (\tau\tau')\langle d + d',\ \pi\pi',\ \rho \otimes \rho' \rangle}\;(\textsc{T-Idx-Mul})$$

$$\frac{\Gamma \vdash \langle f| : \rho_f^{*} \quad \Gamma \vdash O : \rho_O \quad \Gamma \vdash |i\rangle : \rho_i \quad \langle \chi_{\rho_f^{*}}\chi_{\rho_O}\chi_{\rho_i},\, \chi_{\mathbf{1}} \rangle_G = 0}{\Gamma \vdash \langle f | O | i \rangle : \mathrm{Zero}}\;(\textsc{T-Select})$$

| 物理规则 | 类型机制 | 静态判定手段 | 典型错误码 |
| --- | --- | --- | --- |
| 量纲与自然单位制 | 索引：$\mathbb{Z}^k$ 自由阿贝尔群（商群） | Smith 标准形线性求解 | `E0510` |
| 统计性与分次对易 | 索引：分次群 $\Gamma$ 与双特征 $\epsilon$ | 双特征查表与费米子偶校验 | `E0305` / `E0306` |
| 厄米性、幺正性、投影性 | 精化：`Herm` / `Unitary` / `Projector` | 合成规则（如群平均为投影） | `E0301` / `E0302` |
| 群表示与选择定则 | 受限依赖：`Irrep(G)` 与单元素 `Zero` | 特征标表内积，$O(\text{共轭类数})$ | `E0520` / `E0530` |
| 拓扑边界凝聚 | 精化 + 受限依赖：`Lagrangian` | 固定点中心化子商空间判定 | `E0311` / `E0360` |

### 量子双模型边界与三级 `claim` 判定

对于一般有限群 $G$ 的 Kitaev 量子双模型 $D(G)$ 及其子群 $K$ 给出的有能隙边界（`examples/quantum_double_boundary.weyl`），表层语法同时展示了“群平均即投影算符”的类型推断以及 `check` 与 `theorem` 的分工：

```weyl
model  quantum double D(G) with a gapped boundary of type K

given  G : finite group
given  K : subgroup of G
given  Λ : oriented square lattice on a half-plane,   ∂Λ : boundary of Λ at y = 0
given  |g⟩ : basis of ℂ[G] on edges(Λ)                 for g ∈ G

define L₊^g ≔ Σ_{h ∈ G} |g h⟩⟨h|
define L₋^g ≔ Σ_{h ∈ G} |h g⁻¹⟩⟨h|
define T^h  ≔ |h⟩⟨h|
define A_v^g ≔ ∏_{l out of v} L₊^g_l · ∏_{l into v} L₋^g_l
define A_v   ≔ 1/|G| Σ_{g ∈ G} A_v^g
define B_p   ≔ projector onto holonomy(∂p) = 1
define A_v^K ≔ 1/|K| Σ_{k ∈ K} A_v^k                   for v ∈ vertices(∂Λ)
define T_l^K ≔ Σ_{k ∈ K} T^k_l                         for l ∈ edges(∂Λ)
define H ≔ − Σ_{v ∉ ∂Λ} A_v − Σ_p B_p − Σ_{v ∈ ∂Λ} A_v^K − Σ_{l ∈ ∂Λ} T_l^K

claim  A_v^g : unitary,  and  g ↦ A_v^g : representation of G
claim  A_v, A_v^K, T_l^K : projector                   -- 由幺正表示群平均规则直接推出
given  𝒞 : topological order D(G)
claim  ∂Λ condenses 𝒜(K) : Lagrangian algebra of 𝒞

check  all claims for G = S₃, K ∈ subgroups(S₃)        -- 第 2 级：有限实例精确内核核验
theorem for all G, K :  [A_v^K, T_l^K] = 0             -- 第 3 级：先反例预检，再交 Lean 4
        falsify on G ∈ {ℤ₂, S₃, D₄}
```

为了在不牺牲可判定性的前提下支持上述全部命题，每个 `claim` 按固定顺序经过**三级判定流水线**，不存在静默放行。第一级由类型器静态判定，涵盖量纲、宇称、阿贝尔荷、特征标选择定则（如 `Mᶻ = 0`）以及投影与厄米合成规则。无法仅凭类型规则决断的命题进入第二级，由确定性内核在 Exact 层对具体有限群或具体展开式执行精确计算（例如 `Δ(k) = 2 J(k)`、`check … for G = S₃` 与 `H = H_explicit`）。对于带 `for all` 的一般全称定理，则进入第三级 Lean 4 沙盒：先在指定小群集合上运行 `falsify on …` 反例预检，再翻译至 Lean 4 进行证明搜索；若三级均未通过，编译器直接报出未证诊断。

## 从表层语法到 HIR 与核心类型系统 λ_Weyl

表层语法经过两阶段前端流水线进入核心类型系统 $\lambda_{\mathrm{Weyl}}$（完整规格与实现差距见 [类型系统](./type-theory)）。第一阶段由 `weyl-syntax` 的手写递归下降解析器完成，基于 `rowan` 生成保留全部空白与源码位置（span）的无损语法树（CST），供 LSP 与 `weylc fmt` 使用；此阶段对 `σˣ_l` 与 `x²` 暂不强行消歧。第二阶段由 `weyl-types` 与 `weyl-hir` 协作执行类型引导精化：解析名字与作用域，将物理词汇映射为内部一阶算符类型 `OpTy`（包含代数、分次、任意子荷、厄米类、符号支集模板、严格物理指标与费米子宇称）及误差分级 `Err = Trunc × EpiKind`，最终生成类型化的 `HirModule`。

在 $\lambda_{\mathrm{Weyl}}$ 中，类型只依赖指标（不依赖项），也没有 λ 抽象或一般依赖类型；类型中的支撑与分次均以相对代表元的偏移表示，不包含格点尺寸 $L$，因此类型检查结果在构造上与 $L$ 无关：

```rust
// weyl-types 中的实际核心值类型（规格中的一般精化 {v:τ|φ} 与指标多态 Π α:κ.τ 未实现）
enum Ty {
    Scalar(ScalarTy),                                    // Nat | Int | Real | Complex | Bool
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Zero,                                                // 选择定则或对易判零类型
    Ham(HamTy),                                          // 哈密顿语境：Op(OpTyId) | Model(Box<ModelTy>)
    Cov(CovTy),                                          // 协变微扰语境：Amplitude | LoopIntegral | IbpRelation
    State(StateTy),                                      // 代数上的一等态（带不变群/定态/平衡态/扇区精化）
    States(StateTy),                                     // 态的精化集合（如 moment_cone of H in sector S）
    Functional(FunctionalTy),                            // 态上的泛函：Correlator | Response
    Theory(TheoryTy),                                    // 理论态射的陪域：Lattice | Conformal
}
struct Typed { ty: Ty, err: Err }                        // τ @ (I, E, m)
```

::: tip 高层组合子的运行时可容许性复核
`stack`、`couple`、`gauge`、`dual` 等高层构造展开为微观 HIR 项后，`check_admissible` 会将高层规则推导的 `ModelTy` 擦除为 `OpTy` 并与展开式比较（核对厄米类、费米子宇称、代数、严格指标与分次，暂未核对荷与支集）；若不一致则直接触发编译器内部错误 `E0001`。
:::

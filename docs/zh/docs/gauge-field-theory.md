---
title: 规范场论与格点规范模型
description: 在 Weyl 中构造离散与连续格点规范理论，以静态类型不变量强制高斯定律、验证组合子与微观展开的正规形等价、刻画 Wilson 环扇区与 Kramers–Wannier 对偶。
group: 高能物理与场论
subgroup: 规范场论
order: 9
---

格点规范理论将物质自由度置于顶点 $v \in V(\Lambda)$、规范链变量置于有向边 $\ell \in E(\Lambda)$，并在每个顶点施加局域规范不变性约束。Weyl 将规范群、高斯定律投影子、高层规范化组合子与 Wilson 环扇区直接编码进类型系统（`weyl-types`）和算符正规形内核（`weyl-canonical`），使物理学家能够在高层场论构造与微观格点哈密顿量之间无损切换并自动完成等价性证明。

## 离散与连续格点规范哈密顿量

在空间格点 $\Lambda$ 的哈密顿表述中，每条有向边 $\ell = (v, v')$ 承载局域希尔伯特空间 $\mathcal{H}_\ell = L^2(G)$（紧致李群 $G$）或有限群代数 $\mathbb{C}[G]$（有限群 $G$）。规范哈密顿量普遍分解为惩罚链激发的**电场项**与惩罚小格曲率（磁通）的**磁场格面（plaquette）项**。

### $\mathbb{Z}_N$ 与有限群格点规范理论

对阿贝尔循环群 $\mathbb{Z}_N$，每条边配备满足 $Z_\ell X_\ell = \omega X_\ell Z_\ell$（$\omega = e^{2\pi i / N}$）及 $Z_\ell^N = X_\ell^N = \mathbb{1}$ 的时钟与移位算符，哈密顿量为

$$H_{\mathbb{Z}_N} = -\frac{g^2}{2}\sum_{\ell \in E(\Lambda)} \left(X_\ell + X_\ell^\dagger\right) - \frac{1}{2g^2}\sum_{p \in P(\Lambda)} \left(B_p + B_p^\dagger\right), \qquad B_p = \prod_{\ell \in \partial p} Z_\ell^{\epsilon(\ell,p)},$$

其中 $\epsilon(\ell,p) = \pm 1$ 表示边 $\ell$ 绕格面 $p$ 的定向。当 $N=2$（$X_\ell = \sigma^x_\ell$、$Z_\ell = \sigma^z_\ell$）且以软惩罚项 $-J\sum_v A_v$ 施加高斯定律时，$g \to 0$ 的退禁闭固定点正是 Kitaev 环面码（toric code）。

对非阿贝尔有限群 $G$（如 $S_3$、$D_4$），链基 $\{|g\rangle_\ell : g \in G\}$ 上定义左右正则平移算符 $L_+^g |h\rangle = |gh\rangle$、$L_-^g |h\rangle = |hg^{-1}\rangle$ 以及对角群元投影子 $T^h |g\rangle = \delta_{g,h}|g\rangle$。磁通投影子 $B_p$ 强制绕 $\partial p$ 的和乐（holonomy）平凡，顶点投影子 $A_v$ 强制局域规范不变：

$$B_p = \sum_{g_1 g_2 g_3^{-1} g_4^{-1} = 1} T^{g_1}_{\ell_1} T^{g_2}_{\ell_2} T^{g_3}_{\ell_3} T^{g_4}_{\ell_4}, \qquad A_v = \frac{1}{|G|}\sum_{g \in G} \left(\prod_{\ell \text{ 离 } v} L^g_{+,\ell}\right)\left(\prod_{\ell \text{ 入 } v} L^g_{-,\ell}\right).$$

### $SU(N)$ Kogut–Susskind 哈密顿量 <Badge type="warning" text="设计稿" />

对连续非阿贝尔规范群 $G = SU(N)$，链变量为群值平行移动算符 $U_\ell \in SU(N)$，其共轭左右电场生成元 $E^a_{L,\ell}, E^a_{R,\ell}$ 满足 $\mathfrak{su}(N)$ 对易关系 $[E^a_{L,\ell}, U_{\ell'}] = -\delta_{\ell\ell'} T^a U_\ell$ 与 $[E^a_{R,\ell}, U_{\ell'}] = \delta_{\ell\ell'} U_\ell T^a$。Kogut–Susskind 哈密顿量写作

$$H_{\mathrm{KS}} = \frac{g^2}{2a^{d-2}} \sum_{\ell \in E(\Lambda)} \sum_{a=1}^{N^2-1} \left(E^a_\ell\right)^2 - \frac{1}{2g^2 a^{4-d}} \sum_{p \in P(\Lambda)} \left(\operatorname{Tr} U_p + \operatorname{Tr} U_p^\dagger\right), \qquad U_p = U_{\ell_1} U_{\ell_2} U_{\ell_3}^\dagger U_{\ell_4}^\dagger,$$

其中二次 Casimir 算符 $\sum_a (E^a_\ell)^2$ 在 Peter–Weyl 表示基 $|R, m_L, m_R\rangle_\ell$ 下严格对角，本征值为 $C_2(R)$。

| 规范理论 | 链空间 $\mathcal{H}_\ell$ | 电场项 | 磁场格面项 | Weyl 支持阶段 |
| :--- | :--- | :--- | :--- | :--- |
| $\mathbb{Z}_2$ Toric / LGT | $\mathbb{C}^2$（`qubit`） | $-h\sum_\ell \sigma^x_\ell$ | $-J\sum_p \prod_{\ell\in\partial p}\sigma^z_\ell$ | Phase 1（`weyl-canonical` Pauli） |
| $\mathbb{Z}_N$ 时钟 LGT | $\mathbb{C}^N$（`qudit<ℤ_N>`） | $-\frac{g^2}{2}\sum_\ell (X_\ell + \text{h.c.})$ | $-\frac{1}{2g^2}\sum_p (B_p + \text{h.c.})$ | Phase 1–2（`weyl-topo` 阿贝尔 $D(G)$） |
| 有限非阿贝尔（$S_3, D_4$） | $\mathbb{C}[G]$（`qudit<G>`） | $-\sum_v A_v$ / Casimir 项 | $-\sum_p B_p$ | Phase 2（`weyl-topo` + `weyl-lean`） |
| 连续 $SU(N)$ KS | $\bigoplus_R V_R \otimes V_R^*$ | $\frac{g^2}{2}\sum_\ell C_2(R_\ell)$ | $-\frac{1}{2g^2}\sum_p (\operatorname{Tr} U_p + \text{h.c.})$ | Phase 3（`Rep(G)` 截断不可约表示） |

## 高斯定律作为静态类型不变量

物理希尔伯特空间 $\mathcal{H}_{\mathrm{phys}} \subset \bigotimes_\ell \mathcal{H}_\ell$ 由每个顶点上的局域**高斯定律约束**界定：

$$G_v^g |\psi\rangle = |\psi\rangle \quad (\forall g \in G, \; \forall v \in V(\Lambda)), \qquad \text{或} \qquad \left(\sum_{\ell \text{ 离 } v} E^a_{L,\ell} - \sum_{\ell \text{ 入 } v} E^a_{R,\ell} - Q^a_v\right)|\psi\rangle = 0$$

其中 $Q^a_v$ 为连续情形下的静态背景规范荷。任意物理观测量 $\mathcal{O}$ 必须与全部高斯生成元对易（$[G_v^g, \mathcal{O}] = 0$）；违反该条件的算符会产生非物理的孤立规范荷，除非与物质场或 Wilson 线成对耦合。

在 `weyl-types` 中，每个算符表达式在编译期即推导五元组类型 `Op<Space, Charge, Herm, Grade, Support>`，全程只操作单胞符号模板，绝不构造稠密矩阵。其中 `Charge` 分量在 Pauli 代数下通过与稳定子的辛内积（位运算）直接算出违反模式（症状）并映射到任意子标签，对一般群 $G$ 则由 `Rep(G)` 追踪共轭类与中心化子不可约表示。一旦声明 `conserves A_v` 或限定扇区 `A_v = +1`，类型器便在全部平移轨道上静态检查 $[A_v, \mathcal{O}] = 0$；对有能隙边界 $\partial\Lambda$ 上的微扰，边界一致性规则还会进一步检验其体净荷能否被已声明的边界凝聚子群（如粗糙边界的 $\{1, e\}$）吸收。

::: warning 编译期捕获高斯定律与谱前提违反
若用户误将未微扰能隙参数设为连续实数导致 pCUT 谱不等间距，或构造了不守恒规范荷的算符，`weylc` 在进入 KIR 前即给出结构化诊断并阻止编译：
```text
error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> toric_boundary.weyl:6:8
   |  given  J : real number
   |  excitation energies of H₀ are {2 (P_i), 2J (A_v), 2J (B_p)}: J is a continuous symbol,
   |  so no common energy quantum exists for all J
   = help: write `given J : positive integer` (assumption A3), or use epCUT (planned for Phase 2)
```
:::

## 规范化组合子与正规形等价证明

依据 Weyl 的“自由与优雅”设计哲学，`gauge`、`condense`、`dual`、`stack`、`couple` 是一等、正交的高层构造，可确定性下沉为微观格点算符。同一个带粗糙–光滑边界的 $\mathbb{Z}_2$ 规范理论既可以用 `gauge ℤ₂` 一行写完，也可以逐项展开写 $A_v, B_p, P_i$，再由 `claim H = H_explicit` 让内核在正规形下证明完全等价：

```weyl
model  ℤ₂ gauge theory with a boundary between its two condensates

given  Λ    : square lattice on a cylinder (circumference L, height W)
given  ∂Λ   : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W
given  J    : positive integer
given  x, κ₁, κ₂ : small parameter

define bulk ≔ gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J
define R    ≔ boundary terms of bulk at ∂Λ condensing {1, e}
define S    ≔ boundary terms of bulk at ∂Λ condensing {1, m}

define H₀ ≔ bulk − R
define H  ≔ H₀ − x S − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}

claim  H : Hermitian, local
claim  dual of (R + x S) under KW(∂Λ) = S + x R

define H_explicit ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
                    − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
claim  H = H_explicit

define 𝒟 ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)
claim  𝒟 = D(ℤ₂)
```

验证 `claim H = H_explicit` 时，两边均下沉为 SIR 的平移轨道模板（`TermTemplate`），在 `weyl-canonical` 中归约为大端字节序 Pauli 正规形 `(site << 2) | code`（整体相位存于 $\mathbb{Z}_4$），逐轨道核验两者之差精确为零：

```bash
$ weylc explain --expand examples/toric_gauge_combinators.weyl
[sir.expand] bulk  := -J * sum_{v in vertices(Λ)} prod_{l ∋ v} σˣ_l
                      -J * sum_{p in plaquettes(Λ)} prod_{l ∈ ∂p} σᶻ_l
[sir.expand] R     := sum_{i in cells(∂Λ)} σᶻ_{d_i} σᶻ_{h_i} σᶻ_{d_{i+1}}
[sir.expand] S     := sum_{i in cells(∂Λ)} σˣ_{d_i}
[claim]      H = H_explicit                          ... OK (Exact, Pauli normal form)
[claim]      dual of (R + x S) under KW(∂Λ) = S + x R ... OK (Exact, boundary self-dual at x = 1)
[claim]      𝒟 = D(ℤ₂)                               ... OK (Exact, weyl-topo modular data)
```

::: tip 格式化不破坏用户表达形式
`weylc fmt` 只统一空白与 Unicode 记号，**绝不**展开高层组合子或将代码改写为正规形。正规形仅存在于编译内核内部，用于验证与推导。
:::

## Wilson 环、Polyakov 环与禁闭–退禁闭相变

格点规范理论的相结构由非局域规范不变序参量刻画。沿闭合空间回路 $C$ 定义的空间 Wilson 环写作 $W_R(C) = \operatorname{Tr}_R \prod_{\ell \in C} U_\ell$（$\mathbb{Z}_2$ 情形下即电 Wilson 环 $W_e(C) = \prod_{\ell \in C}\sigma^z_\ell$ 与对偶磁环 $W_m(\tilde{C}) = \prod_{\ell \perp \tilde{C}}\sigma^x_\ell$）。在无动力学物质场的纯规范理论中，强耦合禁闭相（$g \gg 1$）遵循面积律 $\langle W_R(C)\rangle \sim \exp(-\sigma\,\mathrm{Area}(C))$，对应线性夸克–反夸克势 $V(r) = \sigma r$ 与非零弦张力 $\sigma > 0$；弱耦合退禁闭相（$g \ll 1$）则遵循周长律 $\langle W_R(C)\rangle \sim \exp(-\mu\,\mathrm{Perimeter}(C))$，标志离散拓扑序或 $d \ge 3$ 时的连续 $U(1)$ 无质量光子相。

在有限温度 $T = 1/\beta$ 下，绕欧氏时间方向闭合的 Polyakov 环

$$P(\mathbf{x}) = \operatorname{Tr}\!\left(\prod_{\tau=0}^{N_\tau - 1} U_{(\mathbf{x},\tau),\hat{0}}\right), \qquad \langle P(\mathbf{x}) \rangle \propto e^{-\beta F_q}$$

直接测量孤立静态夸克的自由能 $F_q$，充当 $SU(N)$ 中心对称性 $\mathbb{Z}_N$ 自发破缺与禁闭–退禁闭相变的序参量。

### 柱面几何中的 Wilson 环扇区约束

在周长 $L$、高度 $W$ 的粗糙–光滑柱面（`examples/toric_boundary.weyl`）上，下边界与上边界的 $e$-Wilson 环 $W_e^{\text{bot}} = \prod_i \sigma^z_{h_{i,0}}$、$W_e^{\text{top}} = \prod_i \sigma^z_{h_{i,W}}$ 满足精确算符恒等式：

$$\prod_{i=0}^{L-1} P_i = W_e^{\text{bot}}, \qquad \prod_{p \in \mathrm{bulk}} B_p = W_e^{\text{bot}} W_e^{\text{top}}.$$

因此在体扇区 $B_p = +1$ 内，$W_e^{\text{top}} = \prod_i P_i = (-1)^{N_m}$ 恰好等于边界 $m$ 任意子宇称！真空位于 $W_e^{\text{top}} = +1$ 扇区，而单个边界 $m$ 激发位于 $W_e^{\text{top}} = -1$ 扇区。精确对角化（ED）计算单粒子色散 $\omega_L(k)$ 时**必须**跨这两个 Wilson 环扇区相减：

```weyl
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

::: info 为何必须显式指定两端 Wilson 扇区
在同一个 $W_e^{\text{top}} = +1$ 扇区中，最低激发态是*双粒子* $m$ 激发而非单粒子激发。`weyl-oracle` 在 $(2W+2)L = 72$ 比特柱面上独立构造 Clifford/稳定子基，固定 48 个守恒的深层星与体 plaquette，再按 `(k, W_e^top)` 扇区约化，从而彻底消除多粒子谱混叠。
:::

## Kramers–Wannier 对偶与边界相变

对全局 $\mathbb{Z}_2$ 对称性做规范化即实现横场 Ising 链与对偶规范理论之间（以及粗糙与光滑边界凝聚之间）的 **Kramers–Wannier（KW）对偶**。在 $\mathbb{Z}_2$ 环面码的下边界 $\partial\Lambda$ 上，体 $+1$ 扇区内的边界算符满足精确 Ising 代数 $\tau^x_{i+1/2} = P_i$、$\tau^z_{i-1/2}\tau^z_{i+1/2} = \sigma^x_{d_i}$。在边界 KW 对偶映射 $\mathrm{KW}(\partial\Lambda)$ 下：

$$P_i \longleftrightarrow \sigma^x_{d_i}, \qquad R = \sum_i P_i \longleftrightarrow S = \sum_i \sigma^x_{d_i},$$

从而直接得出 `dual of (R + x S) under KW(∂Λ) = S + x R`。$x = 0$ 为 $\{1, e\}$ 凝聚（粗糙边界），$x \to \infty$（$\kappa_1 = \kappa_2 = 0$ 时投影至 $\sigma^x_{d_i} = +1$）为 $\{1, m\}$ 凝聚（光滑边界）。由自对偶性，连续边界相变严格位于 $x_c = 1$，属于 $c = 1/2$ Ising 普适类（$z\nu = 1$）。引入体耦合微扰 $\kappa_1 \sigma^z_{d_i} + \kappa_2 \sigma^z_{h_i}$ 后，能量为 $2J$ 与 $4J$ 的体 $e$ 任意子虚涨落破坏精确边界自对偶，从 $x\kappa_1^2$ 与 $\kappa_1^2\kappa_2$ 阶开始移动相变点 $x_c(J, \kappa_1, \kappa_2)$——这正是 Weyl 多扇区 ED 裁判所核验的 Stage B 高阶 pCUT 靶点。

## 稳定子坐标变换与 KIR 下沉

为了在不构造指数级稠密矩阵的前提下完成格点规范模型的高阶微扰与多扇区 ED，`weyl-topo` 与 `weyl-canonical` 对 $H_0$ 的独立稳定子 $\{S_j\}$ 执行**辛 Gram–Schmidt 正交化**，补全反稳定子 $D_j$（满足 $D_j^2 = \mathbb{1}$、$[D_i, D_j] = 0$、$D_i S_j = (-1)^{\delta_{ij}} S_j D_i$）与对易逻辑对 $(\bar{X}_r, \bar{Z}_r)$，使任意 Pauli 串唯一分解为：

$$P = i^\phi \prod_j D_j^{a_j} \prod_j S_j^{b_j} \prod_r \bar{X}_r^{u_r} \bar{Z}_r^{v_r}, \qquad P|s, \ell\rangle = i^\phi (-1)^{b \cdot s + v \cdot \ell} |s \oplus a, \ell \oplus u\rangle.$$

SIR 中不展开 $2^r$ 个投影子，只保留翻转掩码 $a$，在 KIR `Apply` 阶段按当前态动态计算准粒子数变化 $n = \Delta Q = Q(s', \ell') - Q(s, \ell)$：

| 微扰项 | 翻转的稳定子 | 激发能量代价（$\varepsilon_0 = 2$） | 允许的 $T_n$ 通道（$\Delta Q$） |
| :--- | :--- | :--- | :--- |
| $-x\,\sigma^x_{d_i}$ | $P_{i-1}, P_i$ | $\pm 2, 0$ | $n \in \{-2, 0, +2\}$ |
| $-\kappa_1\,\sigma^z_{d_i}$ | $A_{i,0}$ | $\pm 2J$ | $n \in \{-J, +J\}$ |
| $-\kappa_2\,\sigma^z_{h_i}$ | $A_{i,0}, A_{i+1,0}$ | $\pm 4J, 0$ | $n \in \{-2J, 0, +2J\}$ |

在 `weyl-cas` 中，KIR 项流将 $K \ge 4$ 个 63 位素数域上的系数向量、大端规范单项式与参数指数 $(x^a \kappa_1^b \kappa_2^c)$ 打包进 8 字节对齐的扁平记录中：

```rust
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,
    pub mono_len: u16,
    pub flags: u16, // 记录虚数单位奇偶次幂 (i^0 或 i^1)；负号并入 Fp 系数
}
// 内存布局: [TermHeader][coeff: [u64; K]][mono: mono_len 字节][填充至 8 字节对齐]
```

由于 `weyl-types` 在编译期已证全部 $y \ge 1$ 的深层星算符与体格面 $B_p$ 与 $V$ 严格对易，虚 $e$ 任意子只局域在 $y = 0$ 边界行内。因此 Stage A（$\kappa_1 = \kappa_2 = 0$）与 Stage B（$J \in \{1, 2\}$）均约化为准一维连通团簇展开，第 $k$ 阶仅需长度不超过 $k+1$ 的链段，使单机完成 10–15 阶精确有理重建成为现实。


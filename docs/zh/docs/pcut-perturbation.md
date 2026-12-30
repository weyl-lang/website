---
title: 高阶 pCUT、团簇展开与临界外推
description: Weyl 中由类型系统静态检查的等间距谱前提、Knetter–Uhrig 流方程有理递归、连通团簇展开、多素数域 CRT 重建、dlog-Padé 外推与独立裁判比对。
group: 凝聚态物理
subgroup: 量子多体与微扰
order: 6
---

微扰连续幺正变换（pCUT）能够在精确算术下逐阶把微扰量子多体哈密顿量变换为准粒子数守恒的有效哈密顿量 $H_{\mathrm{eff}}$。然而在实际科研代码中，如果未微扰谱并非等间距、团簇嵌入因子算漏一个对称性因子，或者浮点舍入破坏了高阶 Padé 极点，整条微扰流水线往往会静默给出错误结果。

Weyl 把整条流水线——从编译期谱前提检查、流方程有理递归、连通团簇展开、素数域重建，到 dlog-Padé 临界外推与独立裁判比对——统一为一条可验证的编译管线（完整示例见 `examples/toric_boundary.weyl`）。

## 等间距谱前提的静态检查（`T-Pcut`）

标准 pCUT 要求未微扰哈密顿量 $H_0$ 具有下有界的等间距谱，并且微扰 $V$ 能分解为有限个改变准粒子数的算符 $T_n$：

$$H = E_{\mathrm{ref}} + \varepsilon_0 \left( Q + \sum_{n=-N}^{N} \lambda \, T_n \right), \qquad [Q, T_n] = n \, T_n,$$

其中 $Q$ 的本征值为非负整数 $0, 1, 2, \dots$，$\varepsilon_0 = 2 \cdot \gcd(H_0 \text{ 各项系数})$ 是唯一的能量量子。

在 `examples/toric_boundary.weyl` 中，粗糙–光滑 $\mathbb{Z}_2$ Toric Code 柱面的体耦合 $J$ 声明为正整数：

```weyl
given  J : positive integer
given  x, κ₁, κ₂ : small parameter

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define V  ≔ − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
define H  ≔ H₀ + V

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1
```

`expand … of H around H₀` 确定了拆分：$V = H - H_0$，逐项计算。各项按规范算符与求和域匹配，与书写方式无关，因此 `define H ≔ H₀ + V`、展开后的单个求和式、在两处都写出 `Z` 的求和式得到的拆分完全相同。$H$ 中没有的 $H_0$ 项以相反符号进入 $V$。不是参数多项式的系数（如 `Z / J`、`cos(θ) Z`）绝不会被舍入成 $\pm 1$，而是被标记为独立的符号占位，下游求值器因此会失败关闭，不会用错误的耦合常数计算。混合 Pauli 分次与含加法的乘积须先展开，不会被悄悄当作单位项降级。一个文件可以写多条 `expand`，每条各自降级为独立的 `SirModel`（`lower_sir_for_expand`），第二个展开永远不会用第一个展开的 $H_0$/$V$ 拆分来求值。

在编译阶段，规则 `T-Pcut` 无需展开任何希尔伯特空间矩阵即可静态验证全部前提。首先，编译器在每个区域类代表元上执行 $O(C \cdot T_0^2 \cdot R^d)$ 次辛内积检查，确认 $H_0$ 各项两两对易，一旦发现不对易项立即报错 `E0413`。接着，由 $H_0$ 中每项平方为 $1$ 且系数为整数证明存在唯一能量量子，从而确定 $\varepsilon_0 = 2$ 与 $Q = N_m + J N_e$。最后，由微扰算符对稳定子的翻转掩码直接推导出有限的 $T_n$ 分解及允许的 $\Delta Q$ 集合：$\sigma^x_{d_i} \mapsto \{-2, 0, +2\}$、$\sigma^z_{d_i} \mapsto \{-J, +J\}$、$\sigma^z_{h_i} \mapsto \{-2J, 0, +2J\}$。整数系数是实现上的限制：可公度的有理系数（如 $J = 3/2$，取 $\varepsilon_0 = 1$）同样存在公共能量量子，但 `T-Pcut` 不接受。

如果把 `J` 改为连续实数，`weylc check` 会直接拒绝并给出修复建议：

```bash
error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> examples/toric_boundary.weyl:17:15
   |
17 | define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
   |               ^^^^^^^^^ term `A` has coupling `J (continuous real)` without a certified integer weight
   | [T-Pcut] coupling `J (continuous real)` on `A` needs an integer weight in the chosen energy units
   = help: declare the coupling as `positive integer` (assumption A3), or use SW with numeric level spacings
```

## `weyl-series` 中的流方程系数递归

先归一化到无量纲哈密顿量 $\tilde{H} = Q + V/\varepsilon_0$（耦合变为 $x/2, \kappa_1/2, \kappa_2/2$，最终第 $k$ 阶物理系数乘回 $\varepsilon_0^{1-k}$），再在 `weyl-series` 中求解 Knetter–Uhrig 准粒子守恒流方程：

$$\frac{d \tilde{H}(\ell)}{d\ell} = [\eta(\ell), \tilde{H}(\ell)], \qquad \tilde{H}(\ell) = Q + \sum_{k \ge 1} \lambda^k \sum_{|\mathbf{m}|=k} F(\ell; \mathbf{m}) \, T(\mathbf{m}),$$

其中 $\mathbf{m} = (m_1, \dots, m_k)$、$M(\mathbf{m}) = \sum_i m_i$、$T(\mathbf{m}) = T_{m_1}\cdots T_{m_k}$（最右算符先作用），生成元取 $\eta(\ell) = \sum_{k,\mathbf{m}} \operatorname{sgn}(M(\mathbf{m})) F(\ell; \mathbf{m}) T(\mathbf{m})$。按字 $\mathbf{m}$ 投影得到精确常微分递归方程：

$$\frac{d F(\ell; \mathbf{m})}{d\ell} = -|M(\mathbf{m})| \, F(\ell; \mathbf{m}) + \sum_{\mathbf{m} = (\mathbf{m}_1, \mathbf{m}_2)} \big[\operatorname{sgn} M(\mathbf{m}_1) - \operatorname{sgn} M(\mathbf{m}_2)\big] F(\ell; \mathbf{m}_1) F(\ell; \mathbf{m}_2),$$

初值为 $|\mathbf{m}| = 1$ 时 $F(0; \mathbf{m}) = 1$，否则为 $0$。有效哈密顿量系数 $C(\mathbf{m}) = F(\infty; \mathbf{m})$ 仅在 $M(\mathbf{m}) = 0$ 时非零。

### 精确 $\mathbb{Q}$ 积分与磁盘缓存

求解过程中，每个 $F(\ell; \mathbf{m})$ 表示为有限精确和 $\sum_{p,q} a_{p,q} \ell^p e^{-q\ell}$（其中 $a_{p,q} \in \mathbb{Q}$、$q \in \mathbb{N}$）。乘以积分因子 $e^{|M|\ell}$ 后可直接解析积分，遇到共振项（$q = |M|$）则精确变为 $\ell^{p+1}/(p+1)$，全程无任何浮点舍入。取 $\ell \to \infty$ 极限时，只有 $q = 0$ 的项会存活，编译器借此执行收敛性自检：所有存活项必须满足 $p = 0$，一旦出现 $p > 0$ 即表明流不收敛，编译器随即作为内部错误中止。

由于 $C(\mathbf{m})$ 仅依赖允许的 $n$ 集合与阶数 $k$、与具体晶格几何无关，内核按字长 $|\mathbf{m}|$ 分层记忆化并缓存到磁盘（TFIM 在 $k=14$ 时约有 $4.8 \times 10^6$ 条序列）。例如二阶系数 $C(-N, +N) = -1/N$，乘回 $\varepsilon_0 = 2$ 便直接给出 Stage A 的精确基态能密度 $e_0 = -1 - \frac{1}{4}x^2 - \frac{1}{64}x^4 - \cdots$。

### epCUT 核心：$\mathbb{Q}(J)$ 上的非等间距谱

当 $H_0$ 的激发能没有公共能量量子时，`weyl_series::epcut` 求解同一个流方程。整数 $m_i$ 换成精确有序域 $F$ 的元素：$\mathbb{Q}$，或在一个**腔室**上取符号的 $\mathbb{Q}(J)$——腔室是 $J$ 的一个开区间，流方程依赖的每个量在其上符号不变。$V$ 分解为 $\sum_d T_d$，其中 $[H_0, T_d] = d\,T_d$、$d \in F$；每个 $F(\ell; \mathbf{m})$ 是有限和 $\sum c\,\ell^p e^{-\mu \ell}$（$c, \mu \in F$），以闭式积分。于是系数 $C(\mathbf{m})$ 是 $J$ 的精确有理函数，在整个腔室上成立。

```rust
use weyl_series::epcut::{effective_hamiltonian, Chamber, FlowField, RatFn};

// H₀ = diag(0, 1, J, 1 + J)：两个互不相关的能隙 1 与 J。
let j = RatFn::symbol();
let one = RatFn::from_i64(1);
let levels = vec![RatFn::from_i64(0), one.clone(), j.clone(), one.add(&j)];
let chamber = Chamber::new(q(1, 1), q(2, 1)).unwrap();        // 1 < J < 2
let h_eff = effective_hamiltonian(&levels, &v, 5, &chamber)?;  // h_eff[k − 1] 是 x^k 的系数
// 例如 V₀₁ = 1、V₀₂ = 2、V₀₃ = 3 时基态的二阶能移：
//   h_eff[1][0][0] = −1 − 4/J − 9/(1 + J)
```

符号在腔室内不恒定时会报错并指出“墙”的位置，而不是悄悄选一个：

```text
the chamber crosses a wall: 1 + (-1)*J vanishes at J = 1, inside the chamber (1/2, 3/2)
```

这个模块有三重核验：能量取整数时，每个流函数与 pCUT 逐项相同（$\{\pm 1, \pm 2\}$ 上长度不超过 5 的全部 1364 条序列）；在上面的双能隙谱上，对角元与教科书的 Rayleigh–Schrödinger 微扰论（由另一套递推独立算出）一致到 5 阶；在简并能级上，二阶与三阶等于 Schrieffer–Wolff 公式。

::: warning epCUT 矩阵核心与前端 pCUT
`weyl_series::epcut` 中的 `effective_hamiltonian` 作用在有限矩阵上（并用作无剪枝的独立参考流），尚未接到连通团簇 pCUT 前端：`given J : real number` 之后写 `expand … pCUT` 仍会以 `E0412` 停下。
:::

### 多子格 pCUT、倾斜场、算符 pCUT 与 $D(S_3)$ 边界相变

除单格点横场模型外，Weyl 的 pCUT 管线还覆盖以下四类场景：

- **蜂窝晶格双子格 pCUT（`examples/ising_honeycomb_pcut.weyl`）。** 每个单胞含两个格点时，Bloch 矩阵具有来自 `ω.t` 的共同对角元 $d(k)$ 与来自 `ω.t01` 的有向子格间跃迁 $b(k)$，本征值为 $d(k) \pm |b(k)|$。在 $k = 0$ 与 $(\pi, \pi)$ 处，`Δ` 与 `Eπ` 标记小正 $J$ 附近的低能支，而 `Δ.upper` 与 `Eπ.upper` 给出高能支。面对含 `kx`、`ky` 列的数据表时，`compare ω` 在每一行对低能支本征值求值。
- **均匀倾斜量子比特场。** 当 $H_0 = -\sum (x X + z Z)$ 的场强 $r = \sqrt{x^2 + z^2}$ 在所选单位下为正整数时，Weyl 将微扰 $V$ 旋入场本征基，并以能级间距 $2r$ 执行 pCUT。
- **算符 pCUT。** 显式 `pCUT of` 也接受由独立费米子占据投影、玻色子粒子数或自旋阶梯算符构成的 $H_0$，并在展开前检查组合谱是否缺级（例如 `3 c†_2 c_2` 间距为 3，而 `c†_1 c_1 + 3 c†_2 c_2` 跳过了能级 2）。算符求解器可承接前序 SW 展开产生的多项式微扰至总次数 8（要求数值跃迁且展开无扇区限制）。
- **$D(S_3)$ 边界相变（`examples/ds3_z3_boundary_pcut.weyl`、`examples/ds3_boundary_pcut.weyl`、`examples/ds3_rough_boundary_pcut.weyl`）。** 通过 `doubleCylinder`、`boundaryFields` 与 `boundaryDensity` 构造的 $\mathbb{Z}_3$、$\mathbb{Z}_2$ 与平凡子群边界分别对应 $q = 2, 3, 6$ 相变，在 $J = 2, 3$ 下给出纯 $x$ 阶数至 10、10、8 及 $(x, \kappa)$ 总阶 6 的精确有理密度、跃迁与能隙表。以 $q = 3$ 为例，$e_0$ 起始为 $-1 - x/3 - x^2/9$，$\Delta$ 起始为 $1 - 2x/3 - x^2/3$，$x\kappa^2$ 能隙系数随 $J$ 从 2 变为 3 由 $1/36$ 变为 $1/81$。周期 Potts ED 核验纯边界密度与能隙（含钉扎缺陷），原始 $\mathbb{C}[S_3]$ 边 ED 在同一柱面上对 $L = 2, 3$ 核验两个动量扇区至 6 阶。

## Schrieffer–Wolff 展开：有限簇、无限晶格与符号 $H_0$

当低能扇区由多个不可公度能标隔开（Hubbard $U$、Hund 耦合 $J$、晶体场）或未微扰谱非等间距时，扇区内的有效哈密顿量由 Schrieffer–Wolff 变换 $H_{\text{eff}} = e^{S} H e^{-S}$（$[H_{\text{eff}}, H_0] = 0$）给出。在 Weyl 中只需一条 `expand` 语句：

```weyl
model  Hubbard dimer: superexchange by a Schrieffer-Wolff expansion

units  U = 1
given  Λ : open chain of 2 sites
given  c↑, c↓ : fermion on vertices(Λ)
given  U : energy
given  t : small parameter
given  𝒢 : symmetry generated by P, S
       with P : (c↑_i, c↓_i) ↦ (c↑_{3−i}, c↓_{3−i}),
            S : (c↑_i, c↓_i) ↦ (c↓_i, − c↑_i)
given  𝒮 : spin rotations of (c↑, c↓)

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_i (c↑†_i c↑_{i+1} + c↑†_{i+1} c↑_i + c↓†_i c↓_{i+1} + c↓†_{i+1} c↓_i)
define H  ≔ H₀ + V

claim  H : Hermitian
claim  H : invariant under 𝒢
claim  H : invariant under 𝒮
claim  [c↑†_i c↑_i c↓†_i c↓_i, c↑†_i c↑_i] = 0

expand H_eff ≔ SW of H around H₀ to O(t⁵)

compare H_eff with exact spectrum
```

规则 `T-SW` 检查：$H$ 与 $H_0$ 共享受支持的几何结构（有限链、环，或有限/周期正方、三角、蜂窝晶格与柱面，支持键求和 `Σ_⟨i,j⟩`，费米子模和玻色子模各至多 64 个）；两者均厄米且费米子宇称为偶；$H_0$ 经 `units` 后既可以是数值系数，也可以由两两对易的分量组成并支持符号能量分母因式分解。无法识别的几何、不支持的符号能标约化或不支持的扇区投影报 `E0412`；非厄米微扰报 `E0301`。

在有限簇上，求和 `Σ_i` 在定义域为约束变量本身或格点集合（如 `sites(Λ)`）时遍历格点 $1..N$，也可显式写出范围或集合（`1..3`、`1..=3`、`2`、`{1, 3}`）；其余定义域都会报错停止。`weyl-series::sw` 在 $\mathbb{Q}(i)$ 上的正规序多项式中计算，支持费米子、Majorana、玻色子、自旋与量子比特的任意混合，且不要求 $H_0$ 在占据数基下对角（如交换耦合二聚体 `examples/heisenberg_dimer_sw.weyl`）。微扰通过 $\mathrm{ad}_{H_0}$ 在算符 Krylov 空间上的极小多项式按能量转移分解，支持多小参数联合展开至最高 200 阶。

```bash
$ weylc run examples/hubbard_dimer_sw.weyl
model: Hubbard dimer: superexchange by a Schrieffer-Wolff expansion
sir: 0 term template(s), 3 derive node(s)
cluster [H_eff]: 4 fermion mode(s), 0 boson mode(s), 0 spin(s), perturbation in (t)
H_eff = H₀ + … through total order 4:
  t · [−c↑†_1 c↑_2 − c↑†_1 c↓†_1 c↑_1 c↓_2 + …]
  t² · [−2 c↑†_1 c↓†_1 c↑_1 c↓_1 − 2 c↑†_1 c↓†_1 c↑_2 c↓_2 + 2 c↑†_1 c↓†_2 c↑_1 c↓_2 − …]
  t⁴ · [8 c↑†_1 c↓†_1 c↑_1 c↓_1 + 8 c↑†_1 c↓†_1 c↑_2 c↓_2 − 8 c↑†_1 c↓†_2 c↑_1 c↓_2 + …]
  reduced by 𝒢 (order 8), 7 invariant operators:
  expanded on orbit representatives of 𝒢 (largest operator stored: 8 terms)
    O1 = c↑†_1 c↑_2 + c↓†_1 c↓_2 + c↑†_2 c↑_1 + c↓†_2 c↓_1
    …
    O7 = c↑†_1 c↓†_2 c↓_1 c↑_2 + c↓†_1 c↑†_2 c↑_1 c↓_2
  on P₀ (9 states = 2·0 ⊕ 2·½ ⊕ 1 under 𝒮) the symmetry allows 7 independent couplings; H_eff uses 3
  t · [−O1 − O2 − 2 O3]
  t² · [−2 O4 − 2 O5 + 2 O6 − 2 O7]
  t⁴ · [8 O4 + 8 O5 − 8 O6 + 8 O7]
SW checks cover modular trace identities and splitting moments on the sampled parameter rays and H₀ manifolds.
verdict [oracle.sw_spectrum]: Pass
error budget of H_eff:
  truncation O(t^5) (form of the remainder only)
  no bound on the total
```

（较长的算符方括号在此用 `…` 省略；传入 `--hide-effective` 或 `--hide-observables` 可精简文本输出。）在半满 Néel 构型上，二阶系数给出超交换 $J = 4t^2/U$，四阶系数重现精确单重态能量展开 $-4t^2/U + 16t^4/U^3$。

`compare H_eff with exact spectrum` 调用不与展开共享代码的 `oracle.sw_spectrum`：它用独立的 Jordan–Wigner 符号在 Fock 空间重建 $H$ 与 $H_{\text{eff}}$，在多个 63 位素数模算术下验证各阶与 $H_0$ 对易，并在采样射线与各个 $H_0$ 能量流形上比对群/自旋加权迹恒等式 $\operatorname{Tr} g (\vec S^2)^m H^k$ 及劈裂矩。超过 20 个费米子模或含玻色子时，裁判逐个 $H_0$ 流形检查，并配合连通链足迹检验排除非法单项式。

### 晶格 SW 与自旋交换/谱权重读出

在平移不变晶格（周期链以及正方、三角、蜂窝晶格）上，SW 通过连通团簇展开返回每单胞有效哈密顿量——例如半满正方/三角 Hubbard 模型到 $t^4/U^3$ 的超交换与四自旋环交换（`examples/hubbard_square_sw.weyl`、`examples/hubbard_triangular_sw.weyl`），以及交替 Heisenberg 链的基态能与三重态色散（`examples/heisenberg_alternating_sw.weyl`）。

- **晶格核验。** 晶格 SW 同时运行连通支撑与子团簇扣除自检（`series.self_check`），并在 `weyl-oracle` 的 `oracle.sw_spectrum` 中执行独立的有限片晶格装配检查（遇到不支持的形状时返回 `Unsupported` 而非伪通过）。受检阶次与截断记录在 `sectors.coefficient_coverage` 中。
- **自旋投影与观测量。** `spin_exchange`、`spin_chirality` 与 4/6 格点 `ring_exchange` 将 $H_{\text{eff}}$ 投影到每格点一费米子子空间，并验证投影算符与总自旋 $S^x$、$S^y$ 精确对易。`I(k) ≔ one-particle weight of M in H_eff`（及交叉权重 `… of M with N in H_eff`）将观测量变换至同一 SW 标架；复跃迁幅与复权重的虚部通过 `ω.t[δ].im` 与 `I.w[Δ].im` 读出。

### 符号 $H_0$ 分母与低能 $\mathrm{SU}(2)$ 自旋流形

对 $H_0$ 分量两两对易且谱为有理数的有限费米子簇，SW 在能量分母中精确保留符号参数（如 $U$ 与 Hund $J$）。通过 `spin_manifold(H_eff, N, param, val, …)` 给出有理参考点以选定固定粒子数的基态本征子空间，后续系数与断言仍保留完整的有理函数参数依赖（`examples/spin_symbolic_sw.weyl`、`examples/spin_manifold_sw.weyl`、`examples/spin_orbital_manifold.weyl`、`examples/kanamori_symbolic_sw.weyl`）：

```weyl
define M  ≔ spin_manifold(H_eff, 2, U, 3)
define J2 ≔ spin_dot(M, 1, 2)
define T4 ≔ spin_moment(M, 2, 4)
claim  J2 = 4/U
claim  T4 = J2²
```

| 操作 | 返回结果 |
| --- | --- |
| `spin_dimension(M)` | 低能态维数 |
| `spin_invariant_dimension(M)` | $\mathrm{SU}(2)$ 交换子代数维数（独立不变算符个数） |
| `spin_multiplicity(M, j)` | 自旋 $j/2$ 多重态的重数 |
| `spin_entry(M, j, a, b, …)`、`spin_entry_im(M, j, a, b, …)` | 自旋 $j/2$ 块内第 $(a, b)$ 矩阵元的实部/虚部（从 0 编号） |
| `spin_dot(M, k, …)` | 当流形为两个固定自旋直积时 $(\mathbf{S}_1 \cdot \mathbf{S}_2)^k$ 的系数 |
| `spin_moment(M, p, …)` | 含磁简并度的 $\operatorname{Tr}(M^p)$ 系数（$0 \le p \le 32$） |

每一阶都在 Fock 空间的全部阶梯向量上重建（以正交最高权度规 $G$ 验证 $H^\dagger G = G H$，任何向正交补空间的泄漏均直接报错），形式有效域（能隙为正且 SW 分母非零）写入 `pipeline.spin_manifolds` 与 `pipeline.symbolic_observables`。

### 自旋-1 二聚体交换与多轨道张量读出

当两个轨道双重态经 `given 𝒮 : spin rotations of (a↑, a↓, b↑, b↓)` 同步旋转时（`examples/kanamori_dimer_sw.weyl`），Weyl 核验九个直积三重态恰好张成 $N = 4$ 的 $H_0$ 基态空间并检查子空间泄漏，再由 `triplet_constant`、`triplet_bilinear` 与 `triplet_biquadratic` 读出双线性–双二次自旋-1 哈密顿量 $C + J(\mathbf{S}_1 \cdot \mathbf{S}_2) + B(\mathbf{S}_1 \cdot \mathbf{S}_2)^2$（例如 `triplet_biquadratic(H_eff, 2, 2)` 给出 $t_a^2 t_b^2$ 系数 $-64/375$）。

对于一般多轨道自旋–轨道模型（即使自旋–轨道耦合破缺 $\mathrm{SU}(2)$），`spin_orbital(H_eff, site, orbital, spin, …, n)` 在自旋旋转声明固定的局域基下直接读出任意张量系数（双轨道时用 `0..3` 表示 $I, X, Y, Z$，$d$ 轨道时采用广义 Gell-Mann 编号）。

### 推导链、`inverse_fourier` 与组合级数

Weyl 支持跨方法、跨表象与跨能标组合推导：

- **链式算符推导（`examples/chained_operator.weyl`）。** 可将 SW 有效算符直接送入算符 pCUT，用 `fourier of Second` 转入动量空间，或用 `inverse_fourier of Band` 回到实空间后再继续展开；`starting at order N` 指定展开起始阶。只有 SW 为 `dress` 提供生成元。
- **组合级数（`examples/combined_series.weyl`）。** 量纲与参数设置一致的实单变量级数可作算术组合（如 `define Mean ≔ (A + B) / 2`），保留公共已知阶次并自动把两路展开登记为上游依赖。
- **多尺度 SW（`examples/multiscale_sw.weyl`）。** 第二次 SW 可把第一次展开得到的有效哈密顿量作为参考 $H_0$（带如 $t^2$ 的符号分母），用 `dress` 将探针算符变换到同一标架，并在误差预算中保留第一步的截断不确定度。

## 实验数据比对、参数反演与 $\mathrm{La}_2\mathrm{CuO}_4$ 自旋波闭环

pCUT 与 SW 的理论预言可直接对照实验数据拟合与检验，支持物理单位换算（`units U = 1 eV`、`units h = meV = 1`；支持 `eV`、`meV`、`μeV`、`deg` 与倒格矢单位 `rlu`）、行间相关矩阵与共享参数不确定度传播：

```weyl
units  U = 1 eV
expand H_eff ≔ SW of H around H₀ to O(t⁵)
expand H_nn  ≔ SW of H around H₀ to O(t³)
define ω    ≔ spin_wave_dispersion(H_eff, 118/100)
define ω_nn ≔ spin_wave_dispersion(H_nn, 118/100)

given LCO_K10 : data from "la2cuo4_spin_wave_10k.dat" with columns kx in rlu, ky in rlu, E ± sigma in meV
estimate (t, U) from ω with E of LCO_K10 by least squares
compare ω against ω_nn with E of LCO_K10 at U = 22/10
compare ω with E of LCO_K10 at t = 3/10, U = 22/10 within 2σ
```

- **$\mathrm{La}_2\mathrm{CuO}_4$ 基准（`examples/la2cuo4_spin_wave.weyl`）。** 四阶正方 Hubbard 交换结合线性自旋波（`spin_wave_dispersion`）由五组恒定 $Q$ 扫描拟合得 $10\,\mathrm{K}$ 下 $(t, U) = (0.306, 2.294)\,\mathrm{eV}$、$295\,\mathrm{K}$ 下 $(0.334, 2.984)\,\mathrm{eV}$（对照 Coldea et al. (2001) 报告的 $(0.30, 2.2)$ 与 $(0.33, 2.9)\,\mathrm{eV}$）。固定 $U = 2.2\,\mathrm{eV}$ 时，$10\,\mathrm{K}$ 数据支持四阶展开优于最近邻交换，$\Delta\mathrm{AIC} = 31.84$（计入理论诊断后为 $12.44$）。
- **最小二乘选项与多模型比对。** `estimate` 最多同时估计五个参数，支持 `plus offset`、外部广义最小二乘 `by least squares backend python_gls seed S samples M`，并可将拟合参数及其协方差经 `compare … using J estimated with E of K` 传播到下游检验。`compare` 支持多个 `against` 竞争模型，在有无理论诊断两种口径下执行 AIC 比对。
- **遗漏相互作用与排除归因。** 声明 `given J_perp : omitted interaction "interchain coupling" at scale 1/5 on H_eff`（或 `model assumption`）会将被忽略的物理项沿误差格传播至 `suspected_assumptions`，当实验数据排除理论预言时自动按优先级列出最可能负责的遗漏项。

## 连通团簇展开（LCE）与素数域重建

由于 $H_{\mathrm{eff}}$ 满足团簇可加性，热力学极限下的广延观测量通过有限连通图 $c$ 上的包含–排除求得：

$$O_{\mathrm{bulk/bdy}} = \sum_{c \in \mathcal{G}_{\le k}} \frac{L(c)}{|\mathrm{Aut}(c)|} \, \tilde{O}(c), \qquad \tilde{O}(c) = O(c) - \sum_{c' \subsetneq c} N(c' \hookrightarrow c) \, \tilde{O}(c'),$$

其中 $L(c)$ 是每单胞嵌入数，$|\mathrm{Aut}(c)|$ 是图自同构对称性因子，$\tilde{O}(c)$ 是扣除所有真子团簇 $c' \subsetneq c$ 贡献后的约化累积量。

具体到物理观测量，基态能密度 $e_0$ 通过在每个连通团簇上计算 $\langle \mathrm{vac}|H_{\mathrm{eff}}|\mathrm{vac}\rangle$，并扣除体参考常数 $E_{\mathrm{bulk}} = -J(2W+1)L$ 与真子团簇贡献得到。单粒子跳跃幅定义为 $t_\delta = \langle \delta | H_{\mathrm{eff}} | r = 0 \rangle - E_{\mathrm{vac}} \delta_{\delta,0}$，必须先减去同一团簇的总真空能 $E_{\mathrm{vac}}$ 再做子团簇包含–排除，随后在已隔离的奇 $m$ 宇称、$Q = 1$ 块中做傅里叶变换即得色散关系 $\omega(k) = \sum_\delta t_\delta e^{ik\delta}$。

在 `toric_boundary.weyl` 中，所有 $y \ge 1$ 的星算符与全部体格面 $B_p$ 精确守恒，这使得团簇展开坍缩为准一维结构：即便开启产生体 $e$ 激发的 $\kappa_1, \kappa_2$ 微扰，第 $k$ 阶仍只需枚举长度不超过 $k + 1$ 的边界链段。同时，耦合单项式 $x^a \kappa_1^b \kappa_2^c$ 直接编码进 KIR 项字节前缀，多变量级数得以一次性累积，完全不需要多项式插值。

### 直接有理数算术 vs. 多素数域 $\mathbb{F}_p$ CRT 重建

在数千万条团簇路径上直接使用任意精度 `BigRational` 会受限于堆分配与高频 `gcd`。`weyl-num` 改为在 $K$ 个独立的 63 位素数域 $\mathbb{F}_{p_j}$ 上并行累加 KIR 项流，最后由中国剩余定理（CRT）还原精确有理数：

| 维度 | 直接 $\mathbb{Q}$ 算术 | $\mathbb{F}_p$ + CRT 重建（`weyl-num`） |
| --- | --- | --- |
| 项累加开销 | 变长堆分配 `BigInt`，频繁约分 | 定长 `[u64; K]`（默认 $K \ge 4$，32 字节内联） |
| 分母处理 | 每项动态求最大公约数 | 由 $C(\mathbf{m})$、$\varepsilon_0^{1-k}$ 与 LCE 权重静态构造每阶公分母 $D_k$ |
| 精确性保证 | 构造即精确 | 展开前静态算出分子上界 $N_k$，取足够素数使 $\prod p_j > 2 N_k$ |
| 复相位（$\pm i$） | 两个 `BigRational` 分量 | 按实/虚键在 $\mathbb{F}_p$ 分别累加（$i^2 = -1$），末期验证虚部为零 |

::: tip 为什么必须使用先验分子上界
Weyl 在启动团簇求和**之前**就根据所有允许路径与嵌入数的绝对值和算出整数分子上界 $N_k$，并确保素数乘积 $M = \prod_{j=1}^K p_j > 2 N_k$。这样 CRT 中心整数代表除以 $D_k$ 的唯一性有严格数学保证，不依赖“多加一个素数看结果变不变”的启发式判断。
:::

## dlog-Padé 临界外推与误差格追踪

在连续量子相变点附近，单粒子能隙按 $\Delta(x) \sim (x_c - x)^{z\nu}$ 闭合，其对数导数在 $x_c$ 处有一阶极点且留数为 $+z\nu$：

$$D(x) = \frac{d}{dx} \ln \Delta(x) = \frac{-z\nu}{x - x_c} + \text{解析项} \implies \operatorname{Res}_{x = x_c} D(x) = +z\nu.$$

`estimate (x_c, zν) from Δ by dlog-Padé in x` 在 $\mathbb{Q}$ 上精确构造 $D(x)$ 的全部 $[L/M]$ 逼近式（$M \ge 1$，$L + M \le n - 1$），取扩展 Euclid 算法给出的最低次有理重建。每个逼近式在定位极点之前约去 $\gcd(P, Q)$ 并规范化为 $Q(0) = 1$；不满足 $QD - P = O(x^{L+M+1})$ 的候选被拒绝，约化后相同的只计一次。在物理半径上或以内有近乎相消的极点–零点对的逼近式视为缺陷而丢弃。最近正实极点处留数非正的逼近式描述的是发散而非能隙闭合，直接拒绝，不改取更远的极点。存活族的离散度只衡量逼近式之间的一致程度，不是 $x_c$ 的误差界。

| 逼近子 $[L/M]$ | 极点 $x_c$（Stage A，$\kappa=0$） | 留数 $z\nu$（Stage A） | Stage B 典型表现（$n = 10$，$\kappa \neq 0$） |
| --- | --- | --- | --- |
| $[0/1]$ | $1$（精确） | $1$（精确） | 低阶基线，对次领头修正敏感 |
| $[4/5]$ | $1$（约去 gcd 后） | $1$（约去 gcd 后） | 近对角主力估计 $(x_c, z\nu)$ |
| $[5/4]$ | $1$（约去 gcd 后） | $1$（约去 gcd 后） | 与 $[4/5]$ 配对衡量 `PadeSpread` |
| $[3/6]$ | $1$（约去 gcd 后） | $1$（约去 gcd 后） | 极点–零点近乎相消时丢弃 |

### 固定 $\kappa$ 的 Stage B 临界估计（`total_order_slice`）

对于多参数 Stage B 展开，`estimate` 支持带定点子句 `at J = …, κ₁ = …, κ₂ = …` 的写法：`weyl_series::total_order_slice` 在固定的正整数 $J$ 与精确有理数小参数处对 $\Delta$ 的总阶多参数级数表作精确切片，再对得到的单变量 $x$ 级数执行 dlog-Padé 外推：

```weyl
estimate (x_c, zν) from Δ at J = 1, κ₁ = 1/100, κ₂ = 1/200 by dlog-Padé in x
require uncertainty of x_c at J = 1, κ₁ = 1/100, κ₂ = 1/200 < 10⁻³
        otherwise expand to higher order
```

外推结果绑定在规范化的点限定名下（例如 `x_c @ J = 1, κ₁ = 1/100, κ₂ = 1/200`，与赋值顺序无关，并接受 Unicode 负号 `−`），并在管线报告、CLI 与 MCP JSON 输出中以 `critical_slices` 字段呈现（为空时省略）。在 $\kappa_1 = \kappa_2 = 0$ 处，切片会被核验为与 Stage A 精确一致；在任意非零 $\kappa$ 处，切片会保留每个非零 $\kappa$ 的总阶截断余项（绝不退化为纯 `Box{x: N}`）并附加 `TruncationAt` 认知来源，外推再叠加 `PadeSpread`。由于 `PadeSpread` 仅作诊断而非认证误差界，它无法通过不确定度门控；触发高阶回退时会同时提高显式 `alt_order` 与 `order`。切片估计不宣称 $J \to \infty$ 极限。

### 误差标签（`Trunc × EpiKind`）与 `require` 检查

Weyl 中每个标量与级数都携带静态误差分级 `Err = (Trunc, EpiKind)`（`weyl-types`）：

```rust
pub struct Trunc { pub vars: VarSet, pub generators: Vec<ExponentVector> } // 单项式理想 I 的 Dickson 基
pub struct EpiKind { pub sources: SourceSet, pub method: EpiMethod }     // 如 PadeSpread(dlog-Pade)
pub struct Err { pub trunc: Trunc, pub epi: EpiKind }
```

其中 `Trunc` 以余项单项式理想 $I$ 的极小生成元反链（Dickson 基）精确表示截断形状，如 `Box{x: 16}` 或 `Total{(x, κ₁, κ₂): 11}`。对两个截断级数 $a = a_0 + O(I)$ 与 $b = b_0 + O(J)$，加法余项为 $I + J$，乘法则遵循保守理想传播规则：

$$I_{ab} = I \cdot \mathrm{SuppIdeal}(b_0) + J \cdot \mathrm{SuppIdeal}(a_0) + I J,$$

即使已知部分 $a_0 = 0$ 或 $b_0 = 0$ 也必须保留 $IJ$ 项。另一分量 `EpiKind` 则为 dlog-Padé 结果打上 `Epi{PadeSpread(dlog-Padé)}` 标签；即便在 Stage A 中 $\Delta(x) = 2(1-x)$ 给出精确的 $D(x) = -1/(1-x)$、$x_c = 1$、$z\nu = 1$ 且离散度为零，外推来源标签也**绝不消除**——直接写 `claim x_c = 1` 会报 `E0330`，必须写成 `claim x_c ≈ 1 within 3σ`。当精度不达标时，`require ... otherwise` 会挂起当前节点并自动触发高阶回退：

```weyl
define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x
require uncertainty of x_c < 10⁻³ otherwise expand to higher order
```

## 独立裁判比对：自由费米子与 ED 残差协议

Weyl 从不单凭微扰内核自身断言正确性。`compare` 语句调用 `weyl-oracle` 中的独立裁判，直接从 HIR 原始微观哈密顿量出发，完全不复用 pCUT 的症状映射：

```weyl
compare H_eff with free fermions at κ₁ = κ₂ = 0
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

在 Stage A 中，自由费米子裁判将 14 阶以内的全部 $e_0$ 与 $t_\delta$ 有理数系数与精确解 $\omega(k) = 2\sqrt{1 + x^2 - 2x\cos k}$ 逐项比对，**容差严格为零**。进入 Stage B 后，ED 裁判在稳定子约化后的 $L = 12, W = 2$ 柱面上以 double-double 精度（约 106 位有效尾数）沿固定射线 $(x, \kappa_1, \kappa_2) = t(\alpha, \beta_1, \beta_2)$（$t \in [0.01, 0.15]$）计算真空与单粒子两扇区的能量差。[残差协议](./exact-diagonalization) 检验余项是否按 $n+1$ 阶或更快衰减。能定位出错阶次时，报告会给出 `first_bad_order`。级数保留原有误差等级。

当裁判失败（例如变异测试或漏算某长度团簇）时，`weyl-oracle` 会输出结构化遥测记录供 `weylc replay` 确定性重放：

```json
{
  "schema": "weyl.telemetry",
  "node": "cluster.eval",
  "status": "oracle_failed",
  "ir": { "layer": "KIR", "terms_peak": 48211033, "clusters": 13 },
  "oracle": {
    "kind": "ed",
    "verdict": "fail",
    "observable": "gap",
    "residual_slope": 8.9,
    "expected_slope": 13.0,
    "precision": "double-double",
    "size_L": 16,
    "first_bad_order": 9
  },
  "hints": ["terms at order 8 involve clusters of length 9 for the first time"]
}
```


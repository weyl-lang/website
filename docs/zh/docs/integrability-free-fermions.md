---
title: 自由费米子精确解与可积对照
description: 推导 Jordan–Wigner 变换、Majorana 费米子表示与 BdG 动量空间对角化，结合 Yang–Baxter 方程与 Bethe 拟设，将精确可积解作为零认知误差解析裁判验证高阶 pCUT 级数与 ED 实现。
group: 数学物理
subgroup: 可积模型
order: 12
---

在高阶多体微扰计算中，数值精确对角化（ED）不可避免地受限于有限尺寸绕圈效应与浮点舍入精度。精确可积模型——特别是可经 Jordan–Wigner 与 Bogoliubov–de Gennes（BdG）变换严格对角化的自由费米子链——提供了**零认知误差的解析裁判**。在 Weyl 中，先在 Stage A（`examples/toric_boundary.weyl` 的 $\kappa_1 = \kappa_2 = 0$ 极限）用自由费米子裁判把符号代数内核锁死，再开启非可积体耦合进入 Stage B，是实现零误报验证的关键工程策略。

## Jordan–Wigner 变换、宇称扇区与边界条件

考虑耦合常数为 $\lambda$ 的一维横场 Ising 模型（TFIM）；在 $\mathbb{Z}_2$ 环面码的体 $+1$ 扇区中令 $\tau^x_{i+1/2} = P_i$、$\tau^z_{i-1/2}\tau^z_{i+1/2} = \sigma^x_{d_i}$ 且 $\lambda = x$，它与 $\kappa_1 = \kappa_2 = 0$ 的边界哈密顿量 $H_\partial$ 完全同构：

$$H_{\mathrm{TFIM}} = -\sum_{j=1}^L \tau^x_j - \lambda \sum_{j=1}^L \tau^z_j \tau^z_{j+1}.$$

**Jordan–Wigner（JW）变换**通过引入非局域弦算符，将自旋-1/2 映射为无自旋正则费米子（$\{c_i, c_j^\dagger\} = \delta_{ij}$、$\{c_i, c_j\} = 0$）：

$$\tau^x_j = 1 - 2 c_j^\dagger c_j, \qquad \tau^z_j = -\left(\prod_{l=1}^{j-1} (1 - 2 c_l^\dagger c_l)\right)\left(c_j + c_j^\dagger\right).$$

对内部键（$1 \le j < L$），JW 弦算符精确相消：$\tau^z_j \tau^z_{j+1} = (c_j^\dagger - c_j)(c_{j+1}^\dagger + c_{j+1})$。但在周期自旋链（$\tau^z_{L+1} = \tau^z_1$）上，首尾闭合键会保留全局**费米子宇称算符** $P_F = \prod_{j=1}^L (1 - 2 c_j^\dagger c_j) = (-1)^{N_F}$：

$$\tau^z_L \tau^z_1 = -P_F (c_L^\dagger - c_L)(c_1^\dagger + c_1).$$

由于 $[H_{\mathrm{TFIM}}, P_F] = 0$，希尔伯特空间严格分裂为两个解耦的边界条件扇区：

| 宇称扇区 | 费米子宇称 $P_F$ | 费米子边界条件 | 允许动量 $k$ | 环面码柱面对应扇区 |
| :--- | :---: | :--- | :--- | :--- |
| **Neveu–Schwarz（NS）** | $+1$（偶 $N_F$） | 反周期（$c_{L+1} = -c_1$） | $k = \pm\frac{\pi}{L}, \pm\frac{3\pi}{L}, \dots, \pm\frac{(L-1)\pi}{L}$ | 真空扇区（$W_e^{\text{top}} = +1$） |
| **Ramond（R）** | $-1$（奇 $N_F$） | 周期（$c_{L+1} = +c_1$） | $k = 0, \pm\frac{2\pi}{L}, \dots, \pi$ | 单粒子扇区（$W_e^{\text{top}} = -1$） |

::: tip 与柱面 Wilson 环扇区的精确对应
在粗糙–光滑环面码柱面的 $B_p = +1$ 体扇区中，$P_F = \prod_i P_i = W_e^{\text{bot}} = W_e^{\text{top}}$。因此自由费米子的 NS / R 边界分裂在代数上严格等价于 `weyl-oracle` 在 ED 对比中强制区分的 $W_e^{\text{top}} = \pm 1$ 扇区！
:::

## Majorana 费米子表示与 Kitaev 模型

将每个复费米子拆为两个厄米 **Majorana 算符** $\gamma_{2j-1} = c_j + c_j^\dagger$、$\gamma_{2j} = -i(c_j - c_j^\dagger)$，它们满足 Clifford 代数 $\{\gamma_a, \gamma_b\} = 2\delta_{ab}$、$\gamma_a^\dagger = \gamma_a$、$\gamma_a^2 = \mathbb{1}$。在此表象下，一维 TFIM / $p$ 波超导链即 Kitaev 链，写作

$$H_{\mathrm{KC}} = i \sum_{j=1}^L \gamma_{2j-1}\gamma_{2j} + i\lambda \sum_{j=1}^{L-1} \gamma_{2j}\gamma_{2j+1},$$

在开边界的拓扑相（$\lambda > 1$）中，两端 Majorana 算符 $\gamma_1$ 与 $\gamma_{2L}$ 与体相指数解耦，形成受拓扑保护的零能边界模。同一技巧也推广至二维蜂窝晶格上的 Kitaev 蜂窝模型 $H_{\mathrm{KH}} = -\sum_{\alpha \in \{x,y,z\}} J_\alpha \sum_{\langle i,j\rangle_\alpha} \sigma^\alpha_i \sigma^\alpha_j$：为每个格点引入 4 个 Majorana 费米子 $\sigma^\alpha_j = i b^\alpha_j c_j$ 并施加局域 $\mathbb{Z}_2$ 规范约束 $D_j = b^x_j b^y_j b^z_j c_j = +1$，键算符 $u_{ij} = i b^\alpha_i b^\alpha_j = \pm 1$ 便与 $H_{\mathrm{KH}}$ 严格对易，从而把每个磁通扇区约化为自由巡游的 $c_j$ Majorana 费米子。

在 Weyl Phase 2 的 `weyl-canonical` 中，Majorana 字与 Pauli 串共用同一 `GradedAlgebra` trait：字以有序格点-味指标列表存储，乘法通过有序归并并统计逆序数给出 $(-1)^{\mathrm{inv}}$ 费米符号，重复指标按 $\gamma_a^2 = \mathbb{1}$ 直接相消。

在表层语言中，`fermion`、`boson` 与 `Majorana` 三种场共用同一个精确正规形，即分次张量积 CAR ⊗ CCR（Majorana 模记作它自己的费米子模上的 $\gamma = c + c^\dagger$）。`define` 的厄米性与每一条括号声明都由它算出：

```weyl
model  Holstein coupling and a Majorana chain

given  Λ : open chain of 4 sites
given  c : fermion on vertices(Λ)
given  a : boson on vertices(Λ)
given  γ, η : Majorana on vertices(Λ)
given  ω, g, t : real number

define H_ph ≔ ω Σ_i a†_i a_i
define H_g  ≔ g Σ_i c†_i c_i (a_i + a†_i)
define H_K  ≔ i t Σ_i η_i γ_{i+1}
define H    ≔ H_ph + H_g + H_K

claim  H : Hermitian
claim  [a_i, a†_i] = 1
claim  [a_i, a†_j] = 0
claim  [a†_i a_i, c†_i c_i] = 0
claim  [γ_i, η_i]₊ = 0
claim  [γ_i, γ_i]₊ = 2
claim  [i γ_i η_i, i η_j γ_j] = 0
```

去掉 `H_K` 中的因子 `i`，或把位移 `a_i + a†_i` 换成 `a_i`，`claim H : Hermitian` 会以 `E0301` 失败；声明 `[a_i, a†_i] = 0` 或 `[γ_i, γ_i]₊ = 0` 会以 `E0340` 失败。

<Badge type="warning" text="设计稿" /> Kitaev 蜂窝模型的规范固定解法（磁通扇区与投影 $D_j = +1$）目前还无法表达；被检查的只是上面的算符代数。

## Bogoliubov–de Gennes（BdG）动量空间对角化

在给定宇称扇区内作傅里叶变换 $c_j = \frac{1}{\sqrt{L}}\sum_k e^{ikj} c_k$，$H_{\mathrm{TFIM}}$ 分解为 $(k, -k)$ 配对的 $2 \times 2$ Nambu–BdG 块：

$$H_{\mathrm{TFIM}} = \sum_{k > 0} \begin{pmatrix} c_k^\dagger & c_{-k} \end{pmatrix} \underbrace{2\begin{pmatrix} 1 - \lambda \cos k & -i \lambda \sin k \\ i \lambda \sin k & -(1 - \lambda \cos k) \end{pmatrix}}_{H_{\mathrm{BdG}}(k)} \begin{pmatrix} c_k \\ c_{-k}^\dagger \end{pmatrix}.$$

作幺正 Bogoliubov 旋转 $\eta_k = \cos\frac{\theta_k}{2}\, c_k - i \sin\frac{\theta_k}{2}\, c_{-k}^\dagger$（其中 $\tan\theta_k = \frac{\lambda \sin k}{1 - \lambda \cos k}$）即得对角形式 $H_{\mathrm{TFIM}} = \sum_k \epsilon_k \left(\eta_k^\dagger \eta_k - \frac{1}{2}\right)$，单粒子精确色散与热力学极限基态能密度为：

$$\epsilon_k = 2\sqrt{1 - 2\lambda \cos k + \lambda^2}, \qquad e_0(\lambda) = -\frac{1}{2\pi}\int_0^{2\pi} \sqrt{1 - 2\lambda \cos k + \lambda^2}\,dk = -\frac{2}{\pi}(1+\lambda)\,E\!\left(\frac{2\sqrt{\lambda}}{1+\lambda}\right),$$

其中 $E(m)$ 为第二类完全椭圆积分。将 $e_0(\lambda)$ 与 $\epsilon_k$ 展开为关于 $\lambda$ 的形式幂级数，每阶均给出精确有理数系数：

$$e_0(\lambda) = -1 - \frac{1}{4}\lambda^2 - \frac{1}{64}\lambda^4 - \frac{1}{256}\lambda^6 - \frac{25}{16384}\lambda^8 - \frac{49}{65536}\lambda^{10} - \cdots$$

单粒子能隙 $\Delta(\lambda) = \epsilon_{k=0} = 2(1 - \lambda)$ 的精确对数导数为 $\frac{d}{d\lambda}\ln\Delta(\lambda) = -\frac{1}{1-\lambda}$。最简 $[0/1]$ dlog-Padé 即给出 $x_c = 1$、$z\nu = 1$ 且族内离散度为零，但 Weyl 依然保留 `Epi{PadeSpread(dlog-Padé)}` 外推标签，绝不因离散度为零而将其提升为 `Exact`。

### 实空间跳跃振幅 $t_\delta(\lambda)$ 的精确闭式级数

为把动量空间色散与实空间 pCUT 跳跃振幅 $t_\delta = \langle \delta | H_{\mathrm{eff}} | r = 0 \rangle - E_{\mathrm{vac}} \delta_{\delta,0}$ 逐项比对，将根式分解为全纯与反全纯因子之积：

$$\epsilon_k = 2(1 - \lambda e^{ik})^{1/2}(1 - \lambda e^{-ik})^{1/2} = 2 \sum_{m=0}^\infty \sum_{n=0}^\infty \binom{1/2}{m}\binom{1/2}{n} (-\lambda)^{m+n} e^{i(m-n)k}.$$

提取 $e^{ik\delta}$（$\delta \ge 0$）的傅里叶系数即得每个跳跃距离 $\delta$ 的精确有理级数：

$$t_\delta(\lambda) = 2 (-\lambda)^\delta \sum_{m=0}^\infty \binom{1/2}{m}\binom{1/2}{m+\delta} \lambda^{2m}, \qquad \binom{1/2}{n} = \frac{(-1)^{n-1}}{4^n (2n - 1)} \binom{2n}{n}.$$

| 跳跃通道 | 截断至 $O(\lambda^6)$ 的精确有理级数 | 首次出现的团簇长度 |
| :--- | :--- | :---: |
| 在位能 $t_0(\lambda)$ | $2 + \frac{1}{2}\lambda^2 + \frac{1}{32}\lambda^4 + \frac{1}{128}\lambda^6 + \cdots$ | $1$ |
| 最近邻 $t_1(\lambda)$ | $-\lambda + \frac{1}{8}\lambda^3 + \frac{1}{64}\lambda^5 + \cdots$ | $2$ |
| 次近邻 $t_2(\lambda)$ | $-\frac{1}{4}\lambda^2 + \frac{1}{16}\lambda^4 + \frac{5}{512}\lambda^6 + \cdots$ | $3$ |
| 第三近邻 $t_3(\lambda)$ | $-\frac{1}{8}\lambda^3 + \frac{5}{128}\lambda^5 + \cdots$ | $4$ |

注意到 $\sum_{\delta=-\infty}^{\infty} t_\delta(\lambda) = t_0(\lambda) + 2\sum_{\delta=1}^\infty t_\delta(\lambda) = \epsilon_{k=0} = 2(1-\lambda)$，因此任意高阶 $k \ge 2$ 必满足精确求和规则 $t_0^{(k)} + 2\sum_{\delta=1}^k t_\delta^{(k)} = 0$，可立即检验团簇包含–排除权重是否存在漏项。

## Yang–Baxter 方程与 Bethe 拟设一致性检验 <Badge type="warning" text="设计稿" />

对于相互作用一维可积模型（如 Heisenberg XXZ 链 $H_{\mathrm{XXZ}} = \sum_j (\sigma^x_j\sigma^x_{j+1} + \sigma^y_j\sigma^y_{j+1} + \Delta \sigma^z_j\sigma^z_{j+1})$ 或一维 Hubbard 模型），自由费米子映射不再适用，但可积性由转移矩阵 $T(u) = \operatorname{Tr}_a \prod_j R_{aj}(u)$ 生成的无穷多守恒荷保证，其 $R$ 矩阵满足 **Yang–Baxter 方程（YBE）**：

$$R_{12}(u - v)\, R_{13}(u)\, R_{23}(v) = R_{23}(v)\, R_{13}(u)\, R_{12}(u - v).$$

含 $M$ 个磁振子的共同本征态由快度集合 $\{\lambda_1, \dots, \lambda_M\}$ 参数化，满足 **Bethe 拟设方程**（各向同性 XXX 情形 $\Delta = 1$）：

$$\left(\frac{\lambda_j + i/2}{\lambda_j - i/2}\right)^L = \prod_{\substack{l=1 \\ l \neq j}}^M \frac{\lambda_j - \lambda_l + i}{\lambda_j - \lambda_l - i}, \qquad E = E_{\mathrm{FM}} - \sum_{j=1}^M \frac{2}{\lambda_j^2 + 1/4}.$$

在 Weyl 中，Yang–Baxter 方程可在 `weyl-canonical` 中作为精确符号算符恒等式直接核验，而 Bethe 根给出的高精度本征能量则作为解析基准，在 `weyl-oracle` 中交叉检验有限尺寸 ED 与高阶微扰展开：

```weyl
model  Heisenberg XXX Yang–Baxter and Bethe check

given  u, v : spectral parameter
given  P₁₂, P₁₃, P₂₃ : permutation operators on (ℂ²)⊗³

define R(w) ≔ w · 𝟙 + i · P
claim  R₁₂(u − v) · R₁₃(u) · R₂₃(v) = R₂₃(v) · R₁₃(u) · R₁₂(u − v)

compare H_XXX on L = 12, M = 6 with bethe_ansatz_roots
        using double-double arithmetic
```

## 将精确可积解作为零误差解析裁判（`compare`）

在 `examples/toric_boundary.weyl` 中，自由费米子裁判以**严格零容差**逐项比对 pCUT 有效哈密顿量 $H_{\mathrm{eff}}$ 的基态能系数 $e_0$ 与各距离跳跃振幅 $t_\delta$：

```weyl
expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1

define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x

compare H_eff with free fermions at κ₁ = κ₂ = 0
```

```bash
$ weylc run examples/toric_boundary.weyl --stage A
[pcut.coeffs]    generated C(m) for n ∈ {-2, 0, 2} up to order 14 (4,782,969 sequences)
[kir.cluster]    evaluated linked clusters L ≤ 15 over 4 × 63-bit primes -> CRT exact
[oracle.ff]      e₀(x) through O(x¹⁴):  15/15 rational coefficients EXACT MATCH (tol = 0)
[oracle.ff]      t_δ(x) through O(x¹⁴): all hopping channels δ ∈ [0..14] EXACT MATCH
[pade.dlog]      [0/1] approximant: x_c = 1.000000, zν = 1.000000 (tag: Epi{PadeSpread(dlog-Padé)})
```

### 内核架构：`GradedAlgebra` 与 `FreeFermionOracle`

在 `weyl-canonical` 与 `weyl-oracle` 内部，Majorana 正规形归约与精确有理级数比对全程不涉及任何浮点运算：

```rust
// weyl-canonical: 统一承载 Pauli（Phase 1）与 Majorana（Phase 2）的分次代数 trait
pub trait GradedAlgebra: Clone + Ord {
    fn mul_canonical(&self, rhs: &Self) -> (PhaseZ4, Self);
    fn parity(&self) -> Grade; // Pauli 恒为 Even；Majorana 字按长度奇偶性判定
}

// Majorana 乘法：归并有序模式列表，统计逆序数得 (-1)^inv 符号，并按 gamma_a^2 = 1 相消
pub fn majorana_mul(lhs: &[u32], rhs: &[u32]) -> (i8, Vec<u32>) {
    let (mut sign, mut out) = (1i8, Vec::with_capacity(lhs.len() + rhs.len()));
    let (mut i, mut j) = (0, 0);
    while i < lhs.len() && j < rhs.len() {
        match lhs[i].cmp(&rhs[j]) {
            std::cmp::Ordering::Less => { out.push(lhs[i]); i += 1; }
            std::cmp::Ordering::Greater => {
                if (lhs.len() - i) % 2 == 1 { sign = -sign; }
                out.push(rhs[j]); j += 1;
            }
            std::cmp::Ordering::Equal => {
                if (lhs.len() - i - 1) % 2 == 1 { sign = -sign; }
                i += 1; j += 1; // gamma_a^2 = 1 相消
            }
        }
    }
    out.extend_from_slice(&lhs[i..]);
    out.extend_from_slice(&rhs[j..]);
    (sign, out)
}

// weyl-oracle: Stage A 零容差精确有理数级数裁判
pub fn verify_tfim_series(
    pcut_e0: &[Rational],
    pcut_hoppings: &BTreeMap<usize, Vec<Rational>>,
    max_order: usize,
) -> Result<(), OracleFailure>;
```

### Weyl 裁判体系对照

| 裁判类型 | 适用范围 | 精度 / 容差 | 对误差标签的影响 | 在 Weyl 中的核心职责 |
| :--- | :--- | :--- | :--- | :--- |
| **自由费米子精确裁判** | 1D TFIM / Kitaev / Stage A | 精确有理数 $\mathbb{Q}$（零容差） | 确证 `Exact` 级数系数 | 在 $O(x^{14})$ 全阶锁死 pCUT 与 KIR 正确性 |
| **Yang–Baxter / Bethe** | XXZ / 一维 Hubbard | 精确 YBE + 高精度 Bethe 根 | 确证可积性与有限尺寸谱 | 交叉核验相互作用一维模型与 ED 扇区 |
| **多扇区 ED 裁判** | 非可积 Stage B（有限 $J$） | Double-double（约 106 位尾数） | 永不升级为 `Exact` | 跨 `(k, W_e^top)` 扇区检验残差斜率 $r < L$ |
| **Schrieffer–Wolff 谱裁判** | 费米子有限簇，`expand … ≔ SW of H around H₀` | 两个 63 位素数下的精确模算术 | 确证声明的余项阶数 | 逐对称块检查块对角性与 $\operatorname{Tr} H^k$ 恒等式 |
| **dlog-Padé 外推** | 临界点 $(x_c, z\nu)$ | 精确 $\mathbb{Q}$ Padé + 族内离散度 | 始终为 `Epi{PadeSpread(dlog-Padé)}` | 从已验证级数提取相变点与临界指数 |

::: info 变异测试确保裁判不是摆设
Weyl 的 CI 流水线持续对 `weyl-oracle` 执行变异测试——刻意翻转某条 $C(m)$ 的符号、丢弃某长度的团簇，或篡改 Pauli 相位表中的一项。每个注入变异都必须在 Stage A 自由费米子裁判或 Stage B ED 残差斜率检查中失败，并准确定位 `first_bad_order`。
:::

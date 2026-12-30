---
title: 双双精度 Lanczos ED 与残差协议
description: 深入解析 weyl-oracle 如何独立构造稳定子约化、对称扇区无矩阵 MatVec、106 位 double-double Lanczos 迭代、Ritz 残差界与射线扫描对数残差斜率验证协议。
group: 符号计算与数值算法
subgroup: 数值算法
order: 18
---

在 Weyl 的验证架构中，精确对角化（Exact Diagonalization, ED）并不是“给符号计算做个大致参考”，而是一个**完全独立于待验路径的数值裁判（Oracle）**。对于 Pauli 模型（`oracle.ed`），`weyl-oracle` 直接从 HIR 微观哈密顿量出发，独立完成稳定子约化与无矩阵 `MatVec` 构造，绝不复用 pCUT 流水线中的症状映射（syndrome map）或有效 Ising 映射；对于量子双边界柱面（`oracle.double`），则读取共享的 `sir.cylinder` 与有限环提交，而不依赖 `weyl-series` 或 `weyl-topo` 推导代码——从而保证哪怕符号前端或 pCUT 变换存在系统性缺陷，ED 裁判也能将其捕捉。

::: warning ED 裁判能说明什么
ED 裁判只返回 `Pass`、`Fail(OracleDiag)` 或 `Inconclusive`，不产生带误差标签的值，也不改变被检结果的误差标签。通过 ED 只说明在尺寸 $L$ 上数值一致，不是符号推导的证明。ED 只用于判定 `compare` 断言并定位 `first_bad_order`。
:::

## 独立稳定子约化与对称扇区分解

对于粗糙–光滑柱面（周长 $L$、高度 $W$）上的拓扑序模型，原始微观比特数为：

$$N = (2W + 2)L$$

当 $W = 2, L = 6$ 时，$N = 36$，单个实数 `f64` 状态向量就需要 $2^{36} \times 8\text{ B} = 512\text{ GiB}$ 内存；当 $L = 12, W = 2$ 时，$N = 72$，直接展开原始希尔伯特空间在物理上完全不可行。因此，`weyl-oracle` 将未约化的全空间对照限定在 $W = 2, L \le 4$ 的小尺寸校验，而对大尺寸验证执行严格独立的 Clifford/稳定子约化。求解器首先直接从 HIR 原始微观哈密顿量中提取所有与微扰项对易的守恒星算符与体格算符（例如 $L = 12, W = 2$ 时可固定 $48$ 个守恒的深层星与体 $B_p$），通过辛表高斯消元独立构造 Clifford 变换，将系统约化为 $n_{\text{eff}}$ 个有效量子比特（$n_{\text{eff}} \ll N$），而绝不对非对角星算符采取在原始计算基上逐位筛选的错误做法。

在约化后的哈密顿量 `Reduced` 中，所有与 $\tilde{X}$ 型翻转项对易的 $\tilde{Z}^w$ 字（如顶边 Wilson 环 $W_e^{\text{top}}$、全局宇称、$U(1)$ 荷等）构成 $\mathbb{F}_2^{n_{\text{eff}}}$ 上的线性约束。`weyl-oracle` 求解翻转掩码矩阵在 $\mathbb{F}_2$ 上的行简化零空间，将有效希尔伯特空间划分为仿射子空间，并仅用自由比特（`free` bits）紧凑编码基矢。在此基础上，单胞平移算符 $T$ 在固定对称扇区内表现为自由比特基矢的置换 $\pi$，将轨道按动量 $k \in \{0, \pi\}$（以及点群反射宇称）块对角化后，维数可再缩减近 $L$ 倍。

```rust
// crates/weyl-oracle/src/ed.rs — 对称扇区
pub struct Sector {
    pub nf: usize,                    // 自由比特数，扇区维数 = 2^nf
    symmetries: Vec<u64>,             // F2 零空间基（每个向量拥有独立主元位）
    free: Vec<u32>,                   // 自由比特在 n_eff 中的位索引
    pivots: Vec<(u32, u64, bool)>,    // (主元位, 紧凑掩码, 本征值是否为 -1)
    pub symmetry_values: Vec<i8>,     // 各对称生成元在参考态上的本征值 (±1)
}

// crates/weyl-oracle/src/protocol.rs
pub struct SectorReport {
    pub reference: Reference,               // Vacuum 或 Particle { template }
    pub momentum: Momentum,                 // k = 0 或 k = π
    pub symmetry_values: Vec<i8>,
    pub dimension: usize,                   // 动量块实际维数
    pub loops: Vec<(String, Option<i8>)>,   // 具名 Wilson 环（如 W_e^top）本征值
}
```

## 无矩阵 `MatVec` 与跨扇区观测量

在动量块内，`BlockHamiltonian<R>` 不显式构造稀疏矩阵，而是以位压缩方式流式计算 $w = H v$：对角项（所有 $\tilde{Z}$ 字）在每个基矢上累加实数能量，非对角项（$\tilde{X}$ 字）通过位异或（`ket ^ flip_mask`）直接定位目标态索引并查表读取相位与轨道归一化系数。

为使结果与线程数无关，所有并行归约与向量内积都按固定分块尺寸 `CHUNK = 1 << 14`（16384 个元素）切分，并按块索引顺序确定性聚合：无论宿主机使用 1 线程还是 64 线程，浮点加法的结合树完全一致，结果逐位相同。

在粗糙–光滑柱面上，基态能量密度与单粒子色散必须**严格跨 Wilson 环扇区**定义：

$$e_0(L) = \frac{E_{\text{vac}}(L) - E_{\text{bulk}}(L)}{L}$$

$$\omega_L(k) = E_{\min}\!\left(k,\, W_e^{\text{top}} = -1\right) - E_{\min}\!\left(0,\, W_e^{\text{top}} = +1\right)$$

其中 $W_e^{\text{top}} = -1$ 奇扇区的最低态必须位于孤立的单粒子支（当接近多粒子连续谱时，不能把最低本征值盲目认作单粒子能隙）。协议严禁使用同一 Wilson 扇区内的激发差替代 $\omega_L(k)$，且必须在诊断报告中完整记录两端扇区与本征态标识。

## Double-Double 精度与 Lanczos 迭代

高阶微扰展开（例如总次数 $n = 10\text{–}14$）在微扰参数 $t \in [0.01, 0.15]$ 下的残差量级可达 $t^{13} \sim 10^{-26}$，远低于 IEEE 754 `f64` 的机器精度（$\epsilon_{\text{f64}} \approx 2.22 \times 10^{-16}$）。若在 `f64` 下做能量相减与级数求差，有效数字会在 $n \ge 6$ 时彻底淹没于舍入噪声中。

因此，`weyl-oracle` 将整个求解器对标量类型 `R: Real` 泛型化，提供 `f64`（低阶探测）与 `Dd`（double-double，由一对无重叠的 `(hi, lo): (f64, f64)` 构成，约 106 位有效尾数，$\epsilon_{\text{dd}} \approx 4.93 \times 10^{-32}$）两种精度。**`Precision::DoubleDouble` 统一覆盖 `MatVec`、Lanczos 迭代、重正交化、内积、三对角 Ritz 求解（Jacobi 对角化）以及跨扇区能量相减全过程**。

### 两遍重正交化与消除“幽灵本征值”

经典三项递推 Lanczos 在有限精度下会迅速丧失 Krylov 基的正交性，导致虚假的重复 Ritz 值（ghost eigenvalues）。`weyl-oracle` 从未微扰本征态 $v_1$（该扇区中 $H_0$ 的精确稳定子态）出发——每一步 Krylov 迭代天然对应约一阶微扰论，通常仅需数十步即可触及舍入底噪——并在每一步执行**两遍经典 Gram–Schmidt（CGS2）完全重正交化**，同时每隔 `reproject_every` 步向动量扇区重新投影：

```rust
// crates/weyl-oracle/src/ed.rs — Lanczos 主循环与两遍完全重正交化
pub struct LanczosOpts {
    pub max_iterations: usize,  // 默认 200
    pub max_vectors: usize,     // 内存上限控制的保留基向量数
    pub reproject_every: usize, // 默认每 4 步重投影到动量扇区
}

// 在第 m 步：w = H * v_m, alpha_m = <w, v_m>
for _ in 0..2 {
    for b in &basis {
        let c = dot(&w, b);          // 固定 CHUNK 确定性内积
        axpy_sub(&mut w, c, b);      // w <- w - c * b
    }
}
```

### 严格 Ritz 残差界与误差估计

设第 $m$ 步构造的 $m \times m$ 实对称三对角矩阵 $T_m$ 的最低 Ritz 对为 $(\theta_1, y_1)$，对应的 Ritz 向量为 $u_1 = V_m y_1$。由 Lanczos 关系 $H V_m = V_m T_m + \beta_m v_{m+1} e_m^\top$，残差范数无需额外 `MatVec` 即可精确算出：

$$\rho_m = \| H u_1 - \theta_1 u_1 \|_2 = \beta_m \, |y_{1,m}|$$

令 $g_m = \theta_2 - \theta_1$ 为最低两个 Ritz 值的谱隔离度，令 $S_m = \max_j |\theta_j|$ 为谱展宽。结合 Krylov 残差界与 Temple/Davis–Kahan 二次界，本征值绝对误差的上界估计为：

$$\delta E_m = \max\!\left(64 \, \epsilon_R \, S_m,\; \begin{cases} \min\!\left(\rho_m,\; \dfrac{\rho_m^2}{g_m}\right) & \text{if } g_m > \rho_m \\ \rho_m & \text{otherwise} \end{cases}\right)$$

当上界落入舍入底噪 $64 \epsilon_R S_m$ 或 $\beta_m \le 64 \epsilon_R S_m$ 时判定收敛。注意，Weyl **绝不预先假设** double-double 恒有 $10^{-30}$ 精度或固定的四倍运行开销，而是把实际观测到的 `error`、`residual`、`gap` 与迭代步数如实写入 `Eigenvalue<R>` 与遥测日志。

| 精度模式 | 尾数位数 | 机器精度 $\epsilon_R$ | 适用最高验证阶数（$t \sim 0.05$） | 单向量内存开销 |
| --- | --- | --- | --- | --- |
| `Precision::F64` | 53 bit | $2.22 \times 10^{-16}$ | $n \le 6$（低阶快速探测） | $8 \times \dim$ B |
| `Precision::DoubleDouble` | ~106 bit | $4.93 \times 10^{-32}$ | $n \le 16$（高阶残差斜率验证） | $16 \times \dim$ B |

### 有限尺寸缩放与内存预算估算

在粗糙–光滑柱面（$W=2$）上，独立稳定子约化叠加 $\tilde{Z}$ 对称扇区与平移群动量分块，使原本指数爆炸的希尔伯特空间降至单节点可控范围（以保留 $m = 40$ 个重正交 Lanczos 基向量估算）：

| 柱面尺寸 $(L, W)$ | 原始比特 $N$ | 原始单向量（`f64`） | 约化有效比特 $n_{\text{eff}}$ | 单动量扇区维数 $\dim$ | 40 步 Lanczos 基内存（`Dd`） |
| --- | --- | --- | --- | --- | --- |
| $(4, 2)$ | 24 | 128 MiB | 8 | $\sim 12$ | $< 8\text{ KiB}$ |
| $(6, 2)$ | 36 | 512 GiB | 12 | $\sim 36$ | $< 32\text{ KiB}$ |
| $(8, 2)$ | 48 | 2 PiB | 16 | $\sim 260$ | $\sim 166\text{ KiB}$ |
| $(12, 2)$ | 72 | $3.7 \times 10^{10}$ TiB | 24 | $\sim 3.5 \times 10^5$ | $\sim 224\text{ MiB}$ |
| $(16, 2)$ | 96 | 不可表示 | 32 | $\sim 6.7 \times 10^7$ | $\sim 43\text{ GiB}$ |

例如，水平跨度为 1、验证到 $n=12$ 阶时，周长为 12 的环在待验阶次内已可能出现绕圈贡献。将周长增大到 16 后，首个未检验阶次 13 就低于绕圈阶。

## 射线扫描与对数残差斜率协议

验证 Stage B 的多变量总次数 $n$ 级数 $S_n(x, \kappa_1, \kappa_2)$ 时，固定非零 $\kappa$ 仅扫描 $x$ 无法检验总次数截断阶。`weyl-oracle` 沿穿过原点的固定射线参数化：

$$(x, \kappa_1, \kappa_2) = t \cdot (\alpha, \beta_1, \beta_2), \qquad t \in [0.01, 0.15]$$

默认在 7 个升序采样点 $t \in \{ \tfrac{1}{100}, \tfrac{1}{64}, \tfrac{1}{40}, \tfrac{1}{25}, \tfrac{1}{16}, \tfrac{1}{10}, \tfrac{3}{20} \}$ 上求值。沿此射线，若前 $n$ 阶展开完全正确，则 ED 精确值与级数之差满足渐近律：

$$R(t) = \left| O_{\text{ED}}(L; t) - S_n(t) \right| = C_r \, t^r + \mathcal{O}(t^{r+1}), \qquad \frac{\mathrm{d}\ln R(t)}{\mathrm{d}\ln t} \xrightarrow{t \to 0^+} r$$

其中 $r > n$ 是首个未包含且沿该射线非零的阶次。协议以 $p=n+1$ 为目标斜率。若第 $p$ 阶系数为零，$r$ 可以更高。

协议按以下顺序逐道检查后才给出判定。

1. **绕圈阶。**绕环一周的连通团簇在绕圈阶 $\lceil L / s_{\max} \rceil$ 进入，其中 $s_{\max}$ 是 $V$ 模板与 $H_0$ 模板各自最大水平跨度之和（至少为 $1$）。若 $p$ 达到或超过绕圈阶，返回 `Inconclusive`，此时可增大 $L$。
2. **信噪比。**只使用满足 $|R(t)| > 10\,\delta O_{\text{num}}(t)$ 的采样点，且至少需要三个。
3. **斜率窗口。** 最小的三个有效采样点须残差同号，且两个相邻区间的双对数斜率之差不超过 $0.5$。若这三个最小采样点已经呈现出低于期望阶次 $p$ 的稳定幂律，则更宽窗口上的拟合不能覆盖这一分歧。否则，从最小采样点起取残差同号且拟合斜率与 $p$ 相差不超过 $0.3$ 的最长窗口，判为通过；稳定的三点斜率高于 $p$ 也通过。
4. **相邻阶竞争。** 若三点斜率低于 $p$ 或前四点残差变号，可用满足 $t_{i+2} \ge 1.5 t_i$（$i=0,1$）的前四点进行外推。将带符号残差除以 $t^p$，再用每对相邻点线性外推至零。只有当三个截距均有限、最大绝对值为正、极差不超过最大绝对值的 30%，且最小采样点对不再显示低阶斜率时，裁判才认可相邻阶相消并判为通过；若最小点对仍与外推结论冲突，则判为 `Inconclusive`，需要更小的微扰参数。
5. **失败判定。** 若以上检验均未通过，且前三点残差同号、斜率稳定并且不高于 $p-0.5$，则返回 `Fail`。仅当斜率与 $0$ 到 $n$ 之间某个整数相差不超过 $0.3$ 时，才报告 `first_bad_order`。其余未决情形返回 `Inconclusive`。

`t_values` 必须为正且严格递增，否则判 `Inconclusive`。射线方向按变量名与级数对齐，缺少、重复或多余的变量都会被拒绝。稳定子约化在射线上的一个一般点构建：任一采样 $t$ 下非零的项在该点都非零，因此恰好在 $t = 1$ 处为零的项不会被从约化哈密顿量中删掉。判 `Fail` 时，诊断附带 `ray_residual` 反例：拟合窗口、拟合与期望斜率，以及残差最大的采样点（见 [LLM Pass](./llm-pass)）。

```rust
// crates/weyl-oracle/src/protocol.rs — 射线残差协议的核心输出结构
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RayOutcome {
    pub observable: String,
    pub ray: Vec<String>,               // 射线方向有理向量 (α, β₁, β₂)
    pub known_order: u32,               // 待验级数的已知最高总次数 n
    pub expected_slope: f64,
    pub fitted_slope: Option<f64>,      // 有效窗口内的对数回归斜率
    pub window: Option<(f64, f64)>,     // 实际纳入拟合的 [t_min, t_max] 区间
    pub residuals: Vec<(f64, f64, f64)>,// 每个 t 点对应的 (t, exact - series, num_err)
    pub status: RayStatus,
    pub first_bad_order: Option<u32>,   // 仅在可明确区分时定位首个出错阶次
    pub note: String,
}
```

::: tip Stage A 的零容差自由费米子裁判
对于 Stage A 的无相互作用边界模型（可精确映射为自由费米子），`weyl-oracle` 提供了闭合解析裁判：
$$\omega(k) = 2\sqrt{1 + x^2 - 2x\cos k}, \qquad e_0 = -\frac{1}{2\pi}\int_0^{2\pi} \sqrt{1 + x^2 - 2x\cos k}\,\mathrm{d}k$$
该裁判直接在有理数域 $\mathbb{Q}$ 上逐阶比对 $t_\delta$ 与 $e_0$，容差严格为零，全阶覆盖 14 阶验证而无需小尺寸 ED 拟合。
:::

## 在 `.weyl` 程序与 CLI 中使用 ED 裁判

`examples/toric_boundary.weyl` 在周长为 12 的柱面上比对到总阶数 10，目标斜率为 11。

```weyl
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

加上 `--json` 运行示例，可查看流水线判定和诊断信息。

```bash
weylc run examples/toric_boundary.weyl --json
```

### 外部 ED 独立交叉复核（`weylc export-ed` 与 QuSpin `user_basis`）

当需要用独立外部求解器对约化柱面模型或有限 Schrieffer–Wolff 簇做第二实现复核时，`weylc export-ed` 会导出自包含的 `ed_model.json` 以及独立 Python 运行脚本。

- **稳定子约化柱面。** `weylc export-ed` 写出 `ed_model.json`（schema `weyl.ed-model`，保留平移映射、动量扇区、具名 Wilson 环与参考态）、`solve_ed.py`（NumPy/SciPy）与 `solve_ed_quspin.py`（QuSpin `user_basis`）。`solve_ed_quspin.py` 核验平移作用、稳定子本征值与残留 $Z$ 项未约化的 $X$ 型稳定子，对全部扇区与动量块对角化并写出带后验误差界和参考态重叠度的 `weyl.ed-energies`；随后 `weyl-oracle::check_ed_external` 严格校验该文件再执行残差斜率比对。
- **Schrieffer–Wolff 簇。** 对 SW 模型，`weylc export-ed` 写出 `ed_model.json` 与 `solve_ed_quspin.py`，并支持 `--expansion NAME`、`--cluster INDEX`（周期晶格上的 0 起始连通团簇代表元，默认最大）、`--particles N`（固定守恒费米子数）、`--boson-cutoff N`（每玻色子模最大占据数；在截断误差有界之前比对保持未决）、`--levels N`（比对最低 $N$ 条能级，默认 1）与 `--quspin`（沿止于 `--at` 的 7 点射线运行 QuSpin 并将谱与逐级判定写入 `energies.json`，一致退出 0、分歧或出错退出 1、未决退出 2）。

```bash
weylc export-ed examples/hubbard_dimer_sw.weyl --particles 2 --at t=1/10 --out ed --quspin
```

由于外部本征值属于受信任输入而非形式证明，该路径仅作为独立交叉复核，不构成证书。

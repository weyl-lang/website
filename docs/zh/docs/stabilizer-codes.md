---
title: 稳定子约化与 Wilson 环
description: Weyl 中的 Pauli 与 qudit 稳定子辛表示、辛 Gram–Schmidt 反稳定子坐标变换、非可缩 Wilson/'t Hooft 环、CSS 与分形子（X-cube）码，以及静态规范不变性诊断。
group: 凝聚态物理
subgroup: 量子信息与稳定子
order: 7
---

从二维 Toric Code 与一般 CSS 量子纠错码，到三维 X-cube 分形子（fracton）模型，所有可解对易投影子哈密顿量都共享同一代数骨架：每个局域校验算符都是 Pauli（或广义 qudit Weyl–Heisenberg）算符串。Weyl 不构造指数维稠密矩阵，而是直接在 $\mathbb{F}_2$（及 qudit 对应的 $\mathbb{F}_d$）上的**辛向量空间**中编译稳定子模型，把静态类型检查与有限尺寸精确对角化（ED）都归约为位级线性代数。

## $\mathbb{F}_2$ 与 $\mathbb{F}_d$ 上的辛表示

对 $N$ 个量子比特，任意 Pauli 串 $P = i^\phi \bigotimes_{q=0}^{N-1} X_q^{x_q} Z_q^{z_q}$ 在 `weyl-canonical` 中由相位 $\phi \in \mathbb{Z}_4$ 和二元辛向量 $v = (x \mid z) \in \mathbb{F}_2^{2N}$ 表示。算符乘法通过对稀疏有序大端 `u32` 列表 `(site << 2) | code` 做归并完成，时间复杂度 $O(|S_1| + |S_2|)$；对易性直接由辛内积判定：

$$P_1 P_2 = (-1)^{\omega(v_1, v_2)} P_2 P_1, \qquad \omega(v_1, v_2) = x_1 \cdot z_2 + z_1 \cdot x_2 \pmod 2.$$

对 $d$ 能级 qudit（`Qudit<d>`，$d$ 为素数或素数幂），广义 Pauli 算符 $X|j\rangle = |j + 1 \bmod d\rangle$ 与 $Z|j\rangle = \zeta_d^j |j\rangle$（$\zeta_d = e^{2\pi i/d}$）满足 $ZX = \zeta_d XZ$。算符串映射到向量 $v = (x \mid z) \in \mathbb{F}_d^{2N}$，交换相位为

$$P_1 P_2 = \zeta_d^{\,\omega_d(v_1, v_2)} P_2 P_1, \qquad \omega_d(v_1, v_2) = x_1 \cdot z_2 - z_1 \cdot x_2 \pmod d.$$

稳定子群 $\mathcal{S} = \langle S_1, \dots, S_m \rangle$ 是不含 $-I$ 的**迷向子空间**（所有生成元两两满足 $\omega(S_i, S_j) = 0$）。对于由 $X$ 型与 $Z$ 型校验矩阵 $H_X \in \mathbb{F}_2^{m_X \times N}$、$H_Z \in \mathbb{F}_2^{m_Z \times N}$ 定义的 CSS 码，互相对易等价于矩阵正交条件：

$$H_X H_Z^T = 0 \pmod 2, \qquad k = N - \operatorname{rank}(H_X) - \operatorname{rank}(H_Z),$$

其中 $k$ 是逻辑比特数（基态简并度 $\mathrm{GSD} = 2^k$）。

## 稳定子坐标变换（`weyl-topo` + `weyl-canonical`）

编译未微扰稳定子哈密顿量 $H_0 = -\sum_\alpha J_\alpha S_\alpha$ 时，校验项之间往往存在全局乘积约束（例如环面上的 $\prod_v A_v = 1$）。`weyl-topo` 先选出极大无关稳定子集 $\{S_1, \dots, S_r\}$ 并记录其余项的乘积关系，再通过**辛 Gram–Schmidt** 补全规范 Clifford 基，包括两类生成元：一组满足 $D_j^2 = 1$、$[D_i, D_j] = 0$ 且 $D_i S_j = (-1)^{\delta_{ij}} S_j D_i$ 的**反稳定子（Destabilizers）** $\{D_1, \dots, D_r\}$，以及与全部 $S_j, D_j$ 对易、且满足 $\bar{X}_r \bar{Z}_{r'} = (-1)^{\delta_{rr'}} \bar{Z}_{r'} \bar{X}_r$ 的**逻辑辛对** $\{(\bar{X}_1, \bar{Z}_1), \dots, (\bar{X}_k, \bar{Z}_k)\}$。

固定乘积次序后，任意 Pauli 字可唯一分解，并在症状–逻辑基态 $|s, \ell\rangle$（$s \in \mathbb{F}_2^r$，$\ell \in \mathbb{F}_2^k$）上按位运算作用：

$$P = i^\phi \prod_{j=1}^r D_j^{a_j} \prod_{j=1}^r S_j^{b_j} \prod_{r=1}^k \bar{X}_r^{u_r} \bar{Z}_r^{v_r}, \qquad P |s, \ell\rangle = i^\phi (-1)^{b \cdot s + v \cdot \ell} |s \oplus a,\, \ell \oplus u\rangle.$$

### 为什么 SIR 不展开 $2^r$ 个投影子

若在微扰展开前直接把 Pauli 微扰 $P$ 投影到各个固定 $\Delta Q = n$ 的 $T_n$ 分量，会面临 $2^r$ 个症状投影子的组合爆炸。Weyl 的 **SIR** 只保留翻转掩码 $(a, u)$ 与相位掩码 $(b, v, \phi)$；**KIR** 在每次把算符作用到具体活跃症状态 $|s, \ell\rangle$ 时，动态计算精确的能量跳变：

$$n = Q(s \oplus a,\, \ell \oplus u) - Q(s, \ell).$$

当各稳定子相互独立且能量权重为 $w_j$ 时，简化为 $n = \sum_{j: a_j = 1}(1 - 2s_j)w_j$；当存在全局乘积关系（如 $\prod_i P_i = W_e^{\mathrm{bot}}$）时，KIR 从完整 $H_0$ 能量函数求值并筛选 $T_n$。

在 `weyl-canonical` 与 `weyl-topo` 中，编译后的算符作用以紧凑的位打包 Rust 结构存储：

```rust
/// 规范稀疏 Pauli 字：每个 u32 编码 `(site << 2) | pauli_code`（X=1, Y=2, Z=3）
pub struct PauliWord {
    pub phase: u8,         // i^phase，phase ∈ {0, 1, 2, 3}
    pub ops: Vec<u32>,     // 按格点严格升序；大端字节序即字典序
}

/// 稳定子基下对症状–逻辑态 |s, l> 的位运算作用
pub struct StabilizerAction {
    pub flip_syndrome: BitVec,   // a：翻转的反稳定子 D_j 位掩码
    pub phase_syndrome: BitVec,  // b：贡献相位 (-1)^{b·s} 的稳定子 S_j 掩码
    pub flip_logical: u64,       // u：逻辑 X_r 翻转掩码
    pub phase_logical: u64,      // v：逻辑 Z_r 相位掩码
    pub phase: u8,               // 整体相位 i^phi
}
```

## 作为逻辑算符的 Wilson 环与 't Hooft 环

稳定子群的中心化子商空间 $C(\mathcal{S})/\mathcal{S}$ 由绕非可缩圈的 **Wilson 环**（携带电通量的 $Z$ 弦）与 **'t Hooft 环**（携带磁通量的 $X$ 弦）生成，其代数直接反映格点 $\Lambda$ 的拓扑与边界条件：

| 几何 $\Lambda$ | 边界类型 | 独立逻辑对数 $k$ | 非可缩环生成元 |
| --- | --- | --- | --- |
| 环面 $T^2$ | 周期 $\times$ 周期 | $2$（$\mathrm{GSD} = 4$） | $W_e^{(x)}, W_m^{(y)}$ 与 $W_e^{(y)}, W_m^{(x)}$ |
| 柱面 $S^1 \times I$ | 粗糙（$e$）– 粗糙（$e$） | $1$（$\mathrm{GSD} = 2$） | 横向 $W_m$，纵向开放 $e$ 弦 |
| 柱面 $S^1 \times I$ | 光滑（$m$）– 光滑（$m$） | $1$（$\mathrm{GSD} = 2$） | 横向 $W_e$，纵向开放 $m$ 弦 |
| 柱面 $S^1 \times I$ | 粗糙（$e$）– 光滑（$m$） | $0$（$\mathrm{GSD} = 1$） | 无（真空唯一；$W_e^{\mathrm{top}}$ 标记宇称扇区） |

### 粗糙–光滑柱面上的跨扇区单粒子态

在 `examples/toric_boundary.weyl` 的粗糙–光滑柱面（共 $N = (2W+2)L$ 个量子比特）上，定义下边界与上边界的横向电 Wilson 环：

$$W_e^{\mathrm{bot}} = \prod_{i=0}^{L-1} \sigma^z_{h_{i,0}}, \qquad W_e^{\mathrm{top}} = \prod_{i=0}^{L-1} \sigma^z_{h_{i,W}}.$$

格点上严格成立两条算符恒等式：

$$\prod_{i=0}^{L-1} P_i = W_e^{\mathrm{bot}}, \qquad \prod_{p \in \mathrm{bulk}} B_p = W_e^{\mathrm{bot}} W_e^{\mathrm{top}}.$$

在所有体格面 $B_p = +1$ 的守恒扇区内，下边界 $m$ 粒子宇称 $(-1)^{N_m} = \prod_i P_i$ 与上边界 Wilson 环严格锁定：$(-1)^{N_m} = W_e^{\mathrm{top}}$。因此真空态（$N_m = 0$）位于 $W_e^{\mathrm{top}} = +1$，而单边界 $m$ 激发（$N_m = 1$）位于 $W_e^{\mathrm{top}} = -1$。单粒子色散必须**跨 Wilson 扇区**相减：

$$\omega_L(k) = E_{\min}\!\big(k,\, W_e^{\mathrm{top}} = -1\big) - E_{\min}\!\big(0,\, W_e^{\mathrm{top}} = +1\big).$$

::: warning 常见陷阱：同扇区激发差
如果直接取同一 $W_e^{\mathrm{top}} = +1$ 扇区中的第一激发态，得到的是**双粒子**连续谱（$N_m = 2$），而不是单粒子能隙 $\Delta = \omega(0)$。Weyl 的 `compare` 语法显式指定两端扇区，防止 ED 裁判误把双粒子能隙当成单粒子色散。
:::

## CSS 码与三维分形子稳定子模型（X-Cube） <Badge type="warning" text="设计稿" />

Weyl 基于单胞模板的辛引擎无需改动即可推广到三维 **I 型分形子** CSS 模型，例如三维立方晶格 $\Lambda_3$ 上的 X-cube 模型：

```weyl
model  X-cube fracton stabilizer code on a 3-torus

given  Λ : cubic lattice on a 3-torus (Lx, Ly, Lz)
given  σ : qubit on edges(Λ)

define A_c    ≔ ∏_{l ∈ cube(c)} σˣ_l            for c ∈ cubes(Λ)
define B_v^xy ≔ ∏_{l ∋ v, l ⊥ z} σᶻ_l           for v ∈ vertices(Λ)
define B_v^yz ≔ ∏_{l ∋ v, l ⊥ x} σᶻ_l           for v ∈ vertices(Λ)
define B_v^zx ≔ ∏_{l ∋ v, l ⊥ y} σᶻ_l           for v ∈ vertices(Λ)

define H_xcube ≔ − Σ_c A_c − Σ_v (B_v^xy + B_v^yz + B_v^zx)

claim  H_xcube : Hermitian, local
claim  [A_c, B_v^xy] = 0  and  [B_v^xy, B_v^yz] = 0
claim  B_v^xy · B_v^yz · B_v^zx = 1
```

由于每个立方体 $A_c$ 与平面十字算符 $B_v^{\mu\nu}$ 只重叠 $0$ 条或 $2$ 条边，规则 `T-Comm` 在与尺寸 $(L_x, L_y, L_z)$ 无关的 $O(R^3)$ 时间内即证明全部项互相对易。平面乘积关系 $\prod_{c \in \text{plane}} A_c = 1$ 给出亚广延拓扑简并度 $\log_2 \mathrm{GSD} = 2L_x + 2L_y + 2L_z - 3$；症状分析同时直接揭示：单个 $\sigma^z_l$ 翻转相邻 4 个立方体（在膜算符四角产生不可移动的 **fracton**），而单个 $\sigma^x_l$ 沿坐标轴翻转两个十字算符（产生沿一维线运动的 **lineon**）。

## 静态对易检查、规范不变性与 `weylc` 诊断

每个算符表达式在 `weyl-types` 中都综合出五元组类型 `Op<Space, Charge, Herm, Grade, Support>`。以粗糙–光滑 Toric Code 基准为例，类型器在单胞代表元上不展开尺寸 $L$ 即可推导出精确的辛荷与守恒量收缩：

| 算符模板 | 辛内积重叠 | 推导出的任意子荷 | 对 $\mathrm{Cons}(H)$ 的影响 |
| --- | --- | --- | --- |
| $P_i = \sigma^z_{d_i}\sigma^z_{h_i}\sigma^z_{d_{i+1}}$ | 与全部 $A_v, B_p$ 偶数重叠（$\omega = 0$） | $1$（真空） | 保留于 $H_0$ |
| $\sigma^x_{d_i}$（$x$ 项） | 与 $P_{i-1}, P_i$ 重叠一点（$\omega = 1$） | $m[c_{i-1}] \oplus m[c_i]$（净荷 $1$） | 破坏 $P_i$，保持全部 $A_v, B_p$ |
| $\sigma^z_{h_i}$（$\kappa_2$ 项） | 与 $A_{i,0}, A_{i+1,0}$ 重叠一点（$\omega = 1$） | $e[v_{i,0}] \oplus e[v_{i+1,0}]$（净荷 $1$） | 将 $y = 0$ 行星算符移出 $\mathrm{Cons}(H)$ |
| $\sigma^z_{d_i}$（$\kappa_1$ 项） | 仅与 $A_{i,0}$ 重叠（$\omega = 1$） | $e[v_{i,0}]$（由粗糙边界 $\partial \Lambda$ 吸收） | 移出 $y = 0$ 行星算符，且与 $\sigma^x_{d_i}$ 反对易 |

对任意哈密顿量 $H$，类型器自动算出与 $H$ 每项均对易的极大稳定子集合 $\mathrm{Cons}(H) = \{S_\alpha \mid [S_\alpha, h] = 0 \;\forall h \in H\}$，并校验局域性（支撑直径 $\le R_{\max}$）、厄米性与显式守恒声明（`H conserves C`）。

当微扰破坏稳定子局域性、厄米性或规范不变性时，`weylc check` 在启动任何数值求解前直接给出精确的辛反例诊断：

```bash
error[E0301]: `H` is claimed Hermitian but is not
  --> toric_boundary.weyl:17:22
   |  define V ≔ − x Σ_i σˣ_{d_i} σᶻ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
   |  σˣ_{d_i} and σᶻ_{d_i} anticommute (ε = −1), so their product is anti-Hermitian (T-Mul)
   = help: use σʸ_{d_i}, or multiply by i

error[E0320]: term violates declared gauge symmetry `A_v`
  --> bad_gauge.weyl:14:18
   |  define V ≔ − h Σ_{l ∈ bulk} σᶻ_l
   |  σᶻ_l anticommutes with bulk stars A_{v₁}, A_{v₂} (ω = 1 on edge l),
   |  violating `claim H conserves A_v for v ∈ bulk`
   = help: dress σᶻ_l with matter charges, or restrict the sum to boundary dangling edges d_i

error[E0201]: operator support exceeds locality bound or crosses open boundary
  --> bad_local.weyl:11:25
   |  define W ≔ ∏_{i=0}^{L-1} σᶻ_{h_{i,0}}
   |  support diameter grows with symbolic size L (exceeds R_max = 4 unit cells)
   = help: global Wilson loops cannot enter local `H`; bind W as a sector observable instead
```

## 柱面约化与外部 ED 求解导出

对 $L = 12, W = 2$ 的粗糙–光滑柱面（共 $N = 72$ 个量子比特，单个稠密 `f64` 态矢量就需要 $2^{72} \times 8\text{ B} \approx 3.8 \times 10^{13}\text{ GiB}$ 内存），`weyl-oracle` 独立构造 Clifford 稳定子基，固定 48 个守恒的深层星与体格面 $B_p$，再结合晶格平移能量动量 $k$ 与上边界 Wilson 环 $W_e^{\mathrm{top}} = \pm 1$ 将剩余 24 个有效比特分块到可解规模。

使用 `weylc export-ed` 可将稳定子约化后的有限柱面模型直接导出为 `ed_model.json` 与独立的 `solve_ed.py`，方便用外部 NumPy/SciPy 求解器交叉复核：

```bash
$ weylc export-ed examples/toric_boundary.weyl \
    --size-l 8 --height-w 2 \
    --at J=1,x=1/10,κ₁=1/20,κ₂=-1/20 \
    --out ./ed_out
wrote ./ed_out/ed_model.json   (N=48 qubits -> 16 active qubits after 32 conserved stabilizers)
wrote ./ed_out/solve_ed.py     (sectors: k=0 W_e^top=+1, k=0 W_e^top=-1)
```

导出的 `ed_model.json` 包含约化后活跃比特上的哈密顿量项、精确的 `E_bulk` 体参考常数以及 Wilson 扇区投影掩码，使外部 Lanczos 脚本能够以完整 `f64` 或 double-double 精度复现 `weyl-oracle` 的结果：

```json
{
  "schema": "weyl.ed_model/v1",
  "geometry": { "L": 8, "W": 2, "total_qubits": 48, "active_qubits": 16 },
  "fixed_stabilizers": 32,
  "e_bulk": -40.0,
  "couplings": { "J": 1, "x": "1/10", "kappa_1": "1/20", "kappa_2": "-1/20" },
  "sectors": [
    { "name": "vacuum", "momentum_k": 0, "wilson_top": 1 },
    { "name": "one_particle", "momentum_k": 0, "wilson_top": -1 }
  ],
  "terms": [
    { "coeff": "-1", "pauli": "Z0 Z1", "label": "P_0" },
    { "coeff": "-1/10", "pauli": "X0", "label": "x*X(d_0)" }
  ]
}
```

::: tip 辛 Gram–Schmidt 的裁判独立性
为避免 `weyl-series` 与 `weyl-oracle` 共享同一实现缺陷，`weyl-oracle` 直接从 HIR 微观哈密顿量独立构造 Clifford 基：在 $\{S_j\}$ 中选取主元并找到最小权重反对易伴侣 $D_j$，按 $D_k \leftarrow D_k S_j^{\omega(D_k, D_j)} D_j^{\omega(D_k, S_j)}$ 消去与已固定对的重叠，最后将剩余 $2k$ 维辛补空间提取为逻辑对 $(\bar{X}_r, \bar{Z}_r)$。
:::

---
title: 量子自举与 IBP 约化
description: 在 Weyl 中统一表达量子力学/矩阵模型自举（Hankel 矩矩阵半正定规划）与费曼积分 IBP 约化（Laporta 算法、有限域稀疏消元与 CRT/Wang 有理重构），并用误差标签区分数值界与精确结果。
group: 高能物理与场论
subgroup: 自举与散射振幅
order: 10
status: draft
---

量子自举（Quantum Bootstrap）与费曼积分分部积分约化（Integration-By-Parts, IBP）虽分属量子多体/场论的非微扰界定与微扰散射振幅计算，但在 Weyl 编译器中共享同一套代数约化骨架：在非交换或多项式正规形下生成海量符号关系，经稀疏代数引擎与有限域算术约化，并用误差标签把启发式搜索的结果和经过验证的结果分开。按路线图，量子自举属于 Phase 2，IBP 约化属于 Phase 3，两者共同复用 `weyl-canonical`、`weyl-cas`、`weyl-num`、`weyl-tir` 以及 `weyl-mcp` 调度沙盒。

## 统一的代数约化架构

两条工作流沿同一四层 IR（`HIR → SIR → KIR → TIR`）下沉，LLM 不接触系数与代数结果，每个值携带静态误差标签 `Err = Trunc × EpiKind`。在前端类型层，`weyl-types` 与 `weyl-hir` 已提供一等承载类型 `Ty::States(StateTy)`（经 `moment_cone of H in sector S` 构造，携带 $\omega([H, \mathcal{O}])=0$ 与半正定约束并保持输入误差等级）与协变微扰语境 `Ty::Cov(CovTy)`（`Amplitude` / `LoopIntegral` / `IbpRelation`）。在符号生成阶段（HIR 与 SIR），用户在 `.weyl` 中声明算符代数或传播子族及对称性约束，由 `weyl-canonical` 将算符乘积或位移关系规约至规范形式（Weyl 序玻色/费米字、迹字或位移单项式）。进入稀疏约化阶段（KIR）后，`weyl-cas` 借助 8 字节对齐扁平项流与 63 位素数域算术（`weyl-num::Fp`）处理千万级稀疏关系。最终在 TIR 后端，经验证的约束块分别通过 `TirKernel::SdpBlock`（导出为外部 SDPB 的输入文件）或 `TirKernel::IbpSystem`（有限域稀疏消元与有理重构）下沉，严格区分 `Exact` 与认知误差标签。

## 第一部分：量子力学与矩阵模型自举

### 矩矩阵半正定性与对易子递推

给定厄米哈密顿量 $H$ 与有限算符基 $\{\mathcal{O}_1, \dots, \mathcal{O}_K\}$，任意物理态 $|\psi\rangle$ 必满足 $K \times K$ Gram / Hankel 矩矩阵的半正定约束：

$$\mathcal{M}_{ij} = \langle \psi | \mathcal{O}_i^\dagger \mathcal{O}_j | \psi \rangle \succeq 0, \qquad \sum_{i,j=1}^K c_i^* \mathcal{M}_{ij} c_j = \left\| \sum_{i=1}^K c_i \mathcal{O}_i |\psi\rangle \right\|^2 \ge 0.$$

对能量本征态 $H|\psi\rangle = E|\psi\rangle$，两条精确代数恒等式将高阶矩折叠为极少数自由参数：

$$\langle [H, \mathcal{O}] \rangle = 0, \qquad \langle H \mathcal{O} \rangle = E \langle \mathcal{O} \rangle.$$

以一维非谐振子 $H = p^2 + x^2 + g x^4$（$[x, p] = i$）为例，取 $\mathcal{O} = x^s p$ 并联立对易子恒等式，即可推得位置矩的精确线性递推关系：

$$4 t E \langle x^{t-1} \rangle + t(t-1)(t-2) \langle x^{t-3} \rangle - 4(t+1) \langle x^{t+1} \rangle - 4 g (t+2) \langle x^{t+3} \rangle = 0.$$

结合宇称对称性（$\langle x^{2k+1}\rangle = 0$）与归一化（$\langle 1 \rangle = 1$），`weyl-canonical` 在符号层即可把全部偶次矩 $\langle x^{2k}\rangle$ 唯一表示为 $(E, \langle x^2 \rangle)$ 的多项式。对于势能为 $W(M)$ 的大 $N$ 厄米矩阵模型，同一机制直接作用于单迹算符基 $\mathcal{O}_i = \operatorname{Tr}(M^{n_i})$ 与 Schwinger–Dyson 环方程：

$$\left\langle \operatorname{Tr}\!\left(W'(M) M^n\right) \right\rangle = \sum_{k=0}^{n-1} \left\langle \operatorname{Tr} M^k \right\rangle \left\langle \operatorname{Tr} M^{n-1-k} \right\rangle \qquad (N \to \infty).$$

### 在 `.weyl` 中声明自举约束

```weyl
model  Anharmonic oscillator quantum bootstrap

given  x, p : canonical pair with [x, p] = i
given  g    : positive real
given  E    : real parameter

define H ≔ p² + x² + g x⁴
claim  H : Hermitian

define basis(K) ≔ { x^k : 0 ≤ k ≤ K }
define M(K)     ≔ hankel_matrix(basis(K))
                  reduced by ⟨[H, O]⟩ = 0, ⟨H O⟩ = E ⟨O⟩, parity(x ↦ −x)

estimate feasible_region(E, ⟨x²⟩) from M(K) ⪰ 0
         at g = 1, K ∈ {4, 6, 8, 10}
         via TirKernel::SdpBlock
require  width(E_0) < 10⁻⁶ otherwise increase K
```

编译期间，KIR 在 $\mathbb{Q}[E, \langle x^2 \rangle, g]$ 上构造符号矩矩阵块 $\mathcal{M}(K)$，用非交换正规形消去冗余矩后再下沉至 `TirKernel::SdpBlock`：

```bash
$ weylc run examples/anharmonic_bootstrap.weyl
[kir.canon]   reduced 20 moments to 2 free parameters (E, ⟨x²⟩) ... Exact
[tir.sdp]     K = 4  | E_0 ∈ [1.384102, 1.401820]  (tag: Epi{sdpb})
[tir.sdp]     K = 6  | E_0 ∈ [1.392310, 1.392401]  (tag: Epi{sdpb})
[tir.sdp]     K = 8  | E_0 ∈ [1.3923514, 1.3923519] (tag: Epi{sdpb})
[tir.sdp]     K = 10 | E_0 ∈ [1.39235163, 1.39235165] (tag: Epi{sdpb}, width = 2.0e-8 < 1e-6)
```

::: warning 认知误差界永不升级为 `Exact`
尽管符号矩递推本身属于 `Exact`，但 SDP 求解器依赖有限截断维数 $K$ 与内点法浮点/高精度迭代。因此这些区间端点都带外部来源 `Epi{sdpb}`：区间宽度再小，也只是数值求解的结果，不是形式证明，不会变成 `Exact`。
:::

## 第二部分：费曼积分的 IBP 约化

### IBP 恒等式、Syzygy 方程与主积分

在维数正规化（$d = 4 - 2\epsilon$）下，具有 $m$ 个传播子 $D_1, \dots, D_m$ 的 $L$ 圈费曼积分族由整数幂次向量 $\mathbf{a} = (a_1, \dots, a_m) \in \mathbb{Z}^m$ 索引：

$$I(a_1, \dots, a_m) = \int \prod_{j=1}^L \frac{d^d \ell_j}{i \pi^{d/2}} \frac{1}{D_1^{a_1} \cdots D_m^{a_m}}.$$

由于维数正规化中全导数积分恒为零，任意由圈动量与外动量构成的矢量 $v^\mu$ 都给出一条 **IBP 恒等式**：

$$\int \prod_{j=1}^L \frac{d^d \ell_j}{i \pi^{d/2}} \frac{\partial}{\partial \ell_i^\mu} \left( \frac{v^\mu}{D_1^{a_1} \cdots D_m^{a_m}} \right) = 0.$$

求导展开后得到移位积分 $I(\mathbf{a} + \Delta\mathbf{a})$ 之间在有理函数域 $\mathbb{Q}(d, s_{ij}, m_k^2)$ 上的线性方程。构造这套稀疏线性系统主要有两条互补路径。其一是经典的 Laporta 算法：按设定的复杂度 $(r, s)$（正幂次之和 $r$ 与分子不可约标量积负幂次之和 $s$）播撒整数种子 $\mathbf{a}$，依扇区与权重排序后执行稀疏高斯消元，从而将任意目标积分表示为有限个**主积分（Master Integrals）** $\{I_\alpha\}_{\alpha=1}^r$ 的线性组合：

$$I(\mathbf{a}) = \sum_{\alpha=1}^r c_\alpha(d, \mathbf{s})\, I_\alpha.$$

其二是引入 Syzygy 方程以抑制方程规模膨胀。朴素 IBP 矢量往往会将分母幂次抬高（$a_j \to a_j + 1$），引入大量双传播子导致系统维数急剧扩张；若预先施加多项式合冲（syzygy）条件

$$\sum_{i=1}^L P_i^\mu(\ell, p) \frac{\partial D_j}{\partial \ell_i^\mu} = c_j(\ell, p)\, D_j \qquad (\forall j \in \{1, \dots, m\}),$$

便可使分母增量 $D_j^{a_j+1}$ 与分子中的 $D_j$ 精确抵消，把线性系统严格限制在单位幂次传播子子空间内，将矩阵维数缩减数个数量级。

### 有限域稀疏消元与有理重构

多圈 IBP 系统常含 $10^6$–$10^8$ 条稀疏方程，直接做有理函数消元会遭遇灾难性的中间项膨胀。Weyl 在 `weyl-cas` 与 `weyl-num` 中复用了与高阶 pCUT 同源的有限域管线：首先在多个 63 位素数 $p_j < 2^{63}$ 上采样运动学不变量 $(d, \mathbf{s})$，借助 Montgomery 形式的 `weyl-num::Fp` 执行稀疏高斯消元；接着结合先验次数界，通过 Thiele/Newton 插值恢复 $c_\alpha(d, \mathbf{s}) \pmod{p_j}$，跨素数执行中国剩余定理（CRT）合并，并在模数乘积满足 $M > 2ND$ 时用 Wang 算法还原 $\mathbb{Q}$ 上的精确系数。重构出的有理函数随后会代回 $\mathbb{Q}(d, \mathbf{s})$ 上的原始符号 IBP 恒等式（或经超出高度界的独立素数校验），唯有全部通过后才会授予 `Exact` 标签。

```weyl
model  Two-loop massless double-box IBP reduction

given  d, s, t   : rational parameter
given  ℓ₁, ℓ₂    : loop momentum in dim d
given  p₁, p₂, p₃ : external momentum with p₁² = p₂² = p₃² = 0, (p₁+p₂)² = s, (p₂+p₃)² = t

define D ≔ [ ℓ₁², (ℓ₁−p₁)², (ℓ₁−p₁−p₂)², ℓ₂², (ℓ₂−p₃)², (ℓ₂−p₁−p₂)², (ℓ₁+ℓ₂)²,
             (ℓ₁−p₃)², (ℓ₂−p₁)² ]

define I(a₁..a₉) ≔ feynman_integral(D, [a₁..a₉])
define syz       ≔ syzygy_ibp(D, no_doubled_propagators)

solve  reduce I(1,1,1,1,1,1,1,−2,−1) to master_integrals
       using syz, laporta_ordering(sector, dots, isp)
       over Fp(63-bit) with CRT + Wang reconstruction
```

### 沙盒化的 LLM 调度（不触碰代数）

在两条管线中，`weyl-mcp` 代理只负责优化搜索与消元策略，没有任何写入系数的权限：

```json
{
  "schema": "weyl.action",
  "kind": "schedule.submit",
  "graph": "double_box_ibp@7c91e4",
  "plan": [
    { "node": "ibp.syzygy_seed", "params": { "max_dots": 0, "max_isp": 3 } },
    { "node": "ibp.sparse_elim", "params": { "pivot_strategy": "markowitz_min_fill", "primes": 6 } },
    { "node": "ibp.reconstruct", "params": { "verify_symbolic": true } }
  ],
  "rationale": "markowitz ordering reduced fill-in by 38% on sector 127; increase primes to 6 for height bound",
  "budget": { "cpu_hours": 2, "wall_minutes": 20 }
}
```

## 实现细节：`weyl-num` 与 `TirKernel` 接口

在底层实现上，两条后端共用 `weyl-num` 中的确定性有限域原语与 `weyl-tir` 中的类型化数值内核变体：

```rust
// weyl-num: Montgomery 素数域算术与 Wang 有理重构
#[derive(Copy, Clone, PartialEq, Eq, Hash)]
pub struct Fp {
    pub v: u64,
    pub p: PrimeId, // 63 位素数 p < 2^63
}

pub fn crt_combine(residues: &[(u64, u64)]) -> (BigUint, BigUint);
pub fn rational_reconstruct(a: &BigUint, modulus: &BigUint) -> Option<Rational>;

// weyl-tir: Phase 2/3 数值内核变体
pub enum TirKernel {
    MatVec { basis: SectorBasis, terms: Vec<PauliTerm>, precision: Precision },
    SeriesTable { var: VarId, coeffs: Vec<Rational>, err: Err },
    SdpBlock { dim: usize, affine_matrices: Vec<SparseMatrix>, err: Err },
    IbpSystem { equations: SparseFpMatrix, masters: Vec<IntegralId>, primes: Vec<PrimeId> },
}
```

### 先验高度界与概率稳定性的区别

有限域 IBP 重构中一个常见陷阱是“新增一个素数后有理候选恰好不再变化就提前终止”。Weyl 对标为 `Exact` 的输出明文禁止这一启发式：当公分母 $D_k$ 已知且消元前已静态推导出整数分子上界 $N_k$ 时，`weyl-num` 会预先选取乘积满足 $M = \prod_{j=1}^K p_j > 2 N_k$ 的 $K$ 个素数，借由 CRT 中心提升严格保证唯一性；若分母未知，则对分子高度界为 $N$、分母高度界为 $D$ 的一般有理函数 $c_\alpha(d, \mathbf{s}) = P / Q$，Wang 重构要求满足 $M > 2ND$，并且必须代回未约化的原始 IBP 恒等式完成精确核验，凡未通过符号核验的候选一律降级为显式认知误差标签。

## 工作流对照与误差格溯源

| 维度 | 量子自举（Quantum Bootstrap） | 费曼积分 IBP 约化 |
| :--- | :--- | :--- |
| **核心代数关系** | $\langle [H,\mathcal{O}]\rangle = 0$、$\langle H\mathcal{O}\rangle = E\langle\mathcal{O}\rangle$、$\mathcal{M}_{ij} \succeq 0$ | $\int \partial_{\ell_i}\!\cdot(v / \prod D_j^{a_j}) = 0$、syzygy 生成元 |
| **算符正规形** | 非交换 Weyl / 迹字正规形（`weyl-canonical`） | 位移算符单项式与扇区权重（`weyl-cas`） |
| **系数域** | 符号 $\mathbb{Q}[E, \text{moments}]$ $\to$ 浮点/高精度 SDP | $\mathbb{Q}(d, \mathbf{s})$，经 63 位 `Fp` 与 CRT + Wang 重构 |
| **TIR 后端** | `TirKernel::SdpBlock`（导出给外部 SDPB） | `TirKernel::IbpSystem`（`weyl-cas` + `weyl-num`） |
| **LLM 调度职责（`weyl-mcp`）** | 调整算符基截断维数 $K$ 与对称扇区 | 调整主元消元序（Markowitz / 嵌套剖分）与素数个数 |
| **输出误差标签** | `Epi{sdpb}`（外部来源，不会变成 `Exact`） | `Exact`（须通过先验高度界与符号恒等式核验） |

::: info 确定性与无 LLM 可重放
所有通过校验的 MCP 调度动作连同输入哈希与随机种子（素数选取、运动学采样点）写入追加日志。执行 `weylc replay <log>` 可在无 LLM 环境下逐字节重现相同的 IBP 约化系数或 SDP 界。
:::

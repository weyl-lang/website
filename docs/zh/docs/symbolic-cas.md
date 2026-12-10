---
title: 分次正规形、项流与有限域重建
description: weyl-canonical 多代数正规化、weyl-cas 的 FORM 风格流式归并与外存溢写，以及 weyl-num 的 63 位多素数 CRT 与 Wang 有理重建。
group: 符号计算与数值算法
subgroup: 计算机代数
order: 16
---

高阶微扰展开（如 14 阶 pCUT）在中间阶段极易同时遭遇两类组合爆炸：**项数膨胀**（中间表达式可达 $10^8$ 项以上，远超内存哈希表容量）与**系数膨胀**（有理数分子分母在归约前急剧增长至数千位）。Weyl 的符号计算核心通过三个紧耦合的底层 crate——`weyl-canonical`、`weyl-cas` 与 `weyl-num`——彻底消除了这两类瓶颈。

## 分次算符正规化（`weyl-canonical`）

所有算符代数共享统一的零分配正规化接口 `GradedAlgebra`（定义于 `weyl-canonical/src/algebra.rs`），将算符乘积与伴随直接归约到规范字节串与相位：

```rust
pub trait GradedAlgebra {
    type Word: AsRef<[u8]> + Ord + Hash;
    type Phase: Copy;

    fn grade(w: &Self::Word) -> Grade;
    fn mul(a: &Self::Word, b: &Self::Word, out: &mut WordBuf) -> Self::Phase;
    fn commutes(a: &Self::Word, b: &Self::Word) -> bool;
    fn adjoint(w: &Self::Word, out: &mut WordBuf) -> Self::Phase;
}
```

不同物理自由度按以下规范编码与归约规则接入该 trait：

| 代数族 | 规范字编码 | 乘法与正规化规则 | 复杂度 |
| :--- | :--- | :--- | :--- |
| **Pauli（自旋 $1/2$）** | 按格点升序排列的大端 `u32`：`(site << 2) \| code`（`X=1, Y=2, Z=3`），整体相位存 $\mathbb{Z}_4$ | 线性归并两有序表；重合格点查 $3\times 3$ 相位表；对易性由共同支撑上不同轴格点数的奇偶性决定 | $O(\|A\| + \|B\|)$ |
| **Majorana 费米子** | 按模索引升序排列的 `u32` 列表 | 线性归并，统计跨越逆序数得 $(-1)^{\mathrm{inv}}$，同索引按 $\gamma_i^2 = 1$ 直接消去 | $O(\|A\| + \|B\|)$ |
| **CAR 费米子** | 创生算符在左、湮灭算符在右的正规序列表 | 不交支撑乘 Koszul 符号；重叠支撑按 $\{c_i, c_j^\dagger\} = \delta_{ij}$ 递归产生收缩项 | 支撑局部多项式 |
| **CCR 玻色子** | 创生算符在左、湮灭算符在右（截断至 $n_{\max}$） | 不交支撑对易；重叠支撑按 $[a_i, a_j^\dagger] = \delta_{ij}$ 展开 Wick 收缩 | 支撑局部多项式 |
| **`Spin<S>`** | 每格点基元 $E_{a,m} = (S^\pm)^{\|a\|}\Pi_m$（权重存双倍，$\Pi_{-S}$ 由单位元消去） | 同格点结构常数为有理数；不同格点对易；$S = \tfrac12$ 与 Pauli 一致 | 支撑局部多项式 |
| **$\mathbb{Z}_N$ 平行费米子** | 按模排序的 $\prod_j \chi_j^{p_j}$（$0 \le p_j < N$），附 $\mathbb{Q}(i)$ 上的相位指标 | 交换为纯相位 $\omega^{pq}$（$\omega = e^{2\pi i/N}$）；系数取 $\mathbb{Q}(\zeta_{\mathrm{lcm}(N,4)})$；$N = 2$ 与 Majorana 一致 | $O(\|A\| + \|B\|)$ |
| **群代数 `GroupQudit<G>`** | 单点唯一基元 $L^h \delta_k$（$h, k \in G$）的张量积 | $(L^h \delta_k)(L^{h'} \delta_{k'}) = \delta_{k, h'k'} L^{hh'} \delta_{k'}$，$O(1)$ 查表；系数取 $\mathbb{Q}(\zeta_n)$ | $O(\|A\| + \|B\|)$ |

::: tip 字节序即字典序
由于 Pauli 字中的每个因子以**大端** `u32` 编码 `(site << 2) | code`，任意两个规范 Pauli 字的字典序与原始字节序列的 `memcmp` 顺序完全一致。这使得下游项流排序可以直接在扁平字节缓冲区上运行基数排序，无需反序列化 AST 或逐字段解码。
:::

### 示例：Pauli 字线性归并与 $3 \times 3$ 相位表

考虑两个三格点 Pauli 字 $A = X_2 Z_5$（编码 `[0x00000009, 0x00000017]`）与 $B = Y_2 Z_5 X_9$（编码 `[0x0000000A, 0x00000017, 0x00000025]`）。`GradedAlgebra::mul` 使用双指针顺序扫描两个有序数组，仅在重合格点查单格点 $3 \times 3$ 乘法表：

| 左 \ 右 | $X$ (`01`) | $Y$ (`10`) | $Z$ (`11`) |
| :--- | :--- | :--- | :--- |
| **$X$ (`01`)** | $+1 \cdot I$ | $+i \cdot Z$ | $-i \cdot Y$ |
| **$Y$ (`10`)** | $-i \cdot Z$ | $+1 \cdot I$ | $+i \cdot X$ |
| **$Z$ (`11`)** | $+i \cdot Y$ | $-i \cdot X$ | $+1 \cdot I$ |

扫描过程中，两指针首先在格点 `2` 重合，查表得 $X_2 Y_2 = +i Z_2$，于是向 `WordBuf` 写入 `(2 << 2) | 3` 并将相位累加器加 1（$i^1$）；随后在格点 `5` 再次重合，因 $Z_5 Z_5 = +1 \cdot I$ 直接相消，既不写入 `WordBuf` 也不改变相位；最后格点 `9` 仅在 $B$ 中出现，直接将 `X_9` 复制到 `WordBuf`。归并结束即得 $AB = +i Z_2 X_9$，同时由于共同支撑上不同轴的格点数为 1（仅格点 2），`commutes(A, B)` 判定为 `false`。整个过程零堆分配，耗时严格为 $O(|A| + |B|)$。

## FORM 风格流式项归约与外存溢写（`weyl-cas`）

传统计算机代数系统（如基于全局哈希表的表达式树）在面对数千万中间项时会因随机访存与指针开销迅速耗尽内存并触发缓存抖动。`weyl-cas` 借鉴高能物理 CAS 工具 **FORM** 的流式归并模型，将中间项组织为紧凑的 8 字节对齐扁平记录流：

```rust
/// 固定 8 字节对齐记录头；扁平线格式为：
/// [TermHeader (8B)][coeff: [u64; K]][mono: mono_len bytes][pad to 8]
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,       // 对齐后总字节数: (8 + 8*K + mono_len + 7) & !7
    pub mono_len: u16,  // 参数单项式前缀 + 规范算符字节长度
    pub flags: u16,     // bit 0 = FLAG_IMAGINARY，区分实部与虚部 (i^2 = -1)
}

/// 线格式单字系数 trait：每个系数槽在流初始化时固定所属素数域 PrimeId
pub trait WireCoeff: Field + Send + Sync {
    type Ctx: Copy + Eq + Send + Sync;
    fn ctx(self) -> Self::Ctx;
    fn join_ctx(a: Self::Ctx, b: Self::Ctx) -> Option<Self::Ctx>;
    fn to_word(self) -> u64;
    fn from_word(word: u64, ctx: Self::Ctx) -> Self;
}
```

对于单素数或紧凑记录，内存中的 `TermRecord` 仅携带 8 字节 `TermHeader` 与轻量元数据（典型 24 字节头/句柄布局）；在扁平排序缓冲区中，以 $K = 4$ 个 63 位素数（32 字节系数向量）和 12 字节单项式为例，单条记录的连续字节布局为：

```text
Offset (bytes):  0..4     4..6       6..8     8..40            40..52          52..56
Field:          [len=56] [mono=12] [flags=0] [coeff: [u64;4]] [mono: 12 bytes] [pad: 4B]
```

无任何堆指针间接寻址；参数单项式（例如 $x^a \kappa_1^b \kappa_2^c$）直接编码在 `mono` 字节串前缀，使多参数级数天然合并同类项，无需事后多项式插值。

### 排序、合并与 NVMe 外存归并流水线

`SortingSink` 分阶段将无序项流归约为规范有序流。新生成的项首先顺序追加至定长缓冲区（`DEFAULT_BUFFER_BYTES = 256 MiB`），以获得近乎理想的顺序写带宽；缓冲区填满后，引擎以 `(mono, flags & FLAG_IMAGINARY)` 为键，基于内联 8 字节键前缀执行高位优先（MSD）基数排序（当桶大小 $\le$ `SMALL_BUCKET = 48` 或 8 字节前缀完全相同时退化为比较排序），随即单趟扫描合并相邻同类项的系数向量并丢弃全零项。若有序 run 总量超出 `MemBudget`，已归约的 run 会顺序溢写至 `SpillDir` 指定的 NVMe 目录，待 `SortingSink::finish` 阶段再由扇入 `FAN_IN = 256` 的 **$k$ 路败者树（Loser Tree）** 统一流式归并所有内存与磁盘 run，并在归并瞬间即时合并跨 run 的同类项。

并行化同样保持严格确定性：当缓冲区项数 $\ge$ `PARALLEL_MIN_TERMS`（4096）时，归约器先抽样确定单项式分界点（splitters），再由各工作线程独立排序并归约互不相交的键区间，最后直接拼接。由于字节全序唯一且 $\mathbb{F}_p$ 加法满足交换律与结合律，最终输出字节流严格独立于缓冲区大小、溢写切分点与线程数。

| 归约策略 | 峰值内存特性 | 缓存局部性 | 典型吞吐（单核实测） |
| :--- | :--- | :--- | :--- |
| 朴素哈希表（`normalize_naive`） | 与去重项数线性相关，高负载因子抖动 | 随机访存 | 仅用于 L3 差分参考 |
| 内存 MSD 基数归并（`weyl-cas`） | 受 `MemBudget` 硬上限约束 | 顺序流式写 + 连续桶排序 | **1.21 × 10⁷ 项/秒**（100 万项 82.89 ms） |
| 外存 $k$ 路败者树溢写 | 常数级工作集（$10^8$ 项 $\le 64\text{ GB}$） | 顺序大块 NVMe 读写 | 受 NVMe 顺序带宽约束 |

### 关键调优参数与流式执行模型

`weyl-cas/src/sort.rs` 将外部归并的关键常量集中管理，以匹配现代 CPU 缓存行与 NVMe 块大小：

```rust
pub const DEFAULT_BUFFER_BYTES: usize = 256 << 20; // 256 MiB 单块排序缓冲
const FAN_IN: usize                   = 256;       // 败者树单趟最大归并路数
const SMALL_BUCKET: usize             = 48;        // MSD 基数排序退化为比较排序的阈值
const PARALLEL_MIN_TERMS: usize       = 1 << 12;   // 4096 项以下单线程避免调度开销
```

当 `KirOp::Apply` 把微扰算符 $T(m)$ 逐阶作用于状态流时，输出流直接喂入 `SortingSink`；若溢写出的有序 run 数量超过 `FAN_IN = 256`，则自动执行多趟归并，始终将文件描述符与归并缓冲区严格控制在 `MemBudget` 之内。整个 KIR 执行机围绕五个无副作用的流式算子运转：`KirOp::Load(SourceRef)` 从 SIR 模板装载初始真空或单准粒子态流；`KirOp::Apply` 将局部算符作用到当前症状位串态，并按 $\Delta Q = Q(s', \ell') - Q(s, \ell)$ 动态筛选允许的 $T_n$ 分量而无需展开 $2^r$ 个投影子；`KirOp::Project(Sector)` 按守恒荷与准粒子数过滤目标扇区；`KirOp::Normalize` 执行前述分块 MSD 基数排序、溢写与败者树归并；最终由 `KirOp::Reconstruct` 在归约流上运行多素数 CRT 或 Wang 有理重建，输出 `Exact`（带截断理想）的有理级数系数表。

## 63 位有限域算术、CRT 与 Wang 有理重建（`weyl-num`）

为消除中间大整数最大公约数（GCD）与任意精度分配开销，项流中的有理系数在 $K$ 个互素的 63 位素数域 $\mathbb{F}_{p_i}$（$p_i < 2^{63}$，定义于 `weyl-num/src/fp.rs` 的 `PRIMES_63` 素数池，例如 $2^{63}-25, 2^{63}-165, \dots$）上并行累加：

```rust
// weyl-num/src/fp.rs：63 位素数池（均 < 2^63，为 u128 中间归约留足余量）
pub const PRIMES_63: &[u64] = &[
    9_223_372_036_854_775_783, // 2^63 - 25
    9_223_372_036_854_775_643, // 2^63 - 165
    9_223_372_036_854_775_549, // 2^63 - 259
    9_223_372_036_854_775_507, // 2^63 - 301
    // ... 共 16 个预验证 63 位素数（最高可提供 > 1000 位动态范围）
];

// 选择前 k 个不整除公分母 D_k 的 63 位素数
let primes: Vec<PrimeId> = PrimeTable::select_coprime(k, common_denom_d_k);
```

对于一般 Pauli 展开中出现的 $\pm i$ 相位，内核通过 `FLAG_IMAGINARY` 将同一单项式的实部与虚部分别在 $\mathbb{F}_{p_i}$ 上累加，乘法按 $i^2 = -1$ 交叉耦合，并在最终实观测量输出前验证所有虚部残差在全部 $K$ 个素数下精确为零。

### 先验上界与唯一性证明

Weyl **绝不**使用“多算一个素数发现结果不变就停止”的启发式判据，而是在展开前静态计算严格的先验界，按公分母是否已知分为中心 CRT 重建与 Wang 有理重建两条路径。

在已知公分母 $D_k$ 的情形下（例如 pCUT 展开），精确有理系数 $C(m) \in \mathbb{Q}$、能量尺度因子 $\varepsilon_0^{1-k}$、团簇嵌入数与包含–排除权重共同确定了第 $k$ 阶公分母 $D_k$，以及 $D_k$ 倍输出系数的整数分子绝对值上界 $N_k$。展开前选足素数个数 $K \ge 4$，使乘积满足

$$M = \prod_{i=1}^{K} p_i > 2 N_k$$

归约结束后，通过中国剩余定理（CRT）将残基向量 $(r_1, \dots, r_K)$ 合并为唯一同余类 $R \in [0, M)$，取中心整数代表

$$n = \begin{cases} R, & R \le M/2 \\ R - M, & R > M/2 \end{cases}$$

最终除以 $D_k$ 即可在 $\mathbb{Q}$ 上以数学确定性恢复精确有理系数 $n / D_k$。

当符号归约不预先提供公分母、仅知分子上界 $N$ 与分母上界 $D$ 时，则采用 Wang 有理重建：选取素数使 $M > 2ND$，并对 CRT 合并结果 $R \bmod M$ 运行扩展欧几里得算法：

$$(r_0, t_0) = (M, 0), \qquad (r_1, t_1) = (R, 1), \qquad (r_{i+1}, t_{i+1}) = (r_{i-1} - q_i r_i,\ t_{i-1} - q_i t_i)$$

迭代在首个满足 $|r_i| \le N$ 且 $|t_i| \le D$ 的步骤停止；若 $\gcd(r_i, t_i) = 1$，便唯一恢复有理数 $r_i / t_i$（并规范化 $t_i > 0$）。若因先验界不足导致不存在满足条件的格点，重建器返回显式错误 `NumError::InsufficientPrimes`，绝不输出猜测值。

```rust
pub enum NumError {
    DivisionByZero,
    NonCoprimeModuli,
    EmptyResidues,
    InsufficientPrimes,    // 素数池乘积未超过先验重建界
    DenominatorMismatch,   // 实际分母不整除声明的公分母 D_k
}
```

### 示例：从 $\mathbb{F}_{p_i}$ 残基恢复精确 pCUT 系数

假设第 $k = 10$ 阶团簇展开中，先验界给出公分母 $D_{10} = 2^{18} \cdot 3^4 \cdot 5^2$ 与整数分子上界 $N_{10} \approx 10^{68}$。由于每个 63 位素数提供约 $18.96$ 位十进制动态范围，系统需选取 $K = \lceil \log_{2^{63}}(2 N_{10}) \rceil = 4$ 个互素 63 位素数，使总动态范围达到 $M \approx 7.2 \times 10^{75} > 2 N_{10}$。随后 `weyl-cas` 在这 4 个素数通道上同步累加，将目标单项式的残基向量规约至 $(r_1, r_2, r_3, r_4)$；最终 `weyl-num::crt_centered` 将其合并为唯一中心整数 $n \in (-M/2, M/2]$，并构造约分后的 `Rational::new(n, D_10)`。因为 $M > 2 N_{10}$ 在展开前已由数学上界严格证明，全过程不存在模数碰撞导致的假值风险。

::: warning 符号参数插值的核验门控
当外部或高阶算法对符号参数做有理函数插值时，必须具备独立的次数界并在最终结果上通过精确代数恒等式核验；未通过核验的结果绝不允许标记为 `Exact`。
:::

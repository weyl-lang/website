---
title: 中间表示与 crate 结构
description: weylc 的四层中间表示 HIR、SIR、KIR、TIR 各自存什么、何时下降到下一层，工作区 19 个 crate 的分层依赖，跨 crate 的主要 trait，以及与外部软件的对接方式。
group: 入门与语言基础
subgroup: 编译器架构
order: 4
---

`weylc` 的符号部分不用 LLVM IR 或 MLIR。原因很具体：这些 IR 的基本单位是 SSA 值和指令，而符号推导要处理的是非交换算符的正规形、带截断理想的级数，以及高阶展开中数以千万计的中间项。这些用通用 IR 表达既不自然也不高效。所以编译器自己定义了四层表示 HIR → SIR → KIR → TIR，只有最后一层（纯数值内核）才交给 Cranelift 或 MLIR。

## 四层概览

| 层 | 内容 | 主要类型 | 何时进入下一层 |
| --- | --- | --- | --- |
| HIR | 经过名字解析和类型检查的源程序 | `HirModule`、`Item`、`Expr`、`TypeTable` | 确定性地整体翻译到 SIR |
| SIR | 平移不变的哈密顿量模板，加上推导步骤组成的 DAG | `SirModel`、`TermTemplate`、`DeriveGraph`、`PassNode` | Pass 选定团簇、扇区和展开阶数后，实例化为 KIR |
| KIR | 扁平的项流：定长头部 + 素数域系数 + 单项式字节串 | `TermHeader`、`Stream<F>`、`KirOp` | 用 CRT 重建出有理系数后，生成 TIR |
| TIR | 与符号无关的数值内核：矩阵向量乘、张量与仿射映射、级数表 | `TirKernel` | 解释执行，或交给 Cranelift JIT / MLIR AOT 编译 |

验证用的裁判（`weyl-oracle`）不走 SIR → KIR 这条路。它直接从 HIR 读取原始哈密顿量，自己构造 `TirKernel::MatVec` 做精确对角化，再把结果（`Verdict`、`OracleDiag`）交给 Pass Manager。这样展开代码里的错误不会同时出现在被检查方和检查方。

## HIR 与 SIR

### HIR

HIR 是类型检查之后的语法树，和 `.weyl` 源码基本一一对应。`l ∋ v`、`d_{i+1}` 这类带指标的表达式仍保持符号形式，不展开到具体格点。下面是简化后的定义：

```rust
pub struct HirModule {
    pub items: Arena<Item>,
    pub exprs: Arena<Expr>,
    pub types: TypeTable,
    pub spans: SpanMap,
    // 另有 interner、符号表等字段
}

pub enum Item {
    Units(UnitsDecl), Given(GivenDecl), Define(DefineDecl), Claim(ClaimDecl),
    Check(CheckDecl), Require(RequireDecl), Expand(ExpandDecl), Solve(SolveDecl),
    Estimate(EstimateDecl), Compare(CompareDecl), Theorem(TheoremDecl),
}

pub enum Expr {
    Sum  { binder: SmolStr, domain: DomainExpr, body: ExprId },
    Prod { binder: SmolStr, domain: DomainExpr, body: ExprId },
    Mul(ExprId, ExprId), Add(ExprId, ExprId), Scale(ScalarExpr, ExprId),
    // 另有对易子 [A, B]、厄米共轭 A†、群作用 g ▷ A、生成元 σˣ_l、
    // 对已定义量的引用 A_v、bra-ket 等
}
```

`TypeTable` 给每个 `ExprId` 记录算符类型（空间、荷、厄米性、分次、支撑）、物理量纲和[误差标签](./error-lattice) `Err`。

### SIR

SIR 把哈密顿量写成"单胞内的局域算符 + 平移轨道"形式的模板（`TermTemplate`），把 `expand`、`estimate`、`compare` 等语句编成数据流 DAG（`DeriveGraph`）。Pass Manager、基于 `egg` 的等式饱和以及 LLM 调度都只操作这一层：

```rust
pub struct TermTemplate {
    pub name: SmolStr,
    pub coeff: ParamPoly,   // 关于 J, x, κ₁, κ₂ 的有理系数多项式
    pub local: LocalOp,     // 单胞内的算符：(偏移, 子格点, 生成元)
    pub orbit: OrbitSpec,   // 平移群及区域（bulk / Bot / Top）
    pub tags: TermTags,     // 荷、厄米性、是否属于 H₀、T_n 筛选
}

pub struct PassNode { pub pass: PassId, pub params: PassParams, pub out_err: Err, pub state: NodeState }
```

## KIR 与 TIR

### KIR

高阶微扰的中间项主要在 KIR 中处理。它沿用 FORM 的做法：项存成连续的扁平记录而不是指针树，排序、合并同类项都在字节层面完成，内存不够时溢写到磁盘。

```rust
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,       // 整条记录的字节数（含对齐填充）
    pub mono_len: u16,  // 单项式字节串长度
    pub flags: u16,     // 其中 1 位表示系数是否带因子 i
}
// 记录布局：[TermHeader 8B][coeff: [u64; K]][mono: mono_len B][填充到 8B]

pub enum KirOp {
    Load(SourceRef),              // 在具体团簇上实例化 SIR 模板
    Multiply(StreamId, StreamId), // 相乘并正规化
    Normalize(StreamId),          // 排序、合并同类项、删零
    Project(StreamId, Sector),    // 投影到准粒子数 / 对称性扇区
    Truncate(StreamId, Trunc),    // 按截断理想丢弃高阶项
    Apply(StreamId, StreamId),    // 算符作用到团簇态上
    Reconstruct(StreamId),        // CRT + 有理重建，得到精确有理系数
}
```

系数在 $K$ 个 63 位素数域上并行计算（Montgomery 表示），最后用中国剩余定理和有理重建恢复有理数。这样中间过程不会出现分子分母膨胀。$K$ 默认至少为 4，实际取值由展开前估计的系数大小上界决定。

### TIR

TIR 只包含数值内核，不再引用任何符号结构：

```rust
pub enum TirKernel {
    Tensor(TensorProgram),      // 分阶段收缩（MPO 作用）
    AffineMap(AffineMap),       // 稀疏仿射映射（IBP 约化、SDP 块）
    MatVec { basis: SectorBasis, terms: Vec<PauliTerm>, precision: Precision },
    SeriesTable { var: String, coeffs: Vec<Rational>, err: Err },
    MultiSeriesTable { vars: Vec<String>, terms: Vec<(Vec<u32>, Rational)>, err: Err },
    OperatorSeries { operator: FermionOperator, vars: Vec<String>, terms: Vec<(Vec<u32>, Rational)>, err: Err },
}
```

`weyl-tir` 为每种内核提供参考求值器。`weyl-jit-clif` 用 Cranelift 把它们编译成本机代码（[JIT](./llvm-cranelift)）；`weyl-mlir` 把它们降为 MLIR 并提前编译（[MLIR](./mlir)）。

## 工作区的 19 个 crate

工作区有 19 个 crate，其中 `weylc` 同时提供库和可执行文件，其余为库。依赖只能从上层指向下层，`cargo xtask check-layers` 读取 `cargo metadata` 检查这一点；同层之间只允许少数明确列出的依赖（例如 `weyl-series → weyl-cas`）。

| 层 | Crate | 职责 |
| --- | --- | --- |
| 0 | `weyl-num` | 有理数、大整数、63 位素数域、CRT、Wang 有理重建、double-double、GPU 设备 |
| 0 | `weyl-syntax` | 词法、递归下降解析、`rowan` 无损语法树 |
| 1 | `weyl-canonical` | 分次代数正规形：Pauli、费米子、玻色子、Majorana、自旋 $S$、$\mathbb{Z}_N$ 仲费米子 |
| 1 | `weyl-topo` | 有限群、量子双 $D(G)$ 的任意子数据、Lagrangian 子群、凝聚判定 |
| 2 | `weyl-types` | 类型检查、算符类型、误差标签 |
| 2 | `weyl-rep` | 群作用、表示环与融合环、精确 SU(2) 重耦合 |
| 3 | `weyl-hir` | HIR / SIR 定义及 HIR → SIR 翻译 |
| 4 | `weyl-cas` | KIR 项流、排序合并、外存溢写、有限域重建 |
| 4 | `weyl-series` | pCUT、团簇展开、Schrieffer–Wolff、截断级数、dlog-Padé |
| 4 | `weyl-egraph` | 基于 `egg` 的 SIR 等式饱和 |
| 5 | `weyl-tir` | TIR 定义与参考求值器 |
| 5 | `weyl-oracle` | 独立裁判：稳定子约化 ED、自由费米子精确解、残差拟合 |
| 5 | `weyl-jit-clif` | TIR → Cranelift JIT |
| 5 | `weyl-mlir` | TIR → MLIR、AOT 编译 |
| 5 | `weyl-neural-rt` | 神经网络势的运行时与置信度回退 |
| 5 | `weyl-ffi` | C ABI、PyO3 与可选的外部库 |
| 6 | `weyl-mcp` | MCP 协议、动作的 JSON Schema 校验、遥测、重放日志 |
| 6 | `weyl-lean` | 把 Weyl 声明翻译为 Lean 4 目标，反例预检 |
| 6 | `weylc` | 编译驱动、Pass Manager、默认调度器、命令行 |

`weylc` 的驱动和 Pass Manager 放在库里，`main.rs` 只做子命令分发（`check`、`fmt`、`dump-ir`、`explain`、`run`、`mcp`、`replay`、`export-ed`、`theorem`、`diagram`、`sched-eval`、`mpo`、`sdp`、`quantum`、`neural`、`ibp`，以及启用 `mlir` 特性时的 `compile`）。MCP 服务由 `weylc mcp` 启动，集成测试直接调用驱动库。

## 跨 crate 的主要 trait

下面几个 trait 定义了模块之间的边界，实现可以替换，也便于做性质测试：

```rust
// weyl-num：系数域
pub trait Field: Copy + Eq + Hash + Add<Output = Self> + Sub<Output = Self>
                 + Mul<Output = Self> + Neg<Output = Self> {
    fn zero() -> Self; fn one() -> Self; fn inv(self) -> Option<Self>;
}

// weyl-canonical：非交换分次代数
pub trait GradedAlgebra {
    type Word: AsRef<[u8]> + Ord + Hash;  // 字节序即单项式序
    type Phase: Copy;                     // Pauli 为 Z₄ 相位，费米子为 ±1
    fn grade(w: &Self::Word) -> Grade;
    fn mul(a: &Self::Word, b: &Self::Word, out: &mut WordBuf) -> Self::Phase;
    fn commutes(a: &Self::Word, b: &Self::Word) -> bool;
    fn adjoint(w: &Self::Word, out: &mut WordBuf) -> Self::Phase;
}

// weyl-cas：项流的写入端
pub trait TermSink<F: Field> {
    fn push(&mut self, coeff: &[F], mono: &[u8]);
    fn push_flagged(&mut self, coeff: &[F], mono: &[u8], imaginary: bool);
    fn finish(self) -> Stream<F> where Self: Sized;
}

// weyl-series：微扰展开
pub trait Expansion {
    fn prepare(&mut self, model: &SirModel, opts: &ExpandOpts) -> Result<ExpansionPlan, Diagnostic>;
    fn coefficients(&self, order: u32) -> &CoeffTable;
    fn evaluate_on_cluster<F: Field>(&self, c: &Cluster, obs: Observable, sink: &mut dyn TermSink<F>);
}

// weyl-oracle：裁判
pub trait Oracle {
    fn name(&self) -> &'static str;
    fn applicable(&self, claim: &Claim) -> bool;
    fn check(&self, claim: &Claim, budget: &Budget) -> Verdict;
}

// weylc：Pass。Params 是调度器（包括 LLM）唯一能设置的东西
pub trait Pass {
    const NAME: &'static str;
    type Params: Serialize + DeserializeOwned + JsonSchema;
    fn run(&self, node: &mut PassNode, cx: &mut PassCx, p: &Self::Params) -> PassOutcome;
}
```

## 与外部软件的对接

编译器用 Rust 编写。外部代码只经 `weyl-ffi` 或独立进程接入，先后次序见[外部软件互操作](./interop-ecosystem)，其返回值永不标注为 `Exact`。

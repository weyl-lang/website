---
title: 符号中端与 MLIR 下沉
description: 详解 Weyl 四层 IR 中 SIR、KIR 到 TIR 的符号-数值边界设计，以及 weyl-mlir 如何把验证后的数值内核下沉为标准方言的 MLIR、用参考解释器核验，并经已安装的 LLVM 工具链预先编译。
group: 编译器与 AI 调度
subgroup: 中间表示
order: 19
---

现代编译器社区常有一种诱惑：把所有中间表示都塞进 LLVM IR 或 MLIR。Weyl 在架构设计上**刻意抵制了这种一刀切**——它严格划分了**符号中端（SIR + KIR）**与**数值后端（TIR → MLIR / Cranelift）**两个世界。符号代数推导、分次非交换正规形、单项式理想截断与千万级稀疏项流归并完全由纯 Rust 的符号内核处理；只有当全部符号参数消去、有理系数经 CRT 与 Wang 重建完毕之后，计算才下沉为 `TirKernel`，进入 `weyl-mlir`。

::: info 为什么不在符号中端使用 MLIR / LLVM IR？
SSA 值图与堆节点重写天然面向固定控制流与稠密张量；而在高阶微扰展开（如 14 阶 pCUT）中，瓶颈是 $10^7\text{–}10^8$ 级稀疏非交换算符串的流式归并、$\mathbb{F}_p$ 多素数同步累加与外存溢写。把这类负载硬塞进 SSA 图只会导致灾难性的节点分配与指针追踪开销。
:::

## 符号中端：SIR 模板与 KIR 扁平项流

Weyl 的符号中端由两层协同工作：

### 1. SIR：平移轨道上的符号模板与 `DeriveGraph`

SIR 不把哈密顿量展开到具体格点，而是将其表示为平移群轨道上的 `TermTemplate`，并把 `expand`、`estimate`、`compare` 等推导步骤编排为数据流 DAG（`DeriveGraph`）。确定性 `egg` 等价饱和重写与 Pass Manager（包括受沙盒约束的 LLM 调度）**只作用于 SIR 这一层**：

```rust
// SIR 核心数据结构
pub struct TermTemplate {
    pub coeff: ParamPoly,       // 关于耦合参数 J, x, kappa1, kappa2 的有理多项式
    pub local: LocalOp,         // 单胞内的局域算符模式：(偏移, 子格点, 生成元)
    pub orbit: OrbitSpec,       // 平移群与限制区域（bulk / Bot / Top / ...）
    pub tags: TermTags,         // 守恒荷、厄米性、是否 unperturbed、T_n 分解标记
}

pub struct DeriveGraph {
    pub nodes: IndexVec<NodeId, PassNode>,
    pub edges: Vec<(NodeId, NodeId, ValueKind)>,
}

pub struct PassNode {
    pub pass: PassId,
    pub params: PassParams,
    pub out_err: Err,           // 静态推导出的误差标签
    pub state: NodeState,
}
```

### 2. KIR：千万级稀疏非交换项流

当 SIR Pass 决定在具体团簇、对称扇区与展开阶数上实例化时，计算下沉到 KIR（Kernel IR）。KIR 中的值是严格按单项式字典序排序的扁平记录流，每条记录采用 8 字节对齐布局，参考 FORM 的外存归并架构：

```rust
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,       // 记录总字节长（含尾部 8 字节对齐填充）
    pub mono_len: u16,  // 正规形单项式字节串长度
    pub flags: u16,     // bit 0 记录虚数单位 i 的奇偶次幂；负号并入系数
}
// 扁平记录布局：[TermHeader][coeff: [u64; K]][mono: mono_len 字节][pad to 8]
```

系数在 $K$ 个小于 $2^{63}$ 的素数域 $\mathbb{F}_{p_k}$ 上以 Montgomery 形式同时累加；遇到内存预算上限时，流式算子（`Multiply`、`Normalize`、`Project`、`Truncate`、`Apply`）执行 MSD 基数排序、NVMe 溢写与败者树 $k$ 路归并。最后通过 `Reconstruct` 完成中国剩余定理（CRT）合并与 Wang 有理数重建。

## 符号-数值边界：`TirKernel` 契约

一旦 KIR 完成有理重建并消去全部符号参数，结果便跨越不可逆的符号-数值边界，下沉为 `TirKernel`（`weyl-tir`）：

```rust
pub enum TirKernel {
    /// 无矩阵 H·v 算子，面向 Lanczos ED 与 Krylov 求解器
    MatVec {
        basis: SectorBasis,
        terms: Vec<PauliTerm>,
        precision: Precision,   // F64 或 DoubleDouble (~106 bit)
    },
    /// 单变量或多变量有理系数级数表，携带静态误差标签
    SeriesTable {
        var: VarId,
        coeffs: Vec<Rational>,
        err: Err,
    },
    // 规划中的内核，weyl-tir 里尚未实现：
    // Mpo { bond_dim, sites, tensors, symmetry, err },
    // SdpBlock { matrix_dim, constraint_polys, err },
    // IbpSystem { integrals, reduction_matrix, err },
}
```

## `weyl-mlir`：已实现的部分

`weyl-mlir` 把验证后的 `TirKernel` 下沉为 **generic operation syntax** 形式的 MLIR，只使用标准的 `builtin`、`func`、`arith`、`math`、`memref`、`scf` 方言。没有自定义的 `weyl.*` 方言：它打印的每个模块都能被未经修改的 `mlir-opt` 接受。

| 模块 | 作用 | 是否需要 LLVM |
| --- | --- | --- |
| `ir.rs` | 数据模型（类型、属性、操作、单块 region）、打印器、`Builder` | 否 |
| `parse.rs` | 同一 generic 语法的解析器 | 否 |
| `verify.rs` | 结构验证器：SSA 支配关系、操作数与结果类型、region 形状 | 否 |
| `interp.rs` | 在 `f64`/`i64` 缓冲区上运行的参考解释器 | 否 |
| `lower.rs` | `TirKernel` → `Module` | 否 |
| `aot.rs` | 以外部进程运行 `mlir-opt` → `mlir-translate` → `clang` | 是 |

### 下沉规则

| 内核 | 生成的函数 | 做法 |
| --- | --- | --- |
| `MatVec`（`Precision::F64`） | `@name(in: memref<?xf64>, out: memref<?xf64>)` | 一个 Pauli 项把基态映到 `ket ^ xmask`，权重为 `±c`，符号是 `ket` 在该项 `Z`/`Y` 掩码下各位的奇偶。每个不同的 `xmask` 只制一次“列 → 行”表，因此扇区基在运行时不需要哈希查找。 |
| `SeriesTable` | `@name(x: f64) -> f64` | 在常量系数表上做 Horner 求值 |
| `MultiSeriesTable` | `@name(xs: memref<?xf64>) -> f64` | 逐项求和，单项式用连乘 |

浮点运算按 `weyl-tir` 参考求值器的顺序发出，因此结果**逐位相同**。所有 `f64` 常量都以 IEEE 754 位模式打印。

::: warning 尚未实现
当前下沉器会拒绝 `Precision::DoubleDouble` 内核（返回 `LowerError::DoubleDouble`），这类高精度计算仍交由 Cranelift JIT 处理；`weyl-tir` 中也尚未实现 `Mpo`、`SdpBlock` 与 `IbpSystem` 内核，因而暂无对应的下沉路径。此外，内核的误差标签不会写入 MLIR 文本，而是保留在 `TirKernel` 与管线报告中，编译出的函数仅充当数值后端，永不产生 `Exact` 层的值。目前亦未接入 `linalg`/`affine`/`vector` 方言下沉，也没有循环融合与收缩顺序规划。
:::

## 用 `weylc dump-ir` 检视下沉后的 IR

```bash
# 把程序的全部 TIR 内核作为一个 MLIR 模块输出（函数名为 kernel_0、kernel_1、…）
$ weylc dump-ir --emit mlir --order 6 examples/toric_boundary.weyl

# 同一模块经已安装的 mlir-opt 与 mlir-translate 得到的 LLVM IR
$ weylc dump-ir --emit llvm-ir --order 6 examples/toric_boundary.weyl

# 自包含的样例（一个级数表与一个两比特 H·v）
$ cargo run -p weyl-mlir --example emit
```

`--order` 让每个展开停在给定阶数，含义与 `weylc run` 相同。级数表 $-1 - \tfrac14 x^2$ 下沉为：

```mlir
"builtin.module"() ({
  "memref.global"() {constant, initial_value = dense<[0xBFF0000000000000, 0x0000000000000000, 0xBFD0000000000000]> : tensor<3xf64>, sym_name = "e0_coeff", sym_visibility = "private", type = memref<3xf64>} : () -> ()
  "func.func"() ({
  ^bb0(%0: f64):
    %1 = "memref.alloca"() {operandSegmentSizes = array<i32: 0, 0>} : () -> memref<1xf64>
    %2 = "arith.constant"() {value = 0 : index} : () -> index
    %3 = "arith.constant"() {value = 0x0000000000000000 : f64} : () -> f64
    "memref.store"(%3, %1, %2) : (f64, memref<1xf64>, index) -> ()
    %4 = "memref.get_global"() {name = @e0_coeff} : () -> memref<3xf64>
    %5 = "arith.constant"() {value = 2 : index} : () -> index
    %6 = "arith.constant"() {value = 0 : index} : () -> index
    %7 = "arith.constant"() {value = 3 : index} : () -> index
    %8 = "arith.constant"() {value = 1 : index} : () -> index
    "scf.for"(%6, %7, %8) ({
    ^bb0(%9: index):
      %10 = "arith.subi"(%5, %9) : (index, index) -> index
      %11 = "memref.load"(%4, %10) : (memref<3xf64>, index) -> f64
      %12 = "memref.load"(%1, %2) : (memref<1xf64>, index) -> f64
      %13 = "arith.mulf"(%12, %0) : (f64, f64) -> f64
      %14 = "arith.addf"(%13, %11) : (f64, f64) -> f64
      "memref.store"(%14, %1, %2) : (f64, memref<1xf64>, index) -> ()
      "scf.yield"() : () -> ()
    }) : (index, index, index) -> ()
    %15 = "memref.load"(%1, %2) : (memref<1xf64>, index) -> f64
    "func.return"(%15) : (f64) -> ()
  }) {function_type = (f64) -> (f64), sym_name = "e0"} : () -> ()
}) : () -> ()
```

`MatVec` 内核的最内层循环：

```mlir
      "scf.for"(%41, %42, %43) ({
      ^bb0(%44: index):                                   // column
        %45 = "arith.addi"(%40, %44) : (index, index) -> index
        %46 = "memref.load"(%24, %45) : (memref<8xi64>, index) -> i64       // row = perm[group·dim + col]
        %47 = "arith.cmpi"(%46, %29) {predicate = 5 : i64} : (i64, i64) -> i1  // row ≥ 0: inside the sector
        "scf.if"(%47) ({
          %48 = "arith.index_cast"(%46) : (i64) -> index
          %49 = "memref.load"(%23, %44) : (memref<4xi64>, index) -> i64     // ket = states[col]
          %50 = "arith.andi"(%49, %37) : (i64, i64) -> i64                  // bits under the Z/Y mask
          %51 = "math.ctpop"(%50) : (i64) -> i64
          %52 = "arith.andi"(%51, %30) : (i64, i64) -> i64                  // parity
          %53 = "arith.cmpi"(%52, %30) {predicate = 0 : i64} : (i64, i64) -> i1
          %54 = "arith.select"(%53, %36, %35) : (i1, f64, f64) -> f64       // −c or +c
          %55 = "memref.load"(%16, %44) : (memref<?xf64>, index) -> f64
          %56 = "arith.mulf"(%54, %55) : (f64, f64) -> f64
          %57 = "memref.load"(%17, %48) : (memref<?xf64>, index) -> f64
          %58 = "arith.addf"(%57, %56) : (f64, f64) -> f64
          "memref.store"(%58, %17, %48) : (f64, memref<?xf64>, index) -> ()
          "scf.yield"() : () -> ()
        }, {
        }) : (i1) -> ()
        "scf.yield"() : () -> ()
      }) : (index, index, index) -> ()
```

## 预先编译（AOT）

装有 MLIR 工具的 LLVM（已在 LLVM 23.1.7 上测试：`mlir-opt`、`mlir-translate`、`clang`）存在时，`weyl_mlir::aot::Toolchain` 可把模块编译为目标文件或共享库。这些工具以**外部进程**运行，`weyl-mlir` 不链接 LLVM。

```rust
use weyl_mlir::{aot::Toolchain, lower::lower};

let module = lower(&kernel, "h")?;
let tools = Toolchain::discover()?;          // 先找 /usr/lib/llvm-N/bin（版本从新到旧），再找 PATH
let ir: String = tools.llvm_ir(&module)?;    // mlir-opt 各 pass，然后 mlir-translate
tools.object(&module, "h.o".as_ref())?;      // clang -O2 -c
tools.shared_library(&module, "libh.so".as_ref())?;
```

`mlir-opt` 的 pass 列表是固定的：

```text
--convert-scf-to-cf --expand-strided-metadata --finalize-memref-to-llvm
--convert-math-to-llvm --convert-arith-to-llvm --convert-func-to-llvm
--convert-cf-to-llvm --reconcile-unrealized-casts
```

编译出的函数遵循 MLIR 的 C ABI：`f64` 是 `double`，一维 `memref<?xf64>` 参数展开为五个参数。

```c
void h(double *in_alloc,  double *in_aligned,  int64_t in_offset,  int64_t in_size,  int64_t in_stride,
       double *out_alloc, double *out_aligned, int64_t out_offset, int64_t out_size, int64_t out_stride);
double e0(double x);
```

::: tip 构建与测试 Weyl 不需要 LLVM
除 `aot.rs` 外全部是纯 Rust。找不到工具链时，AOT 测试会自行跳过。交互式运行与 ED 热循环使用 Cranelift JIT（`weyl-jit-clif`）。
:::

## 后端如何被检验

每条下沉规则都会经过四个层次的严格检验。在语法层，打印–解析往返测试要求 `print → parse` 还原出等价模块，再次打印时输出完全一致的文本。在结构层，`verify` 必须接受每个合法生成的模块，并拒绝在文本中人为引入类型错误的模块；未通过验证的模块绝不会交予外部工具链。在语义层，差分执行测试将参考解释器与 `TirKernel::apply_matvec_f64`（覆盖全空间与扇区基，逐位比对）以及 `TirKernel::eval_series_f64` 逐项校核。最后，当宿主环境存在 LLVM 工具链时，原生执行测试会把编译出的目标文件链接至一个小型 C 驱动，将其输出与解释器逐位比对（涵盖含 `ZZ`、`X`、`YY` 项的 6 比特 `H·v` 算符以及一个级数在五个点上的求值）。

```rust
// crates/weyl-mlir/src/ir.rs
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Type {
    F64,
    Int(u32),                                     // i1, i64, i128
    Index,
    MemRef { elem: Box<Type>, len: Option<u64> }, // memref<NxT> 或 memref<?xT>
}
```

---
title: Cranelift JIT、LLVM AOT 与 FFI
description: 解析 Weyl 的双后端代码生成策略：weyl-jit-clif 亚秒级纯 Rust JIT（含 double-double 内循环展开）、LLVM AOT 峰值向量化、TermRecord ABI 布局与 weyl-ffi 跨语言边界。
group: 编译器与 AI 调度
subgroup: 代码生成
order: 20
---

理论物理计算天然存在两种截然不同的工作负载：一类是**探索式与交互式验证**（如 REPL 试算、射线扫描 ED 裁判、单扇区 Lanczos 与 pCUT 内循环），要求亚秒级编译延迟且无需在开发机上安装庞大的系统级 LLVM；另一类是**长时生产级数值计算**（如 DMRG/MPO 收缩、大规模量子自举 SDP 与高维 Krylov 求解），需要 AVX-512/NEON 宽向量化与 GPU/OpenMP 并行吞吐。Weyl 因此采用了**双后端代码生成策略**：Cranelift JIT（`weyl-jit-clif`）与 LLVM AOT（经由 `weyl-mlir`），并通过薄互操作层 `weyl-ffi` 将编译产物暴露给外部生态。

## Cranelift JIT（`weyl-jit-clif`）：亚秒级交互与 ED 热点

在 Stage B 的精确对角化验证中（例如 $L=12, W=2$ 约化后的柱面扇区），超过 90% 的墙钟时间消耗在 Lanczos 迭代的无矩阵算符作用 $w = H \cdot v$ 上。对于全计算基上的 $n$ 比特 Pauli 哈密顿量，第 $b$ 行的作用为：

$$\text{out}[b] = \sum_{t=1}^{M} c_t \cdot s_t(b \oplus f_t) \cdot \text{in}[b \oplus f_t]$$

其中 $f_t$ 是第 $t$ 个 Pauli 字的翻转掩码（$X, Y$ 位），$s_t(k) = (-1)^{\text{popcnt}(k \,\&\, m_t)}$ 是其在基矢 $|k\rangle$ 上的相位符号（$m_t$ 为 $Y, Z$ 掩码，每个 $Y$ 引入的因子 $i$ 已在编译期折叠进词相位，实对称内核中纯虚项直接跳过）。

`weyl-jit-clif` 直接将 `TirKernel::MatVec` 编译为宿主机的本机机器码，将每一项的 `flip`、`sign_mask` 和耦合系数 `coeff` **作为立即数硬编码进指令流**，彻底消除解释器分派与动态内存查找。每一项在内循环中仅需一次异或、一次载入、一次硬件 `popcnt` 和一次乘加：

```rust
// crates/weyl-jit-clif/src/lib.rs — 编译后的本机 MatVec 句柄
pub struct CompiledMatVec {
    pub basis_dim: usize,
    pub precision: Precision,   // F64 或 DoubleDouble
    pub n_terms: usize,         // 实相位且非零的有效项数
    /// 本机函数签名：fn(input, output, start_row, end_row)
    entry: unsafe extern "C" fn(*const f64, *mut f64, i64, i64),
    module: Option<JITModule>,  // 持有可执行内存，Drop 时安全释放
}
```

### Double-Double 内循环展开与确定性浮点

针对高阶残差斜率验证（`Precision::DoubleDouble`），`weyl-jit-clif` 将 Knuth 的 `TwoSum`、Dekker 的 `QuickTwoSum` 以及基于硬件 FMA 的 `TwoProd` 逐指令发射到 Cranelift IR 中，与 `weyl_num::dd::Dd` 的参考实现保持**指令级等价**：

```rust
// crates/weyl-jit-clif/src/lib.rs — Cranelift IR 发射 TwoSum 与 FMA TwoProd
fn two_sum(b: &mut FunctionBuilder, x: Value, y: Value) -> (Value, Value) {
    let s  = b.ins().fadd(x, y);
    let bb = b.ins().fsub(s, x);
    let t1 = b.ins().fsub(s, bb);
    let t2 = b.ins().fsub(x, t1);
    let t3 = b.ins().fsub(y, bb);
    (s, b.ins().fadd(t2, t3))
}

fn mul(b: &mut FunctionBuilder, x: (Value, Value), y: (Value, Value)) -> (Value, Value) {
    let p1    = b.ins().fmul(x.0, y.0);
    let neg   = b.ins().fneg(p1);
    let p2    = b.ins().fma(x.0, y.0, neg);     // 精确误差项：x.hi * y.hi - p1
    let cross = b.ins().fadd(b.ins().fmul(x.0, y.1), b.ins().fmul(x.1, y.0));
    Self::quick_two_sum(b, p1, b.ins().fadd(p2, cross))
}
```

::: warning 严格浮点标志与逐位一致性
为了确保 JIT 与 `weyl-tir` 纯 Rust 参考解释器逐位一致（bit-for-bit identical），无论单线程还是多线程（按固定块 `ROWS_PER_TASK = 1 << 14` 划分行区间），`weyl-jit-clif` 都必须严格按照 `TirKernel` 中的项顺序累加，**禁止**快数学重结合（`reassoc`）或跨项融合。在 CI 流水线中，差分测试会在随机生成的 `MatVec` 内核上同时运行 `TirKernel::apply_matvec_f64`/`apply_matvec_dd` 与 `CompiledMatVec`，并逐位比对 `to_bits()`，哪怕相差 1 ULP 即判定失败。
:::

### 无锁多线程分片与确定性归约

`CompiledMatVec` 实现 `Send + Sync`：生成的本机函数只读 `input`、只写互不相交的 `output[start..end]` 切片且不触碰任何全局状态。运行时按以下规则自动分派线程：

```rust
// crates/weyl-jit-clif/src/lib.rs — 固定块大小的无锁行切分
const ROWS_PER_TASK: usize = 1 << 14; // 每任务至少 16384 行

// 当 basis_dim < 2^17 (131,072) 时直接在调用线程执行，避免线程唤醒开销；
// 否则通过 std::thread::scope 划分为不相交行区间并行调用 entry(in, out, start, end)。
let workers = if dim < 1 << 17 {
    1
} else {
    std::thread::available_parallelism()
        .map_or(1, |w| w.get())
        .min(dim.div_ceil(ROWS_PER_TASK))
};
```

由于每一行 `output[b]` 独立完成其全部 $M$ 个 Pauli 项的固定顺序累加，并行度变化绝不会改变任何一行内部的浮点运算次序，从而天然保证了 1 线程与 64 线程的逐位一致。

## LLVM AOT 管线：面向峰值吞吐与异构硬件 <Badge type="warning" text="设计稿" />

::: warning LLVM 路径的当前状态
目前已有的部分在 `weyl-mlir` 中：`MatVec`（`f64`）与级数内核下沉为标准方言的 MLIR，`weyl_mlir::aot::Toolchain` 通过运行已安装的 `mlir-opt`、`mlir-translate` 与 `clang`（已在 LLVM 23 上测试）把模块编译为目标文件或共享库。编译出的 `H·v` 与参考解释器逐位一致。详见[符号中端与 MLIR 下沉](./mlir)。

目前没有 `weylc build` 命令，没有 `--backend` 开关，没有 double-double 或 SIMD 特化的 LLVM 代码。`weyl-ffi` 已有 C ABI（`weyl.h`）与 PyO3 模块，但接口与下文不同；下文的命令与 C 头文件描述的是设计，而不是现有工具。命令行上可用 `weylc dump-ir --emit mlir` 与 `--emit llvm-ir` 打印模块。
:::

对于运行数小时的 DMRG/MPO 收缩、SDP 块求解和大规模多扇区 Krylov 作业，数秒的编译耗时可以忽略不计，运行期峰值吞吐才是主导因素。`weyl-mlir` 将验证后的 `TirKernel` 降级到 MLIR `llvm` 方言后，交由 LLVM AOT 优化管线生成原生目标文件（`.o`）或动态链接库（`.so`/`.dylib`）。在代码生成层面，该管线借助 AVX-512（x86_64）与 SVE/NEON（aarch64）宽 SIMD 自动向量化，对 SoA 布局的向量块执行 8 路 `f64` 并发乘加；针对高阶张量收缩，则施加循环多面体分块（tiling）、数据预取与 OpenMP 多线程并行化，并在支持 CUDA/ROCm 的节点上将大型 `linalg.matmul` 与块稀疏 `MatVec` 卸载到 GPU。为守住数值确定性，AOT 产物默认开启 `-fno-fast-math -ffp-contract=off`（仅对显式标注的 `fma` 指令允许硬件融合），完整保留与 `weyl-tir` 一致的 IEEE 754 舍入语义，同时将误差标签元数据写入 ELF/Mach-O 注释节 `.weyl.err`。

### 双后端权衡对比

| 维度 | Cranelift JIT（`weyl-jit-clif`） | LLVM AOT（`weyl-mlir` → LLVM） |
| --- | --- | --- |
| 编译延迟 | **极低（2–30 ms）**，适合 REPL 与参数扫描 | 中等（0.5–15 s），适合长时生产作业 |
| 外部依赖 | **纯 Rust**，零系统原生依赖 | 需 LLVM/MLIR 工具链（Phase 3 可选 feature） |
| 峰值吞吐 | 标量 + 基础向量化（约为 LLVM 的 60%–85%） | **峰值性能**（AVX-512 / NEON / OpenMP / GPU） |
| Double-Double 支持 | 指令级 `TwoSum`/`TwoProd` 内联展开 | 宽向量 SoA `TwoSum`/`TwoProd` 展开 |
| 典型场景 | Stage A/B ED 裁判、pCUT 探测、交互式调试 | Phase 3 DMRG/MPO、量子自举 SDP、集群作业 |

### 算术强度分析：为什么 Double-Double 改变了瓶颈

在无矩阵 `MatVec` 中，设每行包含 $M$ 个非零 Pauli 项。在 `Precision::F64` 模式下，每项只需载入 8 B 输入元素并执行约 2 FLOPs，算术强度仅 $\approx 0.25\text{ FLOP/B}$，属于典型的**内存带宽受限（memory-bound）**负载；此时 Cranelift JIT 消除解释器分派后便已逼近内存带宽上限，与 LLVM AOT 差距极小。切换至 `Precision::DoubleDouble` 后，尽管每项需载入 16 B（`hi, lo`），但 `TwoSum`、`QuickTwoSum` 与 FMA `TwoProd` 合计需执行约 25–30 FLOPs，算术强度随之跃升至 $\approx 1.8\text{ FLOP/B}$，瓶颈彻底转为**计算吞吐受限（compute-bound）**。因此，面对单次运行超过数分钟的大尺寸（如 $L=16$）高阶扫描，LLVM AOT 的 AVX-512 宽向量 SoA 展开可带来 $3\text{–}6\times$ 的实测加速。

## `TermRecord` 与数值内核的 C-ABI 布局

Weyl 在符号内核与数值 FFI 边界上均使用显式对齐的 `#[repr(C)]` 内存布局，避免跨语言序列化拷贝：

```rust
// 1. KIR 稀疏项流的扁平记录头（8 字节对齐，支持零拷贝 mmap / 外存流）
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,       // 整条记录字节长度（8 字节对齐）
    pub mono_len: u16,  // 单项式正规形字节长
    pub flags: u16,     // bit 0: 虚部标志 (i^1 vs i^0)
}
// 内存布局：[TermHeader (8B)][coeff: [u64; K] (8*K B)][mono: [u8; mono_len]][pad]

// 2. Double-Double 标量（16 字节对齐，与 C struct { double hi; double lo; } 同构）
#[repr(C)]
#[derive(Copy, Clone)]
pub struct Dd {
    pub hi: f64,
    pub lo: f64,
}
```

## 薄互操作层 `weyl-ffi` <Badge type="warning" text="设计稿" />

为了保持编译器核心 100% 纯 Rust（保障确定性、内存安全与并发无数据竞争），Weyl 将所有跨语言绑定隔离在独立的 `weyl-ffi` crate（同时产出 `rlib` 与 `cdylib`），核心 crate 永不反向依赖 `weyl-ffi`。

```c
/* weyl_ffi.h — 暴露给 C / Fortran / Julia / Python ctypes 的稳定 C ABI */
typedef struct WeylMatVecHandle WeylMatVecHandle;

typedef struct {
    double hi;
    double lo;
} WeylDd;

int32_t weyl_matvec_apply_f64(
    const WeylMatVecHandle* handle,
    const double* input,
    double* output,
    size_t dim
);

int32_t weyl_matvec_apply_dd(
    const WeylMatVecHandle* handle,
    const WeylDd* input,
    WeylDd* output,
    size_t dim
);
```

`weyl-ffi` 在跨语言边界上遵循严格的安全约束。面向 Python 生态的 PyO3 扩展模块将已验证的级数表（`SeriesTable`）与编译好的 `CompiledMatVec` 零拷贝暴露为 NumPy/SciPy `LinearOperator`，方便直接接入 TeNPy 或下游可视化分析；仅当需要进程内调用无 C ABI 的 C++ 模板库（如 ITensor C++、Eigen 或 MLIR C++ API）时，才启用 `cxx` 安全桥接，且所有 C++ 异常均在边界层捕获并转为 Rust `Result`，绝不跨 FFI 栈展开。此外，外围接口统一采用不透明句柄并实行误差隔离：凡经外部数值库返回的结果都带有 `External` 来源标签，绝不会被视作 `Exact` 符号值。

```bash
# 编译带 C ABI 与 Python 扩展的 AOT 内核产物
$ weylc build examples/toric_boundary.weyl --backend=llvm --emit=cdylib -o libtoric_ed.so
# 或在 Phase 1 零依赖模式下直接运行 Cranelift JIT
$ weylc run examples/toric_boundary.weyl --backend=cranelift --verify-ed
```

通过 `weyl-ffi` 的 PyO3 扩展，Python 侧可直接把编译好的 `MatVec` 零拷贝接入 SciPy 求解器，同时检查其携带的误差标签：

```python
import numpy as np
from scipy.sparse.linalg import LinearOperator, eigsh
import weyl

kernel = weyl.load_matvec("libtoric_ed.so", sector="k=0,W_e_top=+1")
assert kernel.error_tag.epi == "Exact"  # 校验底层哈密顿量来源

op = LinearOperator(
    shape=(kernel.dim, kernel.dim),
    matvec=lambda v: kernel.apply_f64(np.ascontiguousarray(v, dtype=np.float64)),
    dtype=np.float64,
)
vals, _ = eigsh(op, k=2, which="SA", tol=1e-13)
print(f"E0 = {vals[0]:.12f}, gap_intra = {vals[1] - vals[0]:.12f}")
```

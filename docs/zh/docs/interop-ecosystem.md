---
title: 外部软件互操作与生态集成
description: Weyl 自己实现什么、复用什么，调用外部代码的优先顺序，`weyl-ffi` 边界（C ABI、Python、Eigen、LAPACK、ARPACK、ITensor、HDF5），SDP 与量子后端，以及 `External` 来源标签。
group: 编译器与 AI 调度
subgroup: 生态互操作
order: 22
---

Weyl 只实现现有工具没有提供的部分：物理类型系统、误差标签、pCUT 与团簇展开引擎，以及独立裁判和 MCP 沙箱。其余都交给成熟引擎。外部的数值结果作为带 `External` 来源的估计进入；外部的符号结果作为候选进入，经 Weyl 精确验证后才能成为 `Exact`。

## 自研还是复用

| 组件 | 现有工具 | Weyl 的做法 |
| --- | --- | --- |
| 项流（`weyl-cas`） | FORM、Symbolica | 自己的排序归并，支持外存溢写（见[符号计算](./symbolic-cas)） |
| 模重建（`weyl-num`） | FiniteFlow、FireFly | 在先验界下做 CRT 与 Wang 重建 |
| Pauli/Clifford（`weyl-canonical`） | Stim、QuantumClifford.jl | 自己的辛表；测试向量由 Stim 生成 |
| 精确对角化（`weyl-oracle`） | QuSpin、XDiag、HΦ | 自己的稳定子约化；约化模型可导出给第二个求解器 |
| 有限群（`weyl-topo`） | GAP、SageMath | 群、特征标表、$H^2(G,U(1))$ 与 $D(G)$ 数据均在 Rust 中计算 |
| $\mathbb{F}_p$ 上的 Gröbner 基（`weyl-num`） | msolve | 内置 Buchberger；设置 `WEYL_MSOLVE` 时改用 `msolve` |
| 全称定理 | Lean 4、Mathlib | 目标翻译后由外部 `lean` 进程检查 |
| e-graph、大整数 | `egg`、`num-bigint` | 作为 Rust 依赖直接使用 |

调用外部代码按下列顺序，只有上一层做不到时才用下一层：

1. **数据或脚本，进程外运行**：FORM、GAP、msolve、QuSpin、TeNPy、ITensors.jl、CSDP、Lean。
2. **C ABI**（`weyl-ffi`）：LAPACK、ARPACK、Julia `ccall`，以及任何 C 调用方。
3. **Python 扩展**（PyO3）：NumPy、SciPy、TeNPy。
4. **经 `cxx` 的 C++**：Eigen、ITensor v3。C++ 异常在 Rust 侧成为 `Err`。

FORM、GAP 等 GPL 引擎只作为独立进程运行，从不链接进 `weylc`。仓库采用 MIT 许可证。

## 符号工具

**msolve。** `solve` 的模方法中，$\mathbb{F}_p$ 上的约化 Gröbner 基由内置 Buchberger 计算；若把 `WEYL_MSOLVE` 设为程序路径，则改为对输入文件运行 `msolve`（特征须小于 $2^{31}$，超过墙钟时限即终止）。引擎无法运行或输出无法解析时报错，不会静默回退。跨 $\mathbb{Q}(\zeta_n)$ 嵌入与跨素数的重建以及精确检查都留在 `weyl-num` 中，因此 msolve 不决定什么是 `Exact`。

**GAP。** `weyl-topo` 自行计算群、特征标表（Burnside–Dixon）、$H^2(G, U(1))$ 与量子双数据。脚本 `tools/gen_group_tables.g` 用于离线生成表，仓库不附带任何 GAP 表。无论计算所得还是导入，表都必须在 $\mathbb{Q}(\zeta_n)$ 上通过精确恒等式：

$$S^\dagger S = I, \qquad (ST)^3 = S^2 = C, \qquad N_{ab}^c = \sum_d \frac{S_{ad} S_{bd} S_{cd}^*}{S_{0d}} \in \mathbb{Z}_{\ge 0}$$

**Lean 4。** `weyl-lean` 把定理目标写成 Lean 源码，由 Lean 内核判定（见 [Lean 证明](./lean-proving)）。

没有导出到 Mathematica、SymPy 或 FORM 的功能。

## 精确对角化模型（`weylc export-ed`）

`weyl-oracle` 的稳定子约化之后剩下一个普通的稀疏本征问题。`weylc export-ed` 把它写成 `ed_model.json`（schema `weyl.ed-model`：平移对称、动量块、具名 Wilson 环、参考态），并附两个求解脚本：`solve_ed.py`（NumPy/SciPy）和 `solve_ed_quspin.py`（QuSpin `user_basis`）。QuSpin 脚本写出带后验误差界和参考态重叠的 `weyl.ed-energies`，`weyl_oracle::check_ed_external` 先对照导出模型验证它，再做射线扫描残差检验。

```bash
$ weylc export-ed examples/toric_boundary.weyl --size-l 12 --height-w 2 --at J=1,x=1/10 --out ed_out
$ python3 ed_out/solve_ed.py ed_out/ed_model.json
[solve_ed] vacuum (k=0):       weyl=-24.1829310400  scipy=-24.1829310400  diff=1.1e-14  OK
[solve_ed] one-particle (k=π): weyl=-22.3910482200  scipy=-22.3910482200  diff=1.8e-14  OK
$ python3 ed_out/solve_ed_quspin.py ed_out/ed_model.json
```

```json
{
  "schema": "weyl.ed-model",
  "n_eff": 24,
  "constant": "-48/1",
  "z_terms": [{ "mask": "0x3", "coeff": "-1/1" }, { "mask": "0x6", "coeff": "-1/1" }],
  "x_terms": [{ "mask": "0x1", "coeff": "-1/10" }, { "mask": "0x5", "coeff": "-1/20" }],
  "sectors": [
    { "name": "vacuum", "momentum": "0", "dimension": 352, "expected": { "0": -24.18293104 } },
    { "name": "one-particle", "momentum": "pi", "dimension": 348, "expected": { "pi": -22.39104822 } }
  ]
}
```

## `weyl-ffi`

`weyl-ffi` 构建为 `rlib` 和 `cdylib`。没有核心 crate 依赖它，穿过它的每个数都是 `f64`：外部代码只是数值后端或用于检查的第二实现，绝不是精确值的来源。要求 double-double 精度的内核会被拒绝（`WEYL_E_PRECISION`）。

**向外。** C ABI（`include/weyl.h`）通过一个不透明句柄暴露 `weylc dump-ir --emit tir-json` 产生的内核。函数返回 `0` 或负的 `WEYL_E_*` 码，字符串用 `weyl_string_free` 释放，panic 不会展开到调用方。`python` feature 构建 `weyl` 模块（`Kernels`、`NativeKernels`、`NeuralRuntime`）。向量以 NumPy 数组零拷贝交换，输出与输入内存重叠时拒绝。

```c
char *error = NULL;
weyl_kernels *ks = weyl_kernels_from_json(json, &error);   /* 失败时返回 NULL 并给出消息 */
size_t n = weyl_kernel_size(ks, 1);
int rc = weyl_kernel_apply(ks, 1, input, output, n);        /* 0，或 WEYL_E_LENGTH 等 */
weyl_kernels_free(ks);
```

```julia
ks = ccall((:weyl_kernels_from_json, "libweyl_ffi"), Ptr{Cvoid}, (Cstring, Ptr{Ptr{UInt8}}), json, C_NULL)
rc = ccall((:weyl_kernel_apply, "libweyl_ffi"), Cint,
           (Ptr{Cvoid}, Csize_t, Ptr{Float64}, Ptr{Float64}, Csize_t), ks, 1, x, y, length(x))
```

**向内。** 每个外部库是一个 Cargo feature：

| Feature | 库 | 用途 |
| --- | --- | --- |
| `eigen` | 经 `cxx` 的 Eigen `SelfAdjointEigenSolver` | 稠密本征值，与 Rust 的 Jacobi 参考实现互相校验 |
| `lapack` | 通过 `lax::Lapack::eigh` 调用 LAPACK | 同上 |
| `arpack` | ARPACK `dsaupd`/`dseupd` | 以反向通信求大型 matvec 内核的最低本征对；ARPACK 把状态存在 `SAVE` 变量里，因此全进程只用一把锁 |
| `itensor` | 经 `cxx` 的 ITensor v3 | Pauli 哈密顿量的 DMRG 基态，返回能量、方差 $\langle H^2\rangle - \langle H\rangle^2$ 和最大键维；各次运行串行并重新播种，种子决定结果 |
| `hdf5` | `hdf5-metno` | `Kernels::write_hdf5`：每个内核一个组，变长 UTF-8 属性记录种类、描述和误差等级，数值写成数据集，完整 TIR JSON 写入 `tir_json`（精确值只保存在这里）；空 dataspace 读作错误 |

不启用任何 feature 时，`Kernels::tenpy_script` 和 `Kernels::itensor_script` 也能把全基 matvec 内核转成可运行的 TeNPy 或 ITensors.jl DMRG 脚本，其中的 Pauli 串经过精确合并，脚本输出 `{"energy": …}`。在测试用的四格点横场 Ising 内核上，Jacobi、Eigen 和 LAPACK 三者一致到 $10^{-10}$。

默认构建链接 BLAS 和 LAPACK。安装在非标准路径时可设置 `WEYL_LAPACK_LIB_DIR`。`hdf5` 功能通过 `hdf5-metno` 查找 HDF5 开发库。其他可选功能分别需要 Eigen 头文件（`WEYL_EIGEN_INCLUDE`）、ARPACK（`WEYL_ARPACK_LIB_DIR`）、已构建的 ITensor 目录（`WEYL_ITENSOR_DIR`）或 Python 开发文件。

## SDP 求解（`weylc sdp`）

`weylc sdp problem.json -o blocks.json` 把仿射 SDP（具名变量、目标方向、每块的精确有理上三角元素）导出为一个内核，依次包含目标值和按行主序排列的 PSD 块。加 `--solve solution.json` 则同时求解：

- 默认由 Clarabel 求解。Weyl 根据返回的解重新计算可行性残差和相对间隙。
- `--csdp csdp` 改为写出 SDPA 稀疏文件并调用 CSDP。

解中记录目标值、对偶界、相对间隙、原始与对偶不可行度、变量，以及每块的松弛矩阵、其谱和对偶矩阵。状态为 `optimal`、`inaccurate`、`primal_infeasible`（此时对偶矩阵是 Farkas 证书）、`unbounded`（此时变量给出改进射线）、`iteration_limit` 或 `stalled`；只有 `optimal` 时退出码为 0。若没有任何变量出现在块中，各块为常数，问题被精确判定：每块都半正定则最优，否则原始不可行，并给出秩一的 Farkas 证书。Python 中 `Kernels.solve_sdp(index)` 返回同样的记录。这些数值带来源的误差标签，永远不会成为精确值。

```console
$ weylc sdp examples/spectral_sdp.json -o blocks.json --solve solution.json
```

## 量子线路（`weylc quantum`）

全基厄米 matvec 内核可以作为时间演化运行：

```console
$ weylc quantum kernels.json --hamiltonian 0 --observable 1 --initial 5 \
    --time 1.0 --steps 40 --order 2 --shots 10000 --qasm circuit.qasm --job job.json
```

哈密顿量的 Pauli 项构成 $e^{-iHt}$ 的一阶或二阶乘积公式，写成作用于 `qubit[n] q` 的 OpenQASM 3 程序（量子比特 $i$ 对应基矢编号的第 $i$ 位，恒等部分为 `gphase`）。作业文件记录哈密顿量、观测量、扇区、初始基态、Trotter 设置、采样次数、种子和噪声模型，并给出乘积公式态误差的严格对易子界。内置态矢量后端运行从 OpenQASM 文本读回的程序，可在每个门后加退极化噪声（`--single`、`--two`、`--trajectories`），并对观测量的每一项采样 `--shots` 次（0 表示直接读态矢量）。结果给出估计值、标准误差、置信度 $1 - 10^{-3}$ 下的 Hoeffding 半宽，以及期望值上的 Trotter 界。误差标签列出后端、Trotter 界、采样与噪声，永远不是 `Exact`。

## `External` 来源标签

来自编译器之外的量要连同不确定度和来源一起声明：

```weyl
given  E_b : energy ± σ from sdpb
```

它的误差标签得到认知来源 `EpiSource::External("sdpb")`，显示为 `Epi{sdpb}`。名字是任意字符串，版本和精度不属于标签。外部求解器（QuSpin、SciPy、ITensor、CSDP、量子后端）的数值只能用作裁判比较、外推输入或数值界。符号候选（msolve 的基、导入的群表）只有经过 Weyl 自身的精确验证后才能成为 `Exact`。

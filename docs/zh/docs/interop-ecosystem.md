---
title: 外部软件互操作与生态集成
description: 详解 Weyl 的“自研与复用”哲学、四级互操作优先级、与 Mathematica/FORM/SymPy/GAP/QuSpin/Julia/SDPB 的数据与 ABI 桥接，以及外部结果的 `External` 来源标签。
group: 编译器与 AI 调度
subgroup: 生态互操作
order: 22
---

理论物理与计算科学已经积累了数十年经过实战检验的专业工具——FORM 的外存项流、GAP 的有限群特征标、msolve 的有限域 Gröbner 基、QuSpin/XDiag 的稀疏对角化、ITensor/TeNPy 的张量网络、SDPB/Clarabel 的高精度半正定规划，以及 Lean 4 / Mathlib 的形式化证明。Weyl 绝不试图闭门造车重演整个生态，而是坚持一条清晰的工程原则：**只自研别处没有的东西**。

Weyl 不可替代的核心资产集中在四个方面：一是物理类型系统，把统计性、守恒荷、不可约表示与任意子凝聚编码为静态类型，并对任意格点尺寸一次检查；二是误差标签，在编译期与运行期全程传播截断误差与外推/采样误差；三是通用 pCUT 与多变量团簇展开流水线，打通从系数递归、$T_n$ 按态筛选到有理重建的完整闭环；四是独立裁判与受控 LLM 沙盒，兼顾裁判独立性与零代数写权的 MCP 调度隔离。除此之外，凡有成熟实现的底层引擎一律按严格优先级复用。

## 自研与复用决策矩阵

下表总结了 Weyl 各子系统与现有成熟软件的边界划分及重新评估条件：

| Weyl 模块 | 现成成熟实现 | Phase 1 策略 | 重新评估触发条件 |
| --- | --- | --- | --- |
| 项流引擎（`weyl-cas`） | FORM、Symbolica | 仅实现纯内存哈希归并 + 排序输出，外存归并按需推迟 | 单节点峰值内存超过预算一半时 |
| 有限域重建（`weyl-num`） | FiniteFlow、FireFly | 自写 CRT + 先验界 Wang 重建；有理函数插值推迟 | Phase 2 出现符号参数时 |
| Pauli/稳定子（`weyl-canonical`） | Stim、QuantumClifford.jl | 照搬位压缩辛表算法，并用 Stim 生成对照测试集 | 无需重估 |
| ED 裁判（`weyl-oracle`） | QuSpin、XDiag、HΦ | 自写独立稳定子约化；约化模型可导出给现成 ED 复核 | 现成 ED 不支持 `Dd` 或特定扇区时 |
| 有限群与上同调（`weyl-topo`） | GAP、SageMath | 离线由 GAP 生成数据表随仓库发布，内核复核不变式 | 无需重估 |
| Gröbner 基与证明 | msolve、Lean 4 | 外部进程调用 + `weyl-num` 精确域回检 / Lean 核验 | 无需重估 |
| E-Graph 与大整数 | `egg`、`num-bigint` | 直接作为纯 Rust crate 依赖 | Phase 2 评估 `egglog` |

## 四级互操作优先级与许可证隔离

为了保持编译器核心 100% 纯 Rust（保障确定性、内存安全与跨线程一致），Weyl 将外部软件集成划分为四个优先级，**能用上一级就绝不用下一级**：

| 优先级 | 集成方式 | 典型目标生态 | 核心优势与约束 |
| --- | --- | --- | --- |
| **1（默认）** | 生成数据或脚本，独立进程运行 | FORM、GAP、msolve、SDPB、QuSpin、TeNPy、Mathematica | 零链接耦合、完全隔离 GPL/商业许可证、天然可审计 |
| **2** | 稳定 C ABI（`bindgen` `-sys` / `weyl-ffi`） | LAPACK、ARPACK、Julia `ccall`、Clarabel | 零拷贝数值数组传递，无 C++ ABI 脆弱性 |
| **3** | PyO3 扩展模块（`cdylib`） | Python、NumPy、SciPy、SymPy、TeNPy | 直接暴露 `SeriesTable` 与 `LinearOperator` |
| **4（最后手段）** | `cxx` 安全 C++ 绑定 | ITensor C++、Eigen、MLIR C++ API | 仅限无 C ABI 的模板库；C++ 异常转 Rust `Result` |

::: warning 许可证与裁判独立性红线
在许可证边界上，FORM 与 GAP 采用 GPL 许可，Symbolica 存在商业使用限制；Weyl 仅将它们作为**外部进程或离线数据表生成器**调用，绝不静态或动态链接进 `weylc`，从而保持主仓库的 Apache-2.0 / MIT 双许可纯净。与此同时，裁判独立性绝不因复用外部工具而放松：将约化后的有效模型导出给 QuSpin 或 SciPy 求解时，外部求解器仅充当独立裁判的**第二实现**，与被验证的 pCUT 路径零代码共享，稳定子约化本身仍由 `weyl-oracle` 独立完成。
:::

## 符号生态互操作：Mathematica、FORM、SymPy 与 GAP

### 1. Mathematica、FORM 与 SymPy 表达式交换

Weyl 将验证后的 `SeriesTable`（单变量或多变量有理系数级数）与 SIR 符号模板导出为标准化 JSON 或文本格式，与主流计算机代数系统双向衔接。面对中间项流规模突破单机内存的展开任务，可将 KIR 项流按规范化单项式导出为 FORM `.frm` 脚本，借助其外存归并引擎做对照复核，再回收结果交由 `weyl-num` 重新做精确有理核验。面向 Mathematica 与 SymPy，编译器支持直接导出精确有理数级数（`Rational[p, q]` 或 `sympy.Rational(p, q)`）与参数化哈密顿量，方便物理学者在笔记本环境中进行解析延拓、绘图，或与既有手推草稿逐项比对。

```bash
# 导出多变量级数表为 SymPy / Mathematica / JSON 格式
$ weylc export-series examples/toric_boundary.weyl --format=sympy -o gap_series.py
$ weylc export-series examples/toric_boundary.weyl --format=mathematica -o gap_series.wl
```

导出的 `gap_series.py` 保留完整有理数精度与误差标签，可直接用于 SymPy 符号比对：

```python
from sympy import Rational, symbols
x, k1, k2 = symbols("x kappa1 kappa2")
# 由 weylc export-series 生成（Trunc: Box(total_order=12), Epi: Exact）
gap_series = Rational(2, 1) - Rational(2, 1)*x - Rational(1, 2)*x**2 + Rational(3, 4)*x*k1
```

### 2. GAP 有限群与特征标表（`weyl-topo`）

对于非阿贝尔量子双模型 $D(G)$ 的拓扑序类型检查与边界凝聚判定（如 $S_3, A_4, D_n$），群表示论数据（共轭类、中心化子、特征标表、$S$/$T$ 模矩阵与 3-上循环 $\omega \in H^3(G, U(1))$）无需在 Rust 中重造轮子，设计上由 GAP 离线生成确定性 JSON 数据表并随仓库版本化发布。*当前状态：仓库里还没有 GAP 数据表。`weyl-topo` 自己计算群、特征标表（Burnside–Dixon）、$H^2(G, U(1))$ 与 $D(G)$ 数据；生成脚本 `tools/gen_group_tables.g` 已有但尚未运行。*

无论数据源自离线表还是外部工具，`weyl-topo` 读取后都**绝不盲信外部输入**，而是在分圆域 $\mathbb{Q}(\zeta_n)$ 上独立复核核心代数不变式：

$$S^\dagger S = I, \qquad (ST)^3 = S^2 = C, \qquad N_{ab}^c = \sum_d \frac{S_{ad} S_{bd} S_{cd}^*}{S_{0d}} \in \mathbb{Z}_{\ge 0}$$

只有通过精确复核的数据表才会被接受进入 `Exact` 类型检查层。

### 3. Gröbner 基（`msolve`）与定理证明（Lean 4）

::: warning 当前状态
目前并不调用 `msolve`。`solve` 语句运行在 `weyl-num` 的进程内实现上（`solve/modular.rs`）：在 $\mathbb{Q}(\zeta_n)$ 的每个嵌入下做 $\mathbb{F}_p$ 上的 Buchberger、Vandermonde 插值、CRT，再在 $\mathbb{Q}(\zeta_n)$ 上精确核验，并以精确 Buchberger 作为退路。把 $\mathbb{F}_p$ 这一步交给 `msolve`，仍是为更大方程组保留的计划。
:::

在 Phase 2 的多项式方程组反解（`solve for ... such that ...`）中，Weyl 将线性约化后的模素数多项式理想交给外部进程 `msolve` 计算首一约化 Gröbner 基，再通过 Vandermonde 插值与 CRT 回到 $\mathbb{Q}(\zeta_n)$，最后由 `weyl-num` 在精确域上核验双向理想包含与全部 S-polynomial 约化为零。类似地，`weyl-lean` 将 Weyl 定理目标翻译为 Lean 4 源码，调用外部 `lean` 进程做形式化证明验证。

## 数值生态互操作：Python、Julia 与 `weyl.ed-model`

### 1. 导出约化 ED 模型（`weylc export-ed`）

如 `weyl-oracle/src/export.rs` 所示，稳定子约化是 Weyl 独有的核心逻辑，而约化之后剩下的则是标准稀疏本征值问题。`weylc export-ed` 将其序列化为 `weyl.ed-model` JSON（含平移对称性、动量块、具名 Wilson loop 与参考态），并同时写出两份独立脚本：`solve_ed.py`（NumPy/SciPy）与 `solve_ed_quspin.py`（QuSpin `user_basis`）。其中 `solve_ed_quspin.py` 产出带后验误差界与参考态重叠度的 `weyl.ed-energies`，由 `weyl-oracle::check_ed_external` 核对导出模型一致性后再执行射线残差比对：

```json
{
  "schema": "weyl.ed-model",
  "n_eff": 24,
  "constant": "-48/1",
  "z_terms": [
    { "mask": "0x3", "coeff": "-1/1" },
    { "mask": "0x6", "coeff": "-1/1" }
  ],
  "x_terms": [
    { "mask": "0x1", "coeff": "-1/10" },
    { "mask": "0x5", "coeff": "-1/20" }
  ],
  "sectors": [
    { "name": "vacuum", "momentum": "0", "dimension": 352, "expected": { "0": -24.18293104 } },
    { "name": "one-particle", "momentum": "pi", "dimension": 348, "expected": { "pi": -22.39104822 } }
  ]
}
```

### 2. Python（PyO3）、C / Julia（C ABI）与 C++（`cxx`）：`weyl-ffi`

`weyl-ffi` 是薄互操作层，同时产出 `rlib` 与 `cdylib`。核心 crate 都不依赖它；跨过边界的只有双精度数：外部代码只作数值后端或裁判的第二实现，永不产生 Exact 层的值。

向外暴露接口分为两条路径。C ABI（`include/weyl.h`、`libweyl_ffi.so`）把 `weylc dump-ir --emit tir-json` 写出的内核封装在不透明句柄之后，函数返回 `0` 或负的 `WEYL_E_*` 错误码，字符串由 `weyl_string_free` 释放，且 panic 不会跨边界展开到调用方；测试中包含一个以 `-Wall -Wextra -Werror` 编译的 C 程序实际调用该库。面向 Python 的绑定（特性 `python`，基于 PyO3）则提供模块 `weyl`，暴露 `Kernels.from_json`、`eval`、`eval_at`、`apply`、`matrix`、`spectrum(index, backend)`、`cross_check` 与 `backends()`，将 `libweyl_ffi.so` 链接或复制为 `weyl.so`（或用 maturin 构建）即可直接导入。

向内调用外部数值库同样提供两条路径。启用 `eigen` 特性时，通过 `cxx` 桥接 C++ Eigen 的 `SelfAdjointEigenSolver` 并封装为不透明的 `DenseSolver`，所有可失败函数一律声明为 `-> Result<_>`，矩阵不对称引发的 `std::invalid_argument` 或 `std::out_of_range` 等 C++ 异常都会在 Rust 侧转为 `Err` 而不会跨边界展开。启用 `lapack` 特性时，则通过 `bindgen` 在构建期由 `cabi/lapack_abi.h` 生成声明，经 Fortran ABI 直接调用 LAPACK 的 `dsyev`。

三个本征求解器（Rust 写的 Jacobi 参考实现、Eigen、LAPACK）由 `cross_check` 相互比对；在测试用的四格点横场 Ising 内核上三者一致到 $10^{-10}$。

```c
#include "weyl.h"

char *error = NULL;
weyl_kernels *ks = weyl_kernels_from_json(json, &error);     /* 失败时返回 NULL 并给出消息 */
size_t n = weyl_kernel_size(ks, 1);                           /* matvec 内核的维数 */
int rc = weyl_kernel_apply(ks, 1, input, output, n);          /* 0，或 WEYL_E_LENGTH 等 */
double e;  weyl_kernel_eval(ks, 0, 0.1, &e);                  /* 级数在 x = 0.1 处的值 */
weyl_kernels_free(ks);
```

```julia
# 在 Julia 中调用同一个库
ks = ccall((:weyl_kernels_from_json, "libweyl_ffi"), Ptr{Cvoid}, (Cstring, Ptr{Ptr{UInt8}}), json, C_NULL)
rc = ccall((:weyl_kernel_apply, "libweyl_ffi"), Cint,
           (Ptr{Cvoid}, Csize_t, Ptr{Float64}, Ptr{Float64}, Csize_t), ks, 1, x, y, length(x))
```

::: warning `weyl-ffi` 尚未做到的
要求 double-double 精度的内核会被拒绝（`WEYL_E_PRECISION`）；没有 `scipy.sparse.linalg.LinearOperator` 包装，没有 ITensor 绑定，也没有 Arrow / HDF5 写出。下面的列式模式是计划中的交换格式，尚未实现。各特性分别需要 Eigen 头文件（`WEYL_EIGEN_INCLUDE`）、liblapack 与 libclang（`WEYL_LAPACK_LIB_DIR`、`LIBCLANG_PATH`）以及 Python 开发文件。
:::

#### Arrow / HDF5 列式交换 Schema（计划中）

为了在跨语言分析流水线（Pandas、Polars、DataFrames.jl、TeNPy）中保持**精确有理数不丢失精度**且**误差标签随数据同行**，Weyl 的列式导出计划采用固定 Schema：

| 列名 | Arrow / HDF5 类型 | 语义说明 |
| --- | --- | --- |
| `observable` | `Utf8` | 观测量标识（如 `e0`、`gap_k_pi`） |
| `total_order` | `UInt32` | 多变量项的总次数 $n = \sum_i e_i$ |
| `exponents` | `List<UInt16>` | 展开变量指数向量 $[e_x, e_{\kappa_1}, e_{\kappa_2}]$ |
| `coeff_num` / `coeff_den` | `Utf8` | 任意精度有理数分子与分母十进制字符串（杜绝 `f64` 截断） |
| `coeff_f64` | `Float64` | 仅供快速绘图的双精度近似值 |
| `err_trunc` / `err_epi` | `Utf8` | 序列化后的误差标签（截断部分与来源部分） |

## 量子自举与 SDP 求解器导出（SDPB / Clarabel） <Badge type="warning" text="设计稿" />

在 Phase 2/3 的量子多体自举（quantum bootstrap）工作流中，Weyl 的符号内核负责构造厄米正定约束矩阵 $M(\vec{c}) \succeq 0$（利用对称群不可约表示做块对角化并保留精确有理系数），随后将 `TirKernel::SdpBlock` 导出给成熟的高精度半正定规划求解器。对于大规模、任意精度（如 256–1024 bit）的共形与多体自举任务，编译器导出标准 PMP（Polynomial Matrix Program）JSON/XML 文件交给 SDPB 求解；对于中小规模双精度的快速原型探测与可行性界扫描，则直接对接纯 Rust / C ABI 的 Clarabel。

```bash
# 导出约化 ED 模型并运行独立 NumPy/SciPy 或 QuSpin user_basis 第二实现交叉校验
$ weylc export-ed examples/toric_boundary.weyl --size-l 12 --height-w 2 --at J=1,x=1/10 --out ed_out
$ python3 ed_out/solve_ed.py ed_out/ed_model.json
[solve_ed] vacuum (k=0):       weyl=-24.1829310400  scipy=-24.1829310400  diff=1.1e-14  OK
[solve_ed] one-particle (k=π): weyl=-22.3910482200  scipy=-22.3910482200  diff=1.8e-14  OK
$ python3 ed_out/solve_ed_quspin.py ed_out/ed_model.json   # 产出 weyl.ed-energies 供 check_ed_external 校验

# 导出量子自举半正定规划块给 SDPB
$ weylc export-sdp examples/ising_bootstrap.weyl --solver=sdpb --precision=512 -o pmp.json
$ pmp2sdp --precision=512 -i pmp.json -o sdp_out && sdpb --precision=512 -s sdp_out
```

## 外部结果的来源标签 <Badge type="warning" text="设计稿" />

外部工具的数值结果或未经验证的符号结果进入 Weyl 推导链时，编译器会在误差标签中加入来源 `EpiSource::External(name)`。`name` 是一个字符串，通常是工具名，显示为 `Epi{name}`；版本、精度等参数不在标签里：

```weyl
// 外部 SDPB 求解结果带 External("sdpb") 来源，不能当作 Exact 使用
let lower_bound: Scalar<Epi{sdpb}> =
    import_sdpb("runs/ising_bootstrap/out.txt")

// 只有经 Weyl 精确内核独立复核的结果才是 Exact
let verified_groebner: Ideal<Exact> =
    verify_groebner(import_msolve("runs/d_s3_boundary.ms"))
```

::: tip 溯源不变式
来自 QuSpin、SciPy、ITensor、SDPB 等工具的数值外部结果始终携带 `External` 来源，只能用于 `compare` 门控、外推参考或提供数值界。来自 msolve Gröbner 基、GAP 特征标表或 FORM 中间结果的符号外部候选则先以候选态进入系统，**必须经 Weyl 内部精确内核独立核验**（如理想包含、模矩阵恒等式或正规形差为零）后，方可提升为 `Exact`。
:::

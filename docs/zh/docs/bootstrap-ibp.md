---
title: 量子自举（SDP）
description: 把量子力学与矩阵模型自举写成精确的仿射 SDP，经 `weylc sdp` 用 Clarabel 或 CSDP 数值求解。
group: 高能物理与场论
subgroup: 自举与散射振幅
order: 10
status: draft
---

量子自举把算符正定性约束化为有理数上的线性代数。自举给出的界是一个仿射半正定规划：矩阵本身是精确的，最优值由数值求解器求得。`weylc` 在误差标签中严格区分这一点：SDP 的解永远不是 `Exact`。

## 量子自举

### 矩矩阵正定性

对厄米的 $H$、态 $|\psi\rangle$ 和算符 $\mathcal{O}_1, \dots, \mathcal{O}_K$，矩矩阵半正定：

$$\mathcal{M}_{ij} = \langle \psi | \mathcal{O}_i^\dagger \mathcal{O}_j | \psi \rangle \succeq 0.$$

若 $H|\psi\rangle = E|\psi\rangle$，还有

$$\langle [H, \mathcal{O}] \rangle = 0, \qquad \langle H \mathcal{O} \rangle = E \langle \mathcal{O} \rangle.$$

对非谐振子 $H = p^2 + x^2 + g x^4$（$[x, p] = i$），取 $\mathcal{O} = x^s p$ 得到递推

$$4 t E \langle x^{t-1} \rangle + t(t-1)(t-2) \langle x^{t-3} \rangle - 4(t+1) \langle x^{t+1} \rangle - 4 g (t+2) \langle x^{t+3} \rangle = 0,$$

再加上宇称与 $\langle 1 \rangle = 1$，每个偶数阶矩都是 $(E, \langle x^2 \rangle)$ 的多项式。对势为 $W(M)$ 的大 $N$ 厄米矩阵模型，单迹矩满足圈方程

$$\left\langle \operatorname{Tr}\!\left(W'(M) M^n\right) \right\rangle = \sum_{k=0}^{n-1} \left\langle \operatorname{Tr} M^k \right\rangle \left\langle \operatorname{Tr} M^{n-1-k} \right\rangle \qquad (N \to \infty).$$

只留下有限个未知量后，$\mathcal{M} \succeq 0$ 就是关于它们的 SDP。

### 在 Weyl 中

表层语言有这类态集合的承载类型：`moment_cone of H in sector S` 的类型是 `Ty::States`，记录其中的态在扇区 `S` 中对 `H` 定态；`H` 不是厄米的或 `S` 不是已声明的扇区时会被拒绝。

```weyl
define K ≔ moment_cone of H in sector S
```

<Badge type="warning" text="设计稿" /> 由 `moment_cone` 声明自动生成矩矩阵尚未实现。当前 SDP 以 JSON 形式的 `SdpProblem` 给出：具名 `variables`、`sense`（`minimize` 或 `maximize`）、仿射 `objective`，以及若干 `blocks`，每块有 `dimension` 和上三角 `entries`，元素值是系数为精确有理数的仿射表达式。`weylc sdp` 把它导出为数值内核，并可用 Clarabel 或 CSDP 求解（[SDP 求解](./interop-ecosystem#sdp-求解-weylc-sdp)）。解中的每个数都是浮点估计，带着问题本身的误差标签；把其中的值引入程序时，要以外部来源（如 `Epi{sdpb}`）声明。

---
title: Quantum Bootstrap (SDP)
description: Quantum-mechanical and matrix-model bootstrap as exact affine SDPs solved numerically with Clarabel or CSDP via `weylc sdp`.
group: High Energy & Field Theory
subgroup: Bootstrap & Amplitudes
order: 10
status: draft
---

Quantum bootstrap turns operator positivity constraints into linear algebra over exact rationals. A bootstrap bound is an affine semidefinite program whose matrices are exact, while its optimum is found numerically. `weylc` keeps that distinction in the error tag: an SDP solution is never `Exact`.

## Quantum Bootstrap

### Moment-Matrix Positivity

For a Hermitian $H$, a state $|\psi\rangle$ and operators $\mathcal{O}_1, \dots, \mathcal{O}_K$, the moment matrix is positive semidefinite:

$$\mathcal{M}_{ij} = \langle \psi | \mathcal{O}_i^\dagger \mathcal{O}_j | \psi \rangle \succeq 0.$$

An eigenstate with $H|\psi\rangle = E|\psi\rangle$ also satisfies

$$\langle [H, \mathcal{O}] \rangle = 0, \qquad \langle H \mathcal{O} \rangle = E \langle \mathcal{O} \rangle.$$

For the anharmonic oscillator $H = p^2 + x^2 + g x^4$ with $[x, p] = i$, the choice $\mathcal{O} = x^s p$ gives the recursion

$$4 t E \langle x^{t-1} \rangle + t(t-1)(t-2) \langle x^{t-3} \rangle - 4(t+1) \langle x^{t+1} \rangle - 4 g (t+2) \langle x^{t+3} \rangle = 0,$$

so with parity and $\langle 1 \rangle = 1$ every even moment is a polynomial in $(E, \langle x^2 \rangle)$. For a large-$N$ Hermitian matrix model with potential $W(M)$, single-trace moments obey the loop equations

$$\left\langle \operatorname{Tr}\!\left(W'(M) M^n\right) \right\rangle = \sum_{k=0}^{n-1} \left\langle \operatorname{Tr} M^k \right\rangle \left\langle \operatorname{Tr} M^{n-1-k} \right\rangle \qquad (N \to \infty).$$

Fixing all but finitely many unknowns makes $\mathcal{M} \succeq 0$ an SDP in those unknowns.

### In Weyl

The surface language has the carrier for this set of states: `moment_cone of H in sector S` has type `Ty::States`, records that its states are stationary under `H` in sector `S`, and is rejected unless `H` is Hermitian and `S` is a declared sector.

```weyl
define K ≔ moment_cone of H in sector S
```

<Badge type="warning" text="Draft" /> Generating the moment matrix automatically from a `moment_cone` declaration is not implemented. The SDP is written as an `SdpProblem` in JSON: named `variables`, a `sense` (`minimize` or `maximize`), an affine `objective`, and `blocks`, each a `dimension` and the upper-triangle `entries` whose values are affine expressions with exact rational coefficients. `weylc sdp` exports it as a numerical kernel and optionally solves it, with Clarabel or CSDP ([SDP solving](./interop-ecosystem#sdp-solving-weylc-sdp)). Every number in the solution is a floating-point estimate that carries the problem's error tag; a value taken from it into a program is declared with an external source such as `Epi{sdpb}`.

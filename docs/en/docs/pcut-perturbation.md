---
title: High-Order pCUT, Cluster Expansion & Extrapolation
description: Statically verified equidistant spectra, Knetter–Uhrig flow-equation recursion, linked-cluster expansions, prime-field rational reconstruction, dlog-Padé extrapolation, and oracle verification in Weyl.
group: Condensed Matter Physics
subgroup: Many-Body & Perturbation
order: 6
---

Perturbative Continuous Unitary Transformations (pCUT) map a perturbed quantum many-body Hamiltonian into an effective quasiparticle-conserving Hamiltonian $H_{\mathrm{eff}}$ order by order in exact arithmetic. In practice, hand-coded pCUT pipelines break silently when $H_0$ is not equidistant, when a cluster embedding factor is miscounted, or when floating-point rounding corrupts high-order Padé poles.

Weyl makes the entire pipeline—from static spectral preconditions to rational flow recursion, linked-cluster expansion, prime-field reconstruction, dlog-Padé extrapolation, and independent oracle comparison—a single verified compilation target (`examples/toric_boundary.weyl`).

## Equidistant Spectrum Precondition (`T-Pcut`)

Standard pCUT requires the unperturbed Hamiltonian $H_0$ to have an equidistant spectrum bounded from below, and the perturbation $V$ to decompose into finitely many quasiparticle-changing operators $T_n$:

$$H = E_{\mathrm{ref}} + \varepsilon_0 \left( Q + \sum_{n=-N}^{N} \lambda \, T_n \right), \qquad [Q, T_n] = n \, T_n,$$

where $Q$ has integer eigenvalues $0, 1, 2, \dots$ and $\varepsilon_0 = 2 \cdot \gcd(\text{couplings of } H_0)$ is the unique energy quantum.

In `examples/toric_boundary.weyl`, the rough–smooth $\mathbb{Z}_2$ Toric Code cylinder is declared with an integer bulk coupling $J$:

```weyl
given  J : positive integer
given  x, κ₁, κ₂ : small parameter

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define V  ≔ − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
define H  ≔ H₀ + V

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1
```

`expand … of H around H₀` fixes the split: $V = H - H_0$, computed term by term. Terms are matched by their canonical operator and summation domain, not by how they are written. So `define H ≔ H₀ + V`, a single expanded sum, and a sum that repeats `Z` in both places all give the same split. An $H_0$ term absent from $H$ enters $V$ with the opposite sign. A coefficient that is not a polynomial in the parameters (such as `Z / J` or `cos(θ) Z`) is never rounded to $\pm 1$. It gets a distinct symbolic placeholder, so downstream evaluators fail closed instead of using the wrong coupling. Mixed Pauli grades and products containing sums must be expanded first; they are not silently lowered as identity terms. A file may hold several `expand` declarations. Each one is lowered to its own `SirModel` (`lower_sir_for_expand`), so the second expansion is never evaluated against the first one's $H_0$/$V$ split.

At compile time, rule `T-Pcut` checks three invariants without constructing any Hilbert-space matrix. First, it verifies mutual commutation across $H_0$ by checking every pair of templates with $O(C \cdot T_0^2 \cdot R^d)$ symplectic tests, emitting `E0413` on any violation. Second, it establishes a provable common energy quantum: each $H_0$ term squares to $1$ with an integer weight, fixing $\varepsilon_0 = 2$ and $Q = N_m + J N_e$. Third, it derives a finite $T_n$ decomposition directly from the flip masks, which determine the allowed $\Delta Q$ sets: $\sigma^x_{d_i} \mapsto \{-2, 0, +2\}$, $\sigma^z_{d_i} \mapsto \{-J, +J\}$, and $\sigma^z_{h_i} \mapsto \{-2J, 0, +2J\}$. Integer weights are an implementation restriction: commensurable rational weights (e.g. $J = 3/2$, quantum $\varepsilon_0 = 1$) also admit a common quantum, but `T-Pcut` does not accept them.

Changing `J` to a continuous symbol immediately fails type checking:

```bash
error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> examples/toric_boundary.weyl:17:15
   |
17 | define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
   |               ^^^^^^^^^ term `A` carries non-integer coupling `J (continuous real)`; no common energy quantum exists
   | [T-Pcut] coupling `J (continuous real)` on `A` is continuous, so H₀ eigenvalues are not provably integer multiples of a single quantum ε₀
   = help: declare the coupling as `positive integer` (assumption A3), or use epCUT (planned for Phase 2)
```

## Flow-Equation Coefficient Recursion in `weyl-series`

After rescaling to the dimensionless Hamiltonian $\tilde{H} = Q + V/\varepsilon_0$ (so couplings enter as $x/2, \kappa_1/2, \kappa_2/2$ and final order-$k$ physical coefficients scale by $\varepsilon_0^{1-k}$), `weyl-series` integrates the Knetter–Uhrig quasiparticle-conserving flow equation:

$$\frac{d \tilde{H}(\ell)}{d\ell} = [\eta(\ell), \tilde{H}(\ell)], \qquad \tilde{H}(\ell) = Q + \sum_{k \ge 1} \lambda^k \sum_{|\mathbf{m}|=k} F(\ell; \mathbf{m}) \, T(\mathbf{m}),$$

where $\mathbf{m} = (m_1, \dots, m_k)$, $M(\mathbf{m}) = \sum_i m_i$, $T(\mathbf{m}) = T_{m_1}\cdots T_{m_k}$ (rightmost operator acts first), and the generator uses $\eta(\ell) = \sum_{k,\mathbf{m}} \operatorname{sgn}(M(\mathbf{m})) F(\ell; \mathbf{m}) T(\mathbf{m})$. Projecting onto each word $\mathbf{m}$ yields the exact ODE recursion:

$$\frac{d F(\ell; \mathbf{m})}{d\ell} = -|M(\mathbf{m})| \, F(\ell; \mathbf{m}) + \sum_{\mathbf{m} = (\mathbf{m}_1, \mathbf{m}_2)} \big[\operatorname{sgn} M(\mathbf{m}_1) - \operatorname{sgn} M(\mathbf{m}_2)\big] F(\ell; \mathbf{m}_1) F(\ell; \mathbf{m}_2),$$

with initial condition $F(0; \mathbf{m}) = 1$ for $|\mathbf{m}| = 1$ and $0$ otherwise. The effective Hamiltonian coefficients are $C(\mathbf{m}) = F(\infty; \mathbf{m})$, which vanish unless $M(\mathbf{m}) = 0$.

### Exact $\mathbb{Q}$ Integration & Caching

Each $F(\ell; \mathbf{m})$ is represented as a finite exact sum $\sum_{p,q} a_{p,q} \ell^p e^{-q\ell}$ with $a_{p,q} \in \mathbb{Q}$ and $q \in \mathbb{N}$. Multiplying by the integrating factor $e^{|M|\ell}$ maps resonant terms ($q = |M|$) to $\ell^{p+1}/(p+1)$ with zero rounding error. As a built-in convergence self-check, taking the $\ell \to \infty$ limit retains only $q = 0$ terms, and every surviving term must satisfy $p = 0$; any $p > 0$ signals a non-convergent flow and aborts as an internal compiler error.

Because $C(\mathbf{m})$ depends only on the allowed $n$-set and order $k$—never on the lattice—tables are memoized by $|\mathbf{m}|$ and cached on disk (~$4.8 \times 10^6$ sequences for TFIM at $k=14$). At second order, for example, $C(-N, +N) = -1/N$, which after restoring $\varepsilon_0 = 2$ yields the exact Stage A ground-state energy density $e_0 = -1 - \frac{1}{4}x^2 - \frac{1}{64}x^4 - \cdots$.

### epCUT Core: Non-Equidistant Spectra over $\mathbb{Q}(J)$

`weyl_series::epcut` solves the same flow equation when the excitation energies of $H_0$ have no common quantum. The integers $m_i$ become elements of an exact ordered field $F$: $\mathbb{Q}$, or $\mathbb{Q}(J)$ with signs taken on a **chamber**, an open interval of $J$ on which every quantity the flow depends on keeps its sign. $V$ is split as $\sum_d T_d$ with $[H_0, T_d] = d\,T_d$, $d \in F$, and each $F(\ell; \mathbf{m})$ is a finite sum $\sum c\,\ell^p e^{-\mu \ell}$ with $c, \mu \in F$, integrated in closed form. The coefficients $C(\mathbf{m})$ are therefore exact rational functions of $J$, valid on the whole chamber.

```rust
use weyl_series::epcut::{effective_hamiltonian, Chamber, FlowField, RatFn};

// H₀ = diag(0, 1, J, 1 + J): two unrelated gaps, 1 and J.
let j = RatFn::symbol();
let one = RatFn::from_i64(1);
let levels = vec![RatFn::from_i64(0), one.clone(), j.clone(), one.add(&j)];
let chamber = Chamber::new(q(1, 1), q(2, 1)).unwrap();        // 1 < J < 2
let h_eff = effective_hamiltonian(&levels, &v, 5, &chamber)?;  // h_eff[k − 1] is the x^k coefficient
// e.g. the second-order ground-state shift for V₀₁ = 1, V₀₂ = 2, V₀₃ = 3:
//   h_eff[1][0][0] = −1 − 4/J − 9/(1 + J)
```

A sign that is not constant on the chamber is an error that names the wall, not a silent choice:

```text
the chamber crosses a wall: 1 + (-1)*J vanishes at J = 1, inside the chamber (1/2, 3/2)
```

The module is checked three ways: on integer energies every flow function equals the pCUT one term by term (all 1,364 sequences over $\{\pm 1, \pm 2\}$ up to length 5); on the two-gap spectrum above the diagonal entries equal textbook Rayleigh–Schrödinger theory through order 5, computed by a separate recursion; and on a degenerate level the second and third orders equal the Schrieffer–Wolff formulas.

::: warning Not reachable from source
`effective_hamiltonian` works on a finite matrix. It is not connected to the cluster expansion or the front end: `given J : real number` followed by `expand … pCUT` still stops with `E0412`.
:::

## Schrieffer–Wolff Expansion on Finite Clusters

pCUT needs an equidistant unperturbed spectrum. When the low-energy sector is separated by several incommensurate scales (a Hubbard $U$, a Hund coupling, a crystal field), the same question, "what is the effective Hamiltonian inside a sector of $H_0$?", is answered by a Schrieffer–Wolff transformation $H_{\text{eff}} = e^{S} H e^{-S}$ with $[H_{\text{eff}}, H_0] = 0$. In Weyl it is one `expand` statement on a fermion model:

```weyl
model  Hubbard dimer: superexchange by a Schrieffer-Wolff expansion

units  U = 1
given  Λ : open chain of 2 sites
given  c↑, c↓ : fermion on vertices(Λ)
given  U : energy
given  t : small parameter

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_i (c↑†_i c↑_{i+1} + c↑†_{i+1} c↑_i + c↓†_i c↓_{i+1} + c↓†_{i+1} c↓_i)
define H  ≔ H₀ + V

claim  H : Hermitian
claim  [c↑†_i c↑_i c↓†_i c↓_i, c↑†_i c↑_i] = 0

expand H_eff ≔ SW of H around H₀ to O(t⁵)

compare H_eff with exact spectrum
```

The static premises (rule `T-SW`) are that the lattice is a finite cluster, that $H_0$ has numeric coefficients after the `units` declaration (so that every energy denominator is a rational number), that $V$ is linear in each small parameter, and that both are Hermitian and of even fermion parity. A symbolic $H_0$ scale or an infinite lattice is rejected with `E0412`, a non-Hermitian perturbation with `E0301`.

On the cluster, a sum `Σ_i` ranges over the cluster's sites $1..N$ when its domain is the binder itself or a site set of the declared lattice, such as `sites(Λ)`. It may also name the sites explicitly: a range `1..3` or `1..=3`, with or without braces, a single site `2`, or a list `{1, 3}`. Any other domain stops the expansion with an error. It is never treated as the whole cluster.

`weyl-series::sw` then works on normal-ordered fermion polynomials over $\mathbb{Q}(i)$. Every perturbation is split into components of definite energy transfer under $\mathrm{ad}_{H_0}$, using the minimal polynomial of $\mathrm{ad}_{H_0}$ on the Krylov space of the operator, so the spectrum of $H_0$ need not be equidistant and several small parameters are expanded jointly, with the remainder tracked as a monomial ideal. The generator at each order is $S = \sum_{m \neq 0} W_m / m$ and the effective Hamiltonian is the $m = 0$ part.

```bash
$ weylc run examples/hubbard_dimer_sw.weyl
model: Hubbard dimer: superexchange by a Schrieffer-Wolff expansion
sir: 0 term template(s), 3 derive node(s)
fermion cluster: 4 mode(s), perturbation in (t)
H_eff = H₀ + … through total order 4:
  t · [−c↑†_1 c↑_2 − c↑†_1 c↓†_1 c↑_1 c↓_2 + …]
  t² · [−2 c↑†_1 c↓†_1 c↑_1 c↓_1 − 2 c↑†_1 c↓†_1 c↑_2 c↓_2 + 2 c↑†_1 c↓†_2 c↑_1 c↓_2 − …]
  t⁴ · [8 c↑†_1 c↓†_1 c↑_1 c↓_1 + 8 c↑†_1 c↓†_1 c↑_2 c↓_2 − 8 c↑†_1 c↓†_2 c↑_1 c↓_2 + …]
verdict [oracle.sw_spectrum]: Pass
```

(Long brackets are abbreviated here with `…`.) On the half-filled Néel configuration the second-order coefficient is $-2t^2/U$ per configuration, i.e. the superexchange $J = 4t^2/U$, and the fourth-order one reproduces the expansion $-4t^2/U + 16t^4/U^3$ of the exact singlet energy.

`compare H_eff with exact spectrum` is lowered to the pass `oracle.sw_spectrum`. The oracle shares no code with the expansion: it rebuilds $H$ and every coefficient of $H_{\text{eff}}$ as matrices on Fock space with its own Jordan–Wigner signs and checks, exactly modulo several 63-bit primes, that each coefficient commutes with $H_0$ and that $\operatorname{Tr} H^k = \operatorname{Tr} H_{\text{eff}}^k$ order by order for $k \le 4$ in every symmetry block. With declared symmetries it also checks $\operatorname{Tr} g\,H^k$ for every group element $g$, times powers of $\vec S^2$ under spin rotations, so the levels must also sit in the right irreps and spin multiplets. Clusters above 20 modes or with bosons are checked one low-energy manifold at a time. A separate footprint check rejects any monomial that no connected chain of perturbation terms can produce. The trace identities are necessary for isospectrality, not sufficient. Changing one fourth-order coefficient by one, dropping the second-order term, or putting the bare hopping back are each rejected, with `first_bad_order` 4, 2 and a block-diagonality failure respectively.

SW supports finite chains, rings and patches of square, triangular and honeycomb lattices, with up to 64 fermion modes and 64 boson modes. The fields in `H` and `H₀` must share a lattice. Specify its geometry explicitly, for example `given Λ : open chain of 4 sites`. Unrecognized geometries produce an error. Each term of $H-H_0$ must be linear in exactly one real parameter. SW computes through total order 200 at most. No comparison has been made against other Schrieffer–Wolff codes on shared benchmarks.

## Linked-Cluster Expansion (LCE) & Prime-Field Reconstruction

Because $H_{\mathrm{eff}}$ is cluster-additive, extensive observables are computed on finite connected graphs $c$ rather than the thermodynamic lattice:

$$O_{\mathrm{bulk/bdy}} = \sum_{c \in \mathcal{G}_{\le k}} \frac{L(c)}{|\mathrm{Aut}(c)|} \, \tilde{O}(c), \qquad \tilde{O}(c) = O(c) - \sum_{c' \subsetneq c} N(c' \hookrightarrow c) \, \tilde{O}(c'),$$

where $L(c)$ is the lattice embedding count per unit cell, $|\mathrm{Aut}(c)|$ is the graph automorphism symmetry factor, and $\tilde{O}(c)$ is the reduced cumulant obtained by inclusion–exclusion over proper subclusters $c' \subsetneq c$.

In this framework, the ground-state energy density $e_0$ subtracts $E_{\mathrm{bulk}} = -J(2W+1)L$ along with subcluster vacuum energies, while one-particle hopping amplitudes $t_\delta = \langle \delta | H_{\mathrm{eff}} | r = 0 \rangle - E_{\mathrm{vac}} \delta_{\delta,0}$ subtract the same-cluster vacuum energy *before* subcluster inclusion–exclusion and then Fourier transform to $\omega(k) = \sum_\delta t_\delta e^{ik\delta}$ inside the isolated odd-$m$-parity, $Q = 1$ sector. In `toric_boundary.weyl`, all stars at $y \ge 1$ and all bulk plaquettes $B_p$ are conserved, causing the linked-cluster expansion to collapse to a quasi-1D problem: even with bulk $e$-creating perturbations ($\kappa_1, \kappa_2$), order $k$ requires only boundary chains of length $\le k + 1$. Coupling monomials $x^a \kappa_1^b \kappa_2^c$ are packed directly into the byte prefix of each KIR term, avoiding multivariate polynomial interpolation altogether.

### Exact $\mathbb{Q}$ vs. Multi-Prime $\mathbb{F}_p$ CRT Reconstruction

Evaluating $T(\mathbf{m})$ over millions of cluster paths with arbitrary-precision `BigRational` arithmetic is memory-bound. `weyl-num` therefore evaluates KIR term streams simultaneously over $K$ independent 63-bit prime fields $\mathbb{F}_{p_j}$ and reconstructs exact rationals via the Chinese Remainder Theorem (CRT):

| Stage | Direct $\mathbb{Q}$ Arithmetic | $\mathbb{F}_p$ + CRT Reconstruction (`weyl-num`) |
| --- | --- | --- |
| Term accumulation | Variable-size heap `BigInt`, frequent `gcd` | Fixed-width `[u64; K]` (`K >= 4`, 32 B inline) |
| Denominator handling | Dynamic per-term reduction | Static common denominator $D_k$ from $C(\mathbf{m}), \varepsilon_0^{1-k}$, LCE weights |
| Exactness guarantee | Exact by construction | A priori numerator bound $N_k$; chooses primes with $\prod p_j > 2 N_k$ |
| Complex phases ($\pm i$) | Two `BigRational` components | Separate real/imag keys in $\mathbb{F}_p$ with $i^2 = -1$; checks $\operatorname{Im} = 0$ |

::: tip Why A Priori Bounds Matter
Weyl computes $N_k$ statically *before* launching the cluster sum by bounding the sum of absolute values over all allowed paths and embeddings. Choosing enough primes to satisfy $M = \prod_{j=1}^K p_j > 2 N_k$ guarantees mathematically unique CRT recovery—never relying on heuristic "stability under one extra prime."
:::

## dlog-Padé Extrapolation & Error Lattice Tracking

Near a continuous quantum phase transition where the one-particle gap closes as $\Delta(x) \sim (x_c - x)^{z\nu}$, the logarithmic derivative has a simple pole at $x_c$ with residue $+z\nu$:

$$D(x) = \frac{d}{dx} \ln \Delta(x) = \frac{-z\nu}{x - x_c} + \text{analytic} \implies \operatorname{Res}_{x = x_c} D(x) = +z\nu.$$

`estimate (x_c, zν) from Δ by dlog-Padé in x` builds every $[L/M]$ approximant of $D(x)$ with $M \ge 1$ and $L + M \le n - 1$ exactly over $\mathbb{Q}$, as the minimal-degree rational reconstruction from the extended Euclidean algorithm. Each is reduced by $\gcd(P, Q)$ and normalized to $Q(0) = 1$ before any pole is located; candidates that fail $QD - P = O(x^{L+M+1})$ are rejected, and duplicates are counted once. An approximant with a nearly cancelling pole–zero pair at or inside the physical radius is dropped as defective. One whose nearest positive real pole has a nonpositive residue describes a divergence, not a gap closure, and is rejected rather than continued to a farther pole. The spread of the surviving family is a diagnostic of agreement among approximants, not an error bound on $x_c$.

| Approximant $[L/M]$ | Pole $x_c$ (Stage A, $\kappa=0$) | Residue $z\nu$ (Stage A) | Typical Stage B Behavior ($n = 10$, $\kappa \neq 0$) |
| --- | --- | --- | --- |
| $[0/1]$ | $1$ (exact) | $1$ (exact) | Low-order baseline; sensitive to subleading corrections |
| $[4/5]$ | $1$ (after gcd) | $1$ (after gcd) | Near-diagonal primary estimate for $(x_c, z\nu)$ |
| $[5/4]$ | $1$ (after gcd) | $1$ (after gcd) | Paired with $[4/5]$ to measure `PadeSpread` |
| $[3/6]$ | $1$ (after gcd) | $1$ (after gcd) | Dropped if a pole–zero pair nearly cancels |

### Fixed-$\kappa$ Stage B Critical Estimates (`total_order_slice`)

For multi-parameter Stage B expansions, `estimate` accepts a point clause `at J = …, κ₁ = …, κ₂ = …` that slices the total-order series table of $\Delta$ at a fixed positive integer $J$ and fixed exact rational small parameters (`weyl_series::total_order_slice`), then runs dlog-Padé in $x$ on the resulting univariate series:

```weyl
estimate (x_c, zν) from Δ at J = 1, κ₁ = 1/100, κ₂ = 1/200 by dlog-Padé in x
require uncertainty of x_c at J = 1, κ₁ = 1/100, κ₂ = 1/200 < 10⁻³
        otherwise expand to higher order
```

Results are bound under canonical point-qualified names (`x_c @ J = 1, κ₁ = 1/100, κ₂ = 1/200`, independent of assignment order; Unicode `−` is accepted for negative rationals) and surfaced in the pipeline report, CLI, and MCP JSON output under `critical_slices` (omitted when empty). At $\kappa_1 = \kappa_2 = 0$, the slice is checked to match Stage A identically. At any nonzero $\kappa$, the slice retains the total-order truncation remainder in every nonzero $\kappa$ (never collapsing to a pure `Box{x: N}`) together with a `TruncationAt` epistemic source, and the subsequent extrapolation adds `PadeSpread`. Because `PadeSpread` is diagnostic rather than a certified error bound, it does not satisfy an uncertainty gate; a higher-order fallback raises both `order` and an explicit `alt_order`. No $J \to \infty$ limit is claimed.

### Error Tags (`Trunc × EpiKind`) and `require` Checks

Every scalar and series in Weyl carries a static error grade `Err = (Trunc, EpiKind)` (`weyl-types`):

```rust
pub struct Trunc { pub vars: VarSet, pub generators: Vec<ExponentVector> } // Dickson basis of ideal I
pub struct EpiKind { pub sources: SourceSet, pub method: EpiMethod }     // e.g. PadeSpread(dlog-Pade)
pub struct Err { pub trunc: Trunc, pub epi: EpiKind }
```

Here `Trunc` stores the minimal generating antichain (Dickson basis) of the remainder monomial ideal $I$, such as `Box{x: 16}` for $O(x^{16})$ or `Total{(x, κ₁, κ₂): 11}` for total order 10. For two truncated series $a = a_0 + O(I)$ and $b = b_0 + O(J)$, addition propagates $I + J$ while multiplication applies the conservative ideal rule

$$I_{ab} = I \cdot \mathrm{SuppIdeal}(b_0) + J \cdot \mathrm{SuppIdeal}(a_0) + I J,$$

which preserves $IJ$ even when $a_0 = 0$ or $b_0 = 0$.

Meanwhile, `EpiKind` tags dlog-Padé outputs with `Epi{PadeSpread(dlog-Padé)}`. Even in Stage A, where $\Delta(x) = 2(1-x)$ yields $D(x) = -1/(1-x)$, exact $x_c = 1$, $z\nu = 1$, and zero spread across all $[L/M]$ approximants, the `Epi` tag is *never* erased—so `claim x_c = 1` fails with `E0330` unless written `claim x_c ≈ 1 within 3σ`. When an epistemic uncertainty exceeds a user's threshold, `require` triggers automated order escalation:

```weyl
define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x
require uncertainty of x_c < 10⁻³ otherwise expand to higher order
```

## Oracle Verification: Free Fermions & ED Residual Protocol

Weyl never trusts a perturbation kernel on its own. `compare` invokes independent oracles in `weyl-oracle` that compile directly from the HIR Hamiltonian without sharing pCUT's syndrome mapping:

```weyl
compare H_eff with free fermions at κ₁ = κ₂ = 0
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

In Stage A, the free-fermion oracle compares every rational coefficient of $e_0$ and $t_\delta$ through order 14 against $\omega(k) = 2\sqrt{1 + x^2 - 2x\cos k}$ with **zero tolerance**. In Stage B, the ED oracle evaluates the series along a fixed ray $(x, \kappa_1, \kappa_2) = t(\alpha, \beta_1, \beta_2)$ for $t \in [0.01, 0.15]$ in double-double precision (~106-bit significand) on a stabilizer-reduced $L = 12, W = 2$ cylinder. The [residual protocol](./exact-diagonalization) tests for decay of order $n+1$ or faster. It reports `first_bad_order` when it can isolate the discrepant order. The series retains its error grade.

When an oracle check fails (for instance, during mutation testing or if a cluster embedding is omitted), `weyl-oracle` emits structured telemetry for deterministic replay (`weylc replay`):

```json
{
  "schema": "weyl.telemetry",
  "node": "cluster.eval",
  "status": "oracle_failed",
  "ir": { "layer": "KIR", "terms_peak": 48211033, "clusters": 13 },
  "oracle": {
    "kind": "ed",
    "verdict": "fail",
    "observable": "gap",
    "residual_slope": 8.9,
    "expected_slope": 13.0,
    "precision": "double-double",
    "size_L": 16,
    "first_bad_order": 9
  },
  "hints": ["terms at order 8 involve clusters of length 9 for the first time"]
}
```


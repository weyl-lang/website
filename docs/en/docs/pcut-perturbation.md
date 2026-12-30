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
   |               ^^^^^^^^^ term `A` has coupling `J (continuous real)` without a certified integer weight
   | [T-Pcut] coupling `J (continuous real)` on `A` needs an integer weight in the chosen energy units
   = help: declare the coupling as `positive integer` (assumption A3), or use SW with numeric level spacings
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

::: warning epCUT Matrix Core vs. Surface pCUT
`effective_hamiltonian` in `weyl_series::epcut` works on a finite matrix (and serves as an independent unpruned reference flow). It is not wired to the linked-cluster pCUT front end: `given J : real number` followed by `expand … pCUT` still stops with `E0412`.
:::

### Multi-Sublattice pCUT, Tilted Fields, Operator pCUT & $D(S_3)$ Boundary Transitions

Beyond single-site transverse-field models, Weyl's pCUT pipeline covers four additional regimes:

- **Two-sublattice honeycomb pCUT (`examples/ising_honeycomb_pcut.weyl`).** With two vertices per unit cell, the Bloch matrix has a common diagonal $d(k)$ from `ω.t` and directed inter-sublattice hopping $b(k)$ from `ω.t01`, with eigenvalues $d(k) \pm |b(k)|$. At $k = 0$ and $(\pi, \pi)$, `Δ` and `Eπ` label the lower branch near small positive $J$, while `Δ.upper` and `Eπ.upper` give the upper branch. Against a data table with `kx` and `ky`, `compare ω` evaluates the lower eigenvalue at each row.
- **Tilted uniform qubit fields.** A uniform field $H_0 = -\sum (x X + z Z)$ is accepted whenever $r = \sqrt{x^2 + z^2}$ is a positive integer in the chosen units; Weyl rotates $V$ into the field's eigenbasis and runs pCUT with level spacing $2r$.
- **Operator pCUT.** An explicit `pCUT of` also works on independent fermion occupation projectors, boson numbers, or spin ladders in $H_0$ after checking that the combined spectrum has no missing levels (for instance, `3 c†_2 c_2` has spacing 3, while `c†_1 c_1 + 3 c†_2 c_2` skips level 2). The operator solver accepts polynomial perturbations produced by an earlier SW expansion through total degree 8 (requiring numeric transfers and an unrestricted expansion).
- **$D(S_3)$ boundary transitions (`examples/ds3_z3_boundary_pcut.weyl`, `examples/ds3_boundary_pcut.weyl`, `examples/ds3_rough_boundary_pcut.weyl`).** Built with `doubleCylinder`, `boundaryFields`, and `boundaryDensity`, the $\mathbb{Z}_3$, $\mathbb{Z}_2$, and trivial subgroups yield $q = 2, 3, 6$ boundary transitions with exact rational density, hopping, and gap tables through pure orders 10, 10, 8 and total order 6 in $(x, \kappa)$ at $J = 2, 3$. For $q = 3$, $e_0$ begins $-1 - x/3 - x^2/9$, $\Delta$ begins $1 - 2x/3 - x^2/3$, and the $x\kappa^2$ gap coefficient shifts from $1/36$ ($J = 2$) to $1/81$ ($J = 3$). Periodic Potts ED checks pure densities and gaps (including pinned defects), while raw $\mathbb{C}[S_3]$ edge ED checks both momenta on $L = 2, 3$ through order 6 on the same cylinder.

## Schrieffer–Wolff Expansion: Finite Clusters, Lattices & Symbolic $H_0$

When the low-energy sector is separated by several incommensurate scales (a Hubbard $U$, a Hund coupling $J$, a crystal field), or when the unperturbed spectrum is non-equidistant, the effective Hamiltonian inside a sector of $H_0$ is obtained by a Schrieffer–Wolff transformation $H_{\text{eff}} = e^{S} H e^{-S}$ with $[H_{\text{eff}}, H_0] = 0$. In Weyl it is a single `expand` statement:

```weyl
model  Hubbard dimer: superexchange by a Schrieffer-Wolff expansion

units  U = 1
given  Λ : open chain of 2 sites
given  c↑, c↓ : fermion on vertices(Λ)
given  U : energy
given  t : small parameter
given  𝒢 : symmetry generated by P, S
       with P : (c↑_i, c↓_i) ↦ (c↑_{3−i}, c↓_{3−i}),
            S : (c↑_i, c↓_i) ↦ (c↓_i, − c↑_i)
given  𝒮 : spin rotations of (c↑, c↓)

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_i (c↑†_i c↑_{i+1} + c↑†_{i+1} c↑_i + c↓†_i c↓_{i+1} + c↓†_{i+1} c↓_i)
define H  ≔ H₀ + V

claim  H : Hermitian
claim  H : invariant under 𝒢
claim  H : invariant under 𝒮
claim  [c↑†_i c↑_i c↓†_i c↓_i, c↑†_i c↑_i] = 0

expand H_eff ≔ SW of H around H₀ to O(t⁵)

compare H_eff with exact spectrum
```

Rule `T-SW` verifies that $H$ and $H_0$ share a supported geometry (a finite chain, ring, or finite/periodic square, triangular, or honeycomb lattice/cylinder with bond sums `Σ_⟨i,j⟩`, up to 64 fermion and 64 boson modes), that $H$ and $H_0$ are Hermitian and of even fermion parity, and that $H_0$ has either numeric coefficients after `units` or commuting components with supported symbolic energy-transfer factorizations. An unrecognized geometry, unsupported symbolic scale reduction, or invalid sector projection is rejected with `E0412`; a non-Hermitian perturbation fails with `E0301`.

On a finite cluster, a sum `Σ_i` ranges over sites $1..N$ when its domain is the binder itself or a site set such as `sites(Λ)`, or over explicit sites (`1..3`, `1..=3`, `2`, `{1, 3}`). Any other domain stops the expansion with an error. `weyl-series::sw` works on normal-ordered polynomials over $\mathbb{Q}(i)$ (covering fermions, Majorana modes, bosons, spins, and qubits in any mixture, even when $H_0$ is not diagonal in the occupation basis, as in `examples/heisenberg_dimer_sw.weyl`). Perturbations are decomposed by $\mathrm{ad}_{H_0}$ using its minimal polynomial on the operator Krylov space, expanding jointly in several small parameters through at most order 200.

```bash
$ weylc run examples/hubbard_dimer_sw.weyl
model: Hubbard dimer: superexchange by a Schrieffer-Wolff expansion
sir: 0 term template(s), 3 derive node(s)
cluster [H_eff]: 4 fermion mode(s), 0 boson mode(s), 0 spin(s), perturbation in (t)
H_eff = H₀ + … through total order 4:
  t · [−c↑†_1 c↑_2 − c↑†_1 c↓†_1 c↑_1 c↓_2 + …]
  t² · [−2 c↑†_1 c↓†_1 c↑_1 c↓_1 − 2 c↑†_1 c↓†_1 c↑_2 c↓_2 + 2 c↑†_1 c↓†_2 c↑_1 c↓_2 − …]
  t⁴ · [8 c↑†_1 c↓†_1 c↑_1 c↓_1 + 8 c↑†_1 c↓†_1 c↑_2 c↓_2 − 8 c↑†_1 c↓†_2 c↑_1 c↓_2 + …]
  reduced by 𝒢 (order 8), 7 invariant operators:
  expanded on orbit representatives of 𝒢 (largest operator stored: 8 terms)
    O1 = c↑†_1 c↑_2 + c↓†_1 c↓_2 + c↑†_2 c↑_1 + c↓†_2 c↓_1
    …
    O7 = c↑†_1 c↓†_2 c↓_1 c↑_2 + c↓†_1 c↑†_2 c↑_1 c↓_2
  on P₀ (9 states = 2·0 ⊕ 2·½ ⊕ 1 under 𝒮) the symmetry allows 7 independent couplings; H_eff uses 3
  t · [−O1 − O2 − 2 O3]
  t² · [−2 O4 − 2 O5 + 2 O6 − 2 O7]
  t⁴ · [8 O4 + 8 O5 − 8 O6 + 8 O7]
SW checks cover modular trace identities and splitting moments on the sampled parameter rays and H₀ manifolds.
verdict [oracle.sw_spectrum]: Pass
error budget of H_eff:
  truncation O(t^5) (form of the remainder only)
  no bound on the total
```

(Long operator brackets are abbreviated here with `…`; pass `--hide-effective` or `--hide-observables` to shorten the text report.) On the half-filled Néel configuration the second-order coefficient gives superexchange $J = 4t^2/U$, and fourth order reproduces $-4t^2/U + 16t^4/U^3$ for the exact singlet energy.

`compare H_eff with exact spectrum` runs `oracle.sw_spectrum`, which shares no code with the expansion: it rebuilds $H$ and $H_{\text{eff}}$ on Fock space with its own Jordan–Wigner signs and checks modulo several 63-bit primes that each order commutes with $H_0$ and matches modular trace identities $\operatorname{Tr} g (\vec S^2)^m H^k$ and manifold splitting moments across sampled rays and $H_0$ manifolds. Beyond the 20-mode dense reference (or whenever bosons are present), the oracle checks $H_0$ manifold by manifold alongside a connected-chain footprint check.

### Lattice SW & Spin-Exchange / Weight Readout

On a translation-invariant lattice (periodic chains and square, triangular, or honeycomb lattices), SW runs over linked clusters and returns the effective Hamiltonian per unit cell—for example, half-filled Hubbard superexchange and four-spin ring exchange through $t^4/U^3$ (`examples/hubbard_square_sw.weyl`, `examples/hubbard_triangular_sw.weyl`), or the alternating Heisenberg chain vacuum energy and triplet dispersion (`examples/heisenberg_alternating_sw.weyl`).

- **Lattice verification.** Lattice SW runs both a derivation self-check (`series.self_check`) on connected supports and subcluster subtraction and an independent finite-patch lattice assembly check in `oracle.sw_spectrum` inside `weyl-oracle` (returning `Unsupported` rather than a synthetic pass on unsupported shapes). Checked orders and truncations are recorded in `sectors.coefficient_coverage`.
- **Spin projection & observables.** `spin_exchange`, `spin_chirality`, and `ring_exchange` (4- and 6-site) project $H_{\text{eff}}$ onto the one-fermion-per-site subspace and verify exact commutation with total $S^x$ and $S^y$. `I(k) ≔ one-particle weight of M in H_eff` (and cross weight `… of M with N in H_eff`) transforms observables into the SW frame; complex hopping amplitudes and weights expose their imaginary parts via `ω.t[δ].im` and `I.w[Δ].im`.

### Symbolic $H_0$ Denominators & Low-Energy $\mathrm{SU}(2)$ Spin Manifolds

For finite fermion clusters with commuting $H_0$ components and rational spectra, SW keeps symbolic parameters such as $U$ and Hund $J$ exact in energy denominators. Selecting a fixed-charge ground manifold with `spin_manifold(H_eff, N, param, val, …)` uses the rational reference point to pick the ground eigenspace while retaining exact rational-function dependence on the parameters (`examples/spin_symbolic_sw.weyl`, `examples/spin_manifold_sw.weyl`, `examples/spin_orbital_manifold.weyl`, `examples/kanamori_symbolic_sw.weyl`):

```weyl
define M  ≔ spin_manifold(H_eff, 2, U, 3)
define J2 ≔ spin_dot(M, 1, 2)
define T4 ≔ spin_moment(M, 2, 4)
claim  J2 = 4/U
claim  T4 = J2²
```

| Operation | Result |
| --- | --- |
| `spin_dimension(M)` | Number of low-energy states |
| `spin_invariant_dimension(M)` | Dimension of the $\mathrm{SU}(2)$ commutant (independent invariant operators) |
| `spin_multiplicity(M, j)` | Number of copies of spin $j/2$ |
| `spin_entry(M, j, a, b, …)`, `spin_entry_im(M, j, a, b, …)` | Real/imaginary matrix element $(a, b)$ in the spin $j/2$ block (zero-based) |
| `spin_dot(M, k, …)` | Coefficient of $(\mathbf{S}_1 \cdot \mathbf{S}_2)^k$ when the manifold is a product of two fixed spins |
| `spin_moment(M, p, …)` | Coefficient of $\operatorname{Tr}(M^p)$ including magnetic degeneracies ($0 \le p \le 32$) |

Every order is reconstructed on all ladder vectors in Fock space (checking $H^\dagger G = G H$ in the orthogonal highest-weight metric $G$ and failing on any leakage into the orthogonal complement), and the formal validity domain (positive gaps and nonzero SW denominators) is emitted in `pipeline.spin_manifolds` and `pipeline.symbolic_observables`.

### Spin-1 Dimer Exchange & Multi-Orbital Tensor Readout

With two orbital doublets rotated together via `given 𝒮 : spin rotations of (a↑, a↓, b↑, b↓)` (`examples/kanamori_dimer_sw.weyl`), Weyl verifies that the nine product-triplet states exhaust the $N = 4$ ground space of $H_0$, checks for subspace leakage, and extracts the spin-1 bilinear–biquadratic Hamiltonian $C + J(\mathbf{S}_1 \cdot \mathbf{S}_2) + B(\mathbf{S}_1 \cdot \mathbf{S}_2)^2$ through `triplet_constant`, `triplet_bilinear`, and `triplet_biquadratic` (e.g. `triplet_biquadratic(H_eff, 2, 2)` yields $-64/375$ for $t_a^2 t_b^2$).

For general multi-orbital spin–orbital models (even when spin–orbit coupling breaks $\mathrm{SU}(2)$), `spin_orbital(H_eff, site, orbital, spin, …, n)` reads arbitrary local tensor coefficients in the basis fixed by the spin-rotation declaration (using labels `0..3` for $I, X, Y, Z$ on two orbitals and generalized Gell-Mann labels for $d$ orbitals).

### Derivation Chains, `inverse_fourier` & Combined Series

Expansions compose across methods, frames, and scales:

- **Chained operators (`examples/chained_operator.weyl`).** Feed an SW operator into operator pCUT, transform via `fourier of Second`, or return to real space with `inverse_fourier of Band` before a further expansion; `starting at order N` starts an expansion from a specified order. Only SW supplies a generator for `dress`.
- **Combined series (`examples/combined_series.weyl`).** Real single-variable series sharing physical dimensions and parameter settings combine arithmetically (e.g. `define Mean ≔ (A + B) / 2`), keeping their common known orders and wiring both expansions as upstream prerequisites.
- **Multiscale SW (`examples/multiscale_sw.weyl`).** A second SW expansion can use the first effective Hamiltonian as its reference $H_0$ (with symbolic denominators like $t^2$), dressing observables into the same frame and retaining the first step's truncation in its error budget.

## Experimental Data Comparison, Inference & $\mathrm{La}_2\mathrm{CuO}_4$ Spin-Wave Closure

Predictions from pCUT or SW can be fitted and tested directly against experimental datasets with unit conversions (`units U = 1 eV`, `units h = meV = 1`; supported units `eV`, `meV`, `μeV`, angles in `deg`, reciprocal lattice units `rlu`), optional row correlation matrices, and shared parameter uncertainties:

```weyl
units  U = 1 eV
expand H_eff ≔ SW of H around H₀ to O(t⁵)
expand H_nn  ≔ SW of H around H₀ to O(t³)
define ω    ≔ spin_wave_dispersion(H_eff, 118/100)
define ω_nn ≔ spin_wave_dispersion(H_nn, 118/100)

given LCO_K10 : data from "la2cuo4_spin_wave_10k.dat" with columns kx in rlu, ky in rlu, E ± sigma in meV
estimate (t, U) from ω with E of LCO_K10 by least squares
compare ω against ω_nn with E of LCO_K10 at U = 22/10
compare ω with E of LCO_K10 at t = 3/10, U = 22/10 within 2σ
```

- **$\mathrm{La}_2\mathrm{CuO}_4$ benchmark (`examples/la2cuo4_spin_wave.weyl`).** Fourth-order square Hubbard exchange combined with linear spin-wave theory (`spin_wave_dispersion`) yields $(t, U) = (0.306, 2.294)\,\mathrm{eV}$ at $10\,\mathrm{K}$ and $(0.334, 2.984)\,\mathrm{eV}$ at $295\,\mathrm{K}$ (vs. Coldea et al. (2001): $(0.30, 2.2)$ and $(0.33, 2.9)\,\mathrm{eV}$). At fixed $U = 2.2\,\mathrm{eV}$, the $10\,\mathrm{K}$ scans favor fourth order over nearest-neighbor exchange by $\Delta\mathrm{AIC} = 31.84$ ($12.44$ with theory diagnostics).
- **Least-squares options & multi-model comparison.** `estimate` supports up to five parameters, an optional `plus offset`, external generalized least squares via `by least squares backend python_gls seed S samples M`, and error propagation into downstream `compare … using J estimated with E of K` (carrying parameter covariances). `compare` accepts multiple `against` rivals for AIC model comparison with and without theory diagnostics.
- **Omitted interactions & diagnosis.** Declaring `given J_perp : omitted interaction "interchain coupling" at scale 1/5 on H_eff` (or `model assumption`) propagates the omission through the error lattice into `suspected_assumptions` whenever experimental data exclude a prediction, prioritizing which neglected physical effect could account for the discrepancy.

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


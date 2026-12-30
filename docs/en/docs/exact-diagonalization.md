---
title: Double-Double Lanczos ED & Residual Protocol
description: How weyl-oracle builds independent stabilizer reductions, matrix-free sector MatVec kernels, 106-bit double-double Lanczos iteration, Ritz residual bounds, and ray-sweep log-log slope checks.
group: Symbolic & Numerical Algorithms
subgroup: Numerical Algorithms
order: 18
---

In Weyl's verification architecture, Exact Diagonalization (ED) is not an informal sanity check—it is an **independent numerical oracle** completely decoupled from the symbolic derivation under test. For Pauli models (`oracle.ed`), `weyl-oracle` builds its matrix-free `MatVec` operator directly from the HIR microscopic Hamiltonian and performs stabilizer reduction independently, never reusing the pCUT pipeline's syndrome map or effective Ising mapping. For quantum-double boundary cylinders (`oracle.double`), it consumes shared `sir.cylinder` and finite-ring submissions without sharing `weyl-series` or `weyl-topo` derivation code. Even a systematic bug in the symbolic front-end or pCUT transformation cannot hide from the oracle.

::: warning What the ED oracle shows
The ED oracle returns only `Pass`, `Fail(OracleDiag)` or `Inconclusive`. It produces no tagged value and does not change the error tag of the result it checks. Passing shows numerical agreement at size $L$, not a proof of the symbolic derivation. ED is used only to decide `compare` assertions and to locate `first_bad_order`.
:::

## Independent Stabilizer Reduction & Symmetry Sectors

On a rough–smooth cylinder of circumference $L$ and height $W$, the microscopic qubit count is:

$$N = (2W + 2)L$$

At $W = 2, L = 6$ ($N = 36$), a single real `f64` state vector already consumes $2^{36} \times 8\text{ B} = 512\text{ GiB}$; at $L = 12, W = 2$ ($N = 72$), unreduced enumeration is physically impossible. Accordingly, `weyl-oracle` restricts unreduced full-space cross-checks to small cylinders ($W = 2, L \le 4$) and applies a self-contained three-stage Clifford/stabilizer reduction for larger geometries.

First, working directly from the raw HIR microscopic Hamiltonian, the oracle identifies all conserved star and bulk plaquette operators commuting with every perturbation term (for instance, $48$ deep stars and bulk $B_p$ at $L = 12, W = 2$). Using symplectic Gaussian elimination, it independently constructs a Clifford frame that eliminates these integrals of motion and leaves $n_{\text{eff}} \ll N$ effective qubits; off-diagonal star operators are never handled by naive bit-filtering in the raw computational basis. Next, in the reduced Hamiltonian `Reduced`, every $\tilde{Z}^w$ word commuting with all $\tilde{X}$-type bit-flip terms—such as the top Wilson loop $W_e^{\text{top}}$, parity, or $U(1)$ charge—defines a linear constraint over $\mathbb{F}_2^{n_{\text{eff}}}$, so `weyl-oracle` computes the row-reduced nullspace of the flip-mask matrix over $\mathbb{F}_2$ and splits the basis into affine subspaces indexed compactly by their `free` bits. Finally, because single-cell translation $T$ acts as a permutation $\pi$ of the sector's basis states, block-diagonalizing into momentum eigenstates $k \in \{0, \pi\}$ (and point-group parity sectors when present) cuts the active dimension by another factor of nearly $L$.

```rust
// crates/weyl-oracle/src/ed.rs — Symmetry sector
pub struct Sector {
    pub nf: usize,                    // Number of free bits; sector dim = 2^nf
    symmetries: Vec<u64>,             // F2 nullspace basis (each with a private pivot bit)
    free: Vec<u32>,                   // Bit positions of free bits in n_eff
    pivots: Vec<(u32, u64, bool)>,    // (pivot_bit, compact_mask, eigenvalue == -1)
    pub symmetry_values: Vec<i8>,     // Eigenvalues (±1) on the unperturbed reference state
}

// crates/weyl-oracle/src/protocol.rs
pub struct SectorReport {
    pub reference: Reference,               // Vacuum or Particle { template }
    pub momentum: Momentum,                 // k = 0 or k = π
    pub symmetry_values: Vec<i8>,
    pub dimension: usize,                   // Dimension of the momentum block
    pub loops: Vec<(String, Option<i8>)>,   // Named Wilson loops (e.g. W_e^top)
}
```

## Matrix-Free `MatVec` & Cross-Sector Observables

Inside each momentum block, `BlockHamiltonian<R>` never materializes a sparse matrix. Instead, it evaluates $w = H v$ on bit-packed Fock/spin states: diagonal $\tilde{Z}$ words accumulate real energies per basis state, while off-diagonal $\tilde{X}$ words jump directly to `ket ^ flip_mask`, applying the sign parity and orbit normalization factor on the fly.

To uphold Weyl's **cross-thread determinism invariant**, all parallel reductions and inner products partition vectors into fixed chunks of `CHUNK = 1 << 14` (16,384 elements) and reduce partial sums in strict chunk-index order. Whether run on 1 thread or 64 threads, floating-point summation trees are identical and outputs match bit for bit.

On the rough–smooth cylinder, ground-state energy density and single-particle dispersion are strictly defined **across Wilson-loop sectors**:

$$e_0(L) = \frac{E_{\text{vac}}(L) - E_{\text{bulk}}(L)}{L}$$

$$\omega_L(k) = E_{\min}\!\left(k,\, W_e^{\text{top}} = -1\right) - E_{\min}\!\left(0,\, W_e^{\text{top}} = +1\right)$$

The lowest state in the odd sector ($W_e^{\text{top}} = -1$) must lie on an isolated single-particle branch; when approaching a multi-particle continuum, the lowest eigenvalue cannot blindly be identified with that branch. Substituting an intra-sector excitation gap for $\omega_L(k)$ is forbidden, and every oracle report preserves both endpoint sectors and eigenstate labels.

## Double-Double Arithmetic & Lanczos Tridiagonalization

For high-order perturbative series ($n = 10\text{–}14$) evaluated at $t \in [0.01, 0.15]$, the true residual scales as $t^{13} \sim 10^{-26}$—ten orders of magnitude below IEEE 754 `f64` machine epsilon ($\epsilon_{\text{f64}} \approx 2.22 \times 10^{-16}$). Subtracting energies and series in `f64` destroys all significant digits by $n \ge 6$.

`weyl-oracle` therefore parameterizes the entire solver over a `Real` trait supporting both `f64` (for low-order probes) and `Dd` (double-double, an unevaluated pair `(hi, lo): (f64, f64)` giving ~106 bits of significand, $\epsilon_{\text{dd}} \approx 4.93 \times 10^{-32}$). **`Precision::DoubleDouble` is applied uniformly** across `MatVec`, Lanczos recurrence, reorthogonalization, inner products, tridiagonal Ritz solves (Jacobi diagonalization), and cross-sector energy subtraction.

### Two-Pass Full Reorthogonalization & Ghost Elimination

Standard three-term Lanczos loses orthogonality rapidly in finite precision, spawning spurious duplicate Ritz values ("ghost eigenvalues"). `weyl-oracle` seeds the Krylov subspace with the unperturbed eigenstate $v_1$ (the exact stabilizer state of $H_0$ in that sector)—so each step captures roughly one order of perturbation theory and a few dozen iterations hit the roundoff floor—and applies **two-pass classical Gram–Schmidt (CGS2) full reorthogonalization** at every step, reprojecting onto the momentum sector every `reproject_every` steps:

```rust
// crates/weyl-oracle/src/ed.rs — Lanczos loop with two-pass full reorthogonalization
pub struct LanczosOpts {
    pub max_iterations: usize,  // Default: 200
    pub max_vectors: usize,     // Memory-bounded Krylov basis cap
    pub reproject_every: usize, // Default: reproject momentum every 4 steps
}

// At step m: w = H * v_m, alpha_m = <w, v_m>
for _ in 0..2 {
    for b in &basis {
        let c = dot(&w, b);          // Fixed-CHUNK deterministic inner product
        axpy_sub(&mut w, c, b);      // w <- w - c * b
    }
}
```

### Rigorous Ritz Residual Bounds

Let $(\theta_1, y_1)$ be the lowest Ritz pair of the $m \times m$ real symmetric tridiagonal matrix $T_m$, with Ritz vector $u_1 = V_m y_1$. From the Lanczos identity $H V_m = V_m T_m + \beta_m v_{m+1} e_m^\top$, the residual norm is computed without an extra `MatVec`:

$$\rho_m = \| H u_1 - \theta_1 u_1 \|_2 = \beta_m \, |y_{1,m}|$$

With spectral gap $g_m = \theta_2 - \theta_1$ and spectral spread $S_m = \max_j |\theta_j|$, combining the standard Krylov bound with the quadratic Temple/Davis–Kahan bound yields the rigorous eigenvalue error estimate:

$$\delta E_m = \max\!\left(64 \, \epsilon_R \, S_m,\; \begin{cases} \min\!\left(\rho_m,\; \dfrac{\rho_m^2}{g_m}\right) & \text{if } g_m > \rho_m \\ \rho_m & \text{otherwise} \end{cases}\right)$$

Convergence triggers when the bound drops to the roundoff floor $64 \epsilon_R S_m$ or $\beta_m \le 64 \epsilon_R S_m$. Crucially, Weyl **never hardcodes** an assumed $10^{-30}$ accuracy or $4\times$ cost for double-double; actual `error`, `residual`, `gap`, and iteration counts are measured per solve and emitted in `Eigenvalue<R>` and telemetry.

| Precision Mode | Significand | Machine Epsilon $\epsilon_R$ | Reliable Verification Orders ($t \sim 0.05$) | Memory per Vector |
| --- | --- | --- | --- | --- |
| `Precision::F64` | 53 bits | $2.22 \times 10^{-16}$ | $n \le 6$ (fast low-order probes) | $8 \times \dim$ B |
| `Precision::DoubleDouble` | ~106 bits | $4.93 \times 10^{-32}$ | $n \le 16$ (high-order residual slopes) | $16 \times \dim$ B |

### Finite-Size Scaling & Memory Budget

On a rough–smooth cylinder ($W=2$), independent stabilizer reduction combined with $\tilde{Z}$ symmetry sectors and momentum blocking brings an exponentially intractable Hilbert space within single-node RAM (assuming $m = 40$ reorthogonalized Lanczos basis vectors):

| Cylinder $(L, W)$ | Raw Qubits $N$ | Raw Vector (`f64`) | Effective Qubits $n_{\text{eff}}$ | Momentum Block $\dim$ | 40-Step Lanczos Basis (`Dd`) |
| --- | --- | --- | --- | --- | --- |
| $(4, 2)$ | 24 | 128 MiB | 8 | $\sim 12$ | $< 8\text{ KiB}$ |
| $(6, 2)$ | 36 | 512 GiB | 12 | $\sim 36$ | $< 32\text{ KiB}$ |
| $(8, 2)$ | 48 | 2 PiB | 16 | $\sim 260$ | $\sim 166\text{ KiB}$ |
| $(12, 2)$ | 72 | $3.7 \times 10^{10}$ TiB | 24 | $\sim 3.5 \times 10^5$ | $\sim 224\text{ MiB}$ |
| $(16, 2)$ | 96 | infeasible | 32 | $\sim 6.7 \times 10^7$ | $\sim 43\text{ GiB}$ |

For example, with unit horizontal span and $n=12$, a ring of length $12$ admits winding contributions within the orders under test. Increasing the circumference to $16$ puts the first unchecked order $13$ below the wrap order.

## Ray Sweep & Log-Log Residual Slope Protocol

To validate a Stage B multivariate series $S_n(x, \kappa_1, \kappa_2)$ truncated at total degree $n$, sweeping $x$ at fixed nonzero $\kappa$ cannot test the total-degree truncation. `weyl-oracle` instead sweeps fixed rays through the origin:

$$(x, \kappa_1, \kappa_2) = t \cdot (\alpha, \beta_1, \beta_2), \qquad t \in [0.01, 0.15]$$

using seven default ascending samples $t \in \{ \tfrac{1}{100}, \tfrac{1}{64}, \tfrac{1}{40}, \tfrac{1}{25}, \tfrac{1}{16}, \tfrac{1}{10}, \tfrac{3}{20} \}$. If all terms through degree $n$ are exact, the residual vanishes asymptotically as:

$$R(t) = \left| O_{\text{ED}}(L; t) - S_n(t) \right| = C_r \, t^r + \mathcal{O}(t^{r+1}), \qquad \frac{\mathrm{d}\ln R(t)}{\mathrm{d}\ln t} \xrightarrow{t \to 0^+} r$$

where $r > n$ is the first omitted order that does not vanish along the ray. The protocol uses $p=n+1$ as the target slope. A vanishing coefficient at order $p$ can make $r$ larger.

The protocol applies these gates in order before issuing a verdict.

1. **Wrap order.** Linked clusters that wrap the ring enter at the wrap order $\lceil L / s_{\max} \rceil$, where $s_{\max}$ is the widest horizontal span of a $V$ template plus that of an $H_0$ template (at least $1$). If $p$ reaches or exceeds this order, the verdict is `Inconclusive`. Increase $L$ to separate the two orders.
2. **Signal-to-noise.** Only samples with $|R(t)| > 10\,\delta O_{\text{num}}(t)$ are used, and at least three are required.
3. **Slope windows.** The three smallest usable samples must have signed residuals of one sign and adjacent log–log slopes differing by at most $0.5$. If those three smallest usable samples show a stable power below the expected order $p$, a fit over a wider window cannot override that discrepancy. Otherwise, the longest same-sign prefix with fitted slope within $0.3$ of $p$ passes, and a stable three-point slope above $p$ also passes.
4. **Competing orders.** If the three-point slope is below $p$ or the first four residuals change sign, the oracle can use four points with $t_{i+2} \ge 1.5 t_i$ for $i=0,1$. Each adjacent pair gives a linear extrapolation of the signed residual divided by $t^p$ to zero. The oracle recognizes cancellation between consecutive orders only if all three intercepts are finite, their range is at most 30% of their positive largest absolute value, and the smallest pair no longer shows the low order; if the smallest pair still conflicts with the extrapolation, the verdict is `Inconclusive` and smaller parameter values are needed.
5. **Failure.** If neither check passes, a stable same-sign three-point slope at or below $p-0.5$ gives `Fail`. The oracle reports `first_bad_order` only for slopes within $0.3$ of an integer from $0$ through $n$. Other unresolved cases give `Inconclusive`.

`t_values` must be positive and strictly increasing, or the claim is `Inconclusive`. The ray direction is matched to the series by variable name, and a missing, duplicate or extra variable is rejected. The stabilizer reduction is built at a generic point of the ray where every term that is active at any sampled $t$ is nonzero, so a term that happens to vanish at $t = 1$ is never dropped from the reduced Hamiltonian. On `Fail`, the diagnostic carries a `ray_residual` counterexample: fit window, fitted and expected slope, and the worst sample point (see [LLM Pass](./llm-pass)).

```rust
// crates/weyl-oracle/src/protocol.rs — Structured ray-sweep verification record
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RayOutcome {
    pub observable: String,
    pub ray: Vec<String>,               // Rational ray direction (α, β₁, β₂)
    pub known_order: u32,               // Highest total degree n of the series
    pub expected_slope: f64,
    pub fitted_slope: Option<f64>,      // Log-log regression slope over valid window
    pub window: Option<(f64, f64)>,     // Active [t_min, t_max] regression window
    pub residuals: Vec<(f64, f64, f64)>,// Per-point (t, exact - series, num_err)
    pub status: RayStatus,
    pub first_bad_order: Option<u32>,   // Set only when cleanly discriminable
    pub note: String,
}
```

::: tip Zero-Tolerance Free-Fermion Oracle for Stage A
For Stage A non-interacting boundary models (exact free-fermion mapping), `weyl-oracle` provides a closed-form analytic oracle:
$$\omega(k) = 2\sqrt{1 + x^2 - 2x\cos k}, \qquad e_0 = -\frac{1}{2\pi}\int_0^{2\pi} \sqrt{1 + x^2 - 2x\cos k}\,\mathrm{d}k$$
It compares every hopping amplitude $t_\delta$ and $e_0$ term-by-term over $\mathbb{Q}$ with zero tolerance across all 14 orders, eliminating any need for small-$L$ ED slope fitting on Stage A.
:::

## Invoking ED Checks in `.weyl` and `weylc`

In `examples/toric_boundary.weyl`, the ED comparison requests total order 10 on a cylinder of circumference 12. The target slope is 11.

```weyl
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

Run the example with `--json` to inspect the pipeline verdicts and diagnostics.

```bash
weylc run examples/toric_boundary.weyl --json
```

### External ED Cross-Check (`weylc export-ed` & QuSpin `user_basis`)

To cross-check a reduced cylinder model or a finite Schrieffer–Wolff cluster with an independent external solver, `weylc export-ed` writes a self-contained `ed_model.json` payload alongside standalone Python runners.

- **Stabilizer-reduced cylinders.** `weylc export-ed` emits `ed_model.json` (`weyl.ed-model`, retaining the translation map, momentum sectors, named Wilson loops, and reference state), `solve_ed.py` (NumPy/SciPy), and `solve_ed_quspin.py` (QuSpin `user_basis`). `solve_ed_quspin.py` verifies the translation action, stabilizer eigenvalues, and any $X$-type stabilizers left unreduced by surviving $Z$ terms, diagonalizes every sector and momentum block, and emits `weyl.ed-energies` with certified a posteriori error bounds and reference-state overlaps. `weyl-oracle::check_ed_external` validates the returned document before running the same log–log residual slope protocol.
- **Schrieffer–Wolff clusters.** For SW models, `weylc export-ed` writes `ed_model.json` and `solve_ed_quspin.py` and accepts `--expansion NAME`, `--cluster INDEX` (zero-based linked-cluster representative on periodic lattices, defaulting to the largest), `--particles N` (fixed conserved fermion number), `--boson-cutoff N` (maximum occupation per boson mode; comparisons stay inconclusive until the cutoff error is bounded), `--levels N` (number of lowest levels to compare, default 1), and `--quspin` (which runs QuSpin along seven points of the ray ending at `--at` and writes `energies.json`, exiting 0 for agreement, 1 for discrepancy/error, and 2 for inconclusive).

```bash
weylc export-ed examples/hubbard_dimer_sw.weyl --particles 2 --at t=1/10 --out ed --quspin
```

Because external eigenvalues are trusted inputs rather than proved theorems, this path is an independent cross-check, not a certificate.

---
title: Exact Free Fermions & Integrable Checks
description: Derive the Jordan–Wigner transformation, Majorana representations, BdG diagonalization, and Yang–Baxter / Bethe ansatz checks, and use exact integrable solutions as zero-epistemic-error analytical oracles for pCUT and ED.
group: Mathematical Physics
subgroup: Integrable Models
order: 12
---

In perturbative many-body physics, numerical exact diagonalization (ED) is inevitably limited by finite-size wrap-around effects and floating-point precision. Exact integrable models—especially free-fermion chains solvable via Jordan–Wigner and Bogoliubov–de Gennes (BdG) transformations—provide **zero-epistemic-error analytical oracles**. In Weyl, locking the symbolic algebraic kernel against an exact free-fermion oracle (Stage A of `examples/toric_boundary.weyl`) before turning on non-integrable bulk couplings (Stage B) guarantees zero false positives across all perturbation orders.

## Jordan–Wigner Transformation, Parity, and Boundary Conditions

Consider the 1D transverse-field Ising model (TFIM) with coupling $\lambda$ (which coincides with the $\kappa_1 = \kappa_2 = 0$ boundary Hamiltonian $H_\partial$ of the $\mathbb{Z}_2$ toric code upon identifying $\tau^x_{i+1/2} = P_i$, $\tau^z_{i-1/2}\tau^z_{i+1/2} = \sigma^x_{d_i}$, and $\lambda = x$):

$$H_{\mathrm{TFIM}} = -\sum_{j=1}^L \tau^x_j - \lambda \sum_{j=1}^L \tau^z_j \tau^z_{j+1}.$$

The **Jordan–Wigner (JW) transformation** maps spin-1/2 operators to spinless canonical fermions $\{c_i, c_j^\dagger\} = \delta_{ij}$, $\{c_i, c_j\} = 0$ by attaching a non-local string operator:

$$\tau^x_j = 1 - 2 c_j^\dagger c_j, \qquad \tau^z_j = -\left(\prod_{l=1}^{j-1} (1 - 2 c_l^\dagger c_l)\right)\left(c_j + c_j^\dagger\right).$$

For interior bonds ($1 \le j < L$), the JW strings cancel cleanly: $\tau^z_j \tau^z_{j+1} = (c_j^\dagger - c_j)(c_{j+1}^\dagger + c_{j+1})$. On a periodic chain ($\tau^z_{L+1} = \tau^z_1$), however, the closing bond retains the global **fermion parity operator** $P_F = \prod_{j=1}^L (1 - 2 c_j^\dagger c_j) = (-1)^{N_F}$:

$$\tau^z_L \tau^z_1 = -P_F (c_L^\dagger - c_L)(c_1^\dagger + c_1).$$

Because $[H_{\mathrm{TFIM}}, P_F] = 0$, the Hilbert space splits into two decoupled boundary-condition sectors:

| Parity Sector | Fermion Parity $P_F$ | Fermion Boundary Condition | Allowed Momenta $k$ | Toric-Code Cylinder Sector |
| :--- | :---: | :--- | :--- | :--- |
| **Neveu–Schwarz (NS)** | $+1$ (even $N_F$) | Antiperiodic ($c_{L+1} = -c_1$) | $k = \pm\frac{\pi}{L}, \pm\frac{3\pi}{L}, \dots, \pm\frac{(L-1)\pi}{L}$ | Vacuum ($W_e^{\text{top}} = +1$) |
| **Ramond (R)** | $-1$ (odd $N_F$) | Periodic ($c_{L+1} = +c_1$) | $k = 0, \pm\frac{2\pi}{L}, \dots, \pi$ | One-particle ($W_e^{\text{top}} = -1$) |

::: tip Exact Correspondence with Cylinder Wilson Loops
On the rough–smooth toric-code cylinder, $P_F = \prod_i P_i = W_e^{\text{bot}} = W_e^{\text{top}}$ in the $B_p = +1$ bulk sector. Thus the NS/R fermion boundary split is algebraically identical to the $W_e^{\text{top}} = \pm 1$ Wilson-loop sector split enforced by `weyl-oracle` in ED!
:::

## Majorana Fermions and Kitaev Models

Splitting each complex fermion into two Hermitian **Majorana operators** $\gamma_{2j-1} = c_j + c_j^\dagger$ and $\gamma_{2j} = -i(c_j - c_j^\dagger)$ yields the Clifford algebra $\{\gamma_a, \gamma_b\} = 2\delta_{ab}$, $\gamma_a^\dagger = \gamma_a$, $\gamma_a^2 = \mathbb{1}$.

In this representation, the 1D TFIM / $p$-wave superconductor becomes the **Kitaev chain**,

$$H_{\mathrm{KC}} = i \sum_{j=1}^L \gamma_{2j-1}\gamma_{2j} + i\lambda \sum_{j=1}^{L-1} \gamma_{2j}\gamma_{2j+1},$$

where for $\lambda > 1$ under open boundary conditions the end Majoranas $\gamma_1$ and $\gamma_{2L}$ decouple exponentially from the bulk, forming a topologically protected zero-energy fermion mode. The same construction extends to two dimensions in the **Kitaev honeycomb model**, $H_{\mathrm{KH}} = -\sum_{\alpha \in \{x,y,z\}} J_\alpha \sum_{\langle i,j\rangle_\alpha} \sigma^\alpha_i \sigma^\alpha_j$, which is solved exactly by introducing four Majorana fermions per site, $\sigma^\alpha_j = i b^\alpha_j c_j$, subject to the local $\mathbb{Z}_2$ gauge constraint $D_j = b^x_j b^y_j b^z_j c_j = +1$; the bond operators $u_{ij} = i b^\alpha_i b^\alpha_j = \pm 1$ commute with $H_{\mathrm{KH}}$, reducing each flux sector to free itinerant $c_j$ Majoranas.

In Weyl's Phase 2 `weyl-canonical`, Majorana words share the same `GradedAlgebra` trait as Pauli strings: a word is stored as a sorted index list of site-flavor IDs, multiplication merges two sorted lists while counting inversions for the $(-1)^{\mathrm{inv}}$ sign, and duplicate indices cancel via $\gamma_a^2 = \mathbb{1}$.

In the surface language, `fermion`, `boson` and `Majorana` fields share one exact normal form, the graded tensor product CAR ⊗ CCR (a Majorana mode is $\gamma = c + c^\dagger$ on a fermion mode of its own). Hermiticity of a `define` and every bracket claim are computed from it:

```weyl
model  Holstein coupling and a Majorana chain

given  Λ : open chain of 4 sites
given  c : fermion on vertices(Λ)
given  a : boson on vertices(Λ)
given  γ, η : Majorana on vertices(Λ)
given  ω, g, t : real number

define H_ph ≔ ω Σ_i a†_i a_i
define H_g  ≔ g Σ_i c†_i c_i (a_i + a†_i)
define H_K  ≔ i t Σ_i η_i γ_{i+1}
define H    ≔ H_ph + H_g + H_K

claim  H : Hermitian
claim  [a_i, a†_i] = 1
claim  [a_i, a†_j] = 0
claim  [a†_i a_i, c†_i c_i] = 0
claim  [γ_i, η_i]₊ = 0
claim  [γ_i, γ_i]₊ = 2
claim  [i γ_i η_i, i η_j γ_j] = 0
```

Dropping the factor `i` in `H_K`, or replacing the displacement `a_i + a†_i` by `a_i`, makes `claim H : Hermitian` fail with `E0301`; claiming `[a_i, a†_i] = 0` or `[γ_i, γ_i]₊ = 0` fails with `E0340`.

<Badge type="warning" text="Draft" /> The gauge-fixed solution of the Kitaev honeycomb model (flux sectors and the projection $D_j = +1$) is not expressible yet; only the operator algebra above is checked.

## Bogoliubov–de Gennes (BdG) Diagonalization

Transforming $c_j = \frac{1}{\sqrt{L}}\sum_k e^{ikj} c_k$ within each parity sector decouples $H_{\mathrm{TFIM}}$ into $2 \times 2$ Nambu–BdG blocks pairing $(k, -k)$:

$$H_{\mathrm{TFIM}} = \sum_{k > 0} \begin{pmatrix} c_k^\dagger & c_{-k} \end{pmatrix} \underbrace{2\begin{pmatrix} 1 - \lambda \cos k & -i \lambda \sin k \\ i \lambda \sin k & -(1 - \lambda \cos k) \end{pmatrix}}_{H_{\mathrm{BdG}}(k)} \begin{pmatrix} c_k \\ c_{-k}^\dagger \end{pmatrix}.$$

Applying the unitary Bogoliubov rotation $\eta_k = \cos\frac{\theta_k}{2}\, c_k - i \sin\frac{\theta_k}{2}\, c_{-k}^\dagger$ with $\tan\theta_k = \frac{\lambda \sin k}{1 - \lambda \cos k}$ diagonalizes $H_{\mathrm{TFIM}} = \sum_k \epsilon_k \left(\eta_k^\dagger \eta_k - \frac{1}{2}\right)$, giving the exact single-quasiparticle dispersion and thermodynamic ground-state energy density:

$$\epsilon_k = 2\sqrt{1 - 2\lambda \cos k + \lambda^2}, \qquad e_0(\lambda) = -\frac{1}{2\pi}\int_0^{2\pi} \sqrt{1 - 2\lambda \cos k + \lambda^2}\,dk = -\frac{2}{\pi}(1+\lambda)\,E\!\left(\frac{2\sqrt{\lambda}}{1+\lambda}\right),$$

where $E(m)$ is the complete elliptic integral of the second kind. Expanding $e_0(\lambda)$ and $\epsilon_k$ as formal power series in $\lambda$ yields exact rational coefficients at every order:

$$e_0(\lambda) = -1 - \frac{1}{4}\lambda^2 - \frac{1}{64}\lambda^4 - \frac{1}{256}\lambda^6 - \frac{25}{16384}\lambda^8 - \frac{49}{65536}\lambda^{10} - \cdots$$

The single-particle gap $\Delta(\lambda) = \epsilon_{k=0} = 2(1 - \lambda)$ has exact logarithmic derivative $\frac{d}{d\lambda}\ln \Delta(\lambda) = -\frac{1}{1-\lambda}$. Applying dlog-Padé yields $x_c = 1$ and $z\nu = 1$ already at the minimal $[0/1]$ approximant with zero family spread—yet Weyl still preserves the `Epi{PadeSpread(dlog-Padé)}` tag because Padé extrapolation is intrinsically an epistemic inference.

### Exact Real-Space Hopping Amplitudes $t_\delta(\lambda)$

To compare the momentum-space dispersion against real-space pCUT hopping amplitudes $t_\delta = \langle \delta | H_{\mathrm{eff}} | r = 0 \rangle - E_{\mathrm{vac}} \delta_{\delta,0}$, we factorize the square root into holomorphic and anti-holomorphic factors,

$$\epsilon_k = 2(1 - \lambda e^{ik})^{1/2}(1 - \lambda e^{-ik})^{1/2} = 2 \sum_{m=0}^\infty \sum_{n=0}^\infty \binom{1/2}{m}\binom{1/2}{n} (-\lambda)^{m+n} e^{i(m-n)k}.$$

Extracting the Fourier coefficient of $e^{ik\delta}$ ($\delta \ge 0$) gives an exact closed-form rational series for every hopping distance $\delta$:

$$t_\delta(\lambda) = 2 (-\lambda)^\delta \sum_{m=0}^\infty \binom{1/2}{m}\binom{1/2}{m+\delta} \lambda^{2m}, \qquad \binom{1/2}{n} = \frac{(-1)^{n-1}}{4^n (2n - 1)} \binom{2n}{n}.$$

| Hopping Channel | Exact Rational Series through $O(\lambda^6)$ | Leading Cluster Length |
| :--- | :--- | :---: |
| On-site $t_0(\lambda)$ | $2 + \frac{1}{2}\lambda^2 + \frac{1}{32}\lambda^4 + \frac{1}{128}\lambda^6 + \cdots$ | $1$ |
| Nearest neighbor $t_1(\lambda)$ | $-\lambda + \frac{1}{8}\lambda^3 + \frac{1}{64}\lambda^5 + \cdots$ | $2$ |
| Next-nearest $t_2(\lambda)$ | $-\frac{1}{4}\lambda^2 + \frac{1}{16}\lambda^4 + \frac{5}{512}\lambda^6 + \cdots$ | $3$ |
| Third neighbor $t_3(\lambda)$ | $-\frac{1}{8}\lambda^3 + \frac{5}{128}\lambda^5 + \cdots$ | $4$ |

Notice that $\sum_{\delta = -\infty}^{\infty} t_\delta(\lambda) = t_0(\lambda) + 2\sum_{\delta=1}^\infty t_\delta(\lambda) = \epsilon_{k=0} = 2(1-\lambda)$, so every order $k \ge 2$ satisfies the exact sum rule $t_0^{(k)} + 2\sum_{\delta=1}^k t_\delta^{(k)} = 0$—an immediate internal cross-check on cluster inclusion–exclusion weights.

## Yang–Baxter Equation and Bethe Ansatz Consistency Checks <Badge type="warning" text="Draft" />

For interacting 1D integrable models—such as the Heisenberg XXZ chain $H_{\mathrm{XXZ}} = \sum_j (\sigma^x_j\sigma^x_{j+1} + \sigma^y_j\sigma^y_{j+1} + \Delta \sigma^z_j\sigma^z_{j+1})$ or the 1D Hubbard model—free-fermion mappings break down, but integrability survives through an infinite tower of commuting charges generated by a transfer matrix $T(u) = \operatorname{Tr}_a \prod_j R_{aj}(u)$ whose $R$-matrix obeys the **Yang–Baxter equation (YBE)**:

$$R_{12}(u - v)\, R_{13}(u)\, R_{23}(v) = R_{23}(v)\, R_{13}(u)\, R_{12}(u - v).$$

Simultaneous eigenstates with $M$ magnons are parameterized by rapidities $\{\lambda_1, \dots, \lambda_M\}$ solving the **Bethe ansatz equations** (for isotropic XXX, $\Delta = 1$):

$$\left(\frac{\lambda_j + i/2}{\lambda_j - i/2}\right)^L = \prod_{\substack{l=1 \\ l \neq j}}^M \frac{\lambda_j - \lambda_l + i}{\lambda_j - \lambda_l - i}, \qquad E = E_{\mathrm{FM}} - \sum_{j=1}^M \frac{2}{\lambda_j^2 + 1/4}.$$

In Weyl, the YBE is verified as an exact symbolic operator identity in `weyl-canonical`, while Bethe-root energies serve as high-precision analytical benchmarks to cross-check finite-size ED and high-order series expansions in `weyl-oracle`:

```weyl
model  Heisenberg XXX Yang–Baxter and Bethe check

given  u, v : spectral parameter
given  P₁₂, P₁₃, P₂₃ : permutation operators on (ℂ²)⊗³

define R(w) ≔ w · 𝟙 + i · P
claim  R₁₂(u − v) · R₁₃(u) · R₂₃(v) = R₂₃(v) · R₁₃(u) · R₁₂(u − v)

compare H_XXX on L = 12, M = 6 with bethe_ansatz_roots
        using double-double arithmetic
```

## Exact Analytical Oracles in Weyl (`compare ... against exact`)

In `examples/toric_boundary.weyl`, the free-fermion oracle validates every ground-state coefficient $e_0$ and every one-particle hopping amplitude $t_\delta$ of the pCUT effective Hamiltonian $H_{\mathrm{eff}}$ as exact rationals with **zero tolerance**:

```weyl
expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1

define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x

compare H_eff with free fermions at κ₁ = κ₂ = 0
```

```bash
$ weylc run examples/toric_boundary.weyl --stage A
[pcut.coeffs]    generated C(m) for n ∈ {-2, 0, 2} up to order 14 (4,782,969 sequences)
[kir.cluster]    evaluated linked clusters L ≤ 15 over 4 × 63-bit primes -> CRT exact
[oracle.ff]      e₀(x) through O(x¹⁴):  15/15 rational coefficients EXACT MATCH (tol = 0)
[oracle.ff]      t_δ(x) through O(x¹⁴): all hopping channels δ ∈ [0..14] EXACT MATCH
[pade.dlog]      [0/1] approximant: x_c = 1.000000, zν = 1.000000 (tag: Epi{PadeSpread(dlog-Padé)})
```

### Kernel Architecture: `GradedAlgebra` and `FreeFermionOracle`

Inside `weyl-canonical` and `weyl-oracle`, Majorana canonicalization and exact series comparison are implemented with zero floating-point operations:

```rust
// weyl-canonical: unified trait for Pauli (Phase 1) and Majorana (Phase 2) words
pub trait GradedAlgebra: Clone + Ord {
    fn mul_canonical(&self, rhs: &Self) -> (PhaseZ4, Self);
    fn parity(&self) -> Grade; // Even for Pauli; len % 2 for Majorana words
}

// Majorana multiplication merges sorted mode lists, counts inversions for (-1)^inv,
// and cancels duplicate modes via gamma_a^2 = 1.
pub fn majorana_mul(lhs: &[u32], rhs: &[u32]) -> (i8, Vec<u32>) {
    let (mut sign, mut out) = (1i8, Vec::with_capacity(lhs.len() + rhs.len()));
    let (mut i, mut j) = (0, 0);
    while i < lhs.len() && j < rhs.len() {
        match lhs[i].cmp(&rhs[j]) {
            std::cmp::Ordering::Less => { out.push(lhs[i]); i += 1; }
            std::cmp::Ordering::Greater => {
                if (lhs.len() - i) % 2 == 1 { sign = -sign; }
                out.push(rhs[j]); j += 1;
            }
            std::cmp::Ordering::Equal => {
                if (lhs.len() - i - 1) % 2 == 1 { sign = -sign; }
                i += 1; j += 1; // gamma_a^2 = 1 cancellation
            }
        }
    }
    out.extend_from_slice(&lhs[i..]);
    out.extend_from_slice(&rhs[j..]);
    (sign, out)
}

// weyl-oracle: zero-tolerance exact rational comparator for Stage A
pub fn verify_tfim_series(
    pcut_e0: &[Rational],
    pcut_hoppings: &BTreeMap<usize, Vec<Rational>>,
    max_order: usize,
) -> Result<(), OracleFailure>;
```

### Verification Oracle Comparison

| Oracle Type | Domain | Precision / Tolerance | Error Tag Impact | Primary Role in Weyl |
| :--- | :--- | :--- | :--- | :--- |
| **Free-Fermion Exact** | 1D TFIM / Kitaev / Stage A | Exact $\mathbb{Q}$ (zero tolerance) | Confirms `Exact` series coefficients | Locks pCUT & KIR correctness through $O(x^{14})$ |
| **Yang–Baxter / Bethe** | XXZ / 1D Hubbard | Exact YBE + arbitrary-precision roots | Confirms integrability & spectra | Validates interacting 1D models & ED sectors |
| **Multi-Sector ED** | Non-integrable Stage B ($J < \infty$) | Double-double (~106-bit mantissa) | Never upgrades to `Exact` | Checks residual slope $r < L$ across `(k, W_e^top)` |
| **Schrieffer–Wolff spectrum** | Fermion clusters, `expand … ≔ SW of H around H₀` | Exact modulo two 63-bit primes | Confirms the stated remainder order | Block diagonality and $\operatorname{Tr} H^k$ identities, sector by sector |
| **dlog-Padé** | Critical point $(x_c, z\nu)$ | Exact $\mathbb{Q}$ Padé + family spread | Always `Epi{PadeSpread(dlog-Padé)}` | Extracts critical exponents from verified series |

::: info Mutation Testing Guarantees Oracle Sensitivity
Weyl's CI suite runs mutation tests against `weyl-oracle`—intentionally flipping a single sign in $C(m)$, dropping a cluster of length $k$, or corrupting one entry in the Pauli phase table. Every mutation must fail the Stage A free-fermion oracle or Stage B ED residual-slope check and accurately report `first_bad_order`.
:::

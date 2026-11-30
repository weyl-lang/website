---
title: Gauge Theory & Lattice Models
description: Formulate discrete and continuous lattice gauge theories in Weyl, enforce Gauss's law as static type invariants, prove normal-form equivalence, and analyze Wilson loops and Kramers–Wannier duality.
group: High Energy & Field Theory
subgroup: Gauge Theory
order: 9
---

Lattice gauge theories place matter degrees of freedom on vertices $v \in V(\Lambda)$ and gauge link variables on oriented edges $\ell \in E(\Lambda)$, subject to local gauge invariance at every site. Weyl encodes gauge groups, Gauss's law projectors, high-level gauging combinators, and Wilson-loop sectors directly in its type system (`weyl-types`) and canonical operator algebra (`weyl-canonical`), allowing physicists to move seamlessly between high-level field-theoretic constructions and microscopic lattice Hamiltonians.

## Discrete and Continuous Lattice Gauge Hamiltonians

In the Hamiltonian formulation of lattice gauge theory on a spatial lattice $\Lambda$, each oriented link $\ell = (v, v')$ carries a local Hilbert space $\mathcal{H}_\ell = L^2(G)$ (for a compact Lie group $G$) or the finite group algebra $\mathbb{C}[G]$ (for a finite group $G$). Every gauge Hamiltonian splits into an **electric** term that penalizes link excitations and a **magnetic** plaquette term that penalizes curvature (flux) around elementary closed loops $p \in P(\Lambda)$:

### $\mathbb{Z}_N$ and Finite-Group Lattice Gauge Theories

For an abelian cyclic group $\mathbb{Z}_N$, each link carries clock and shift operators $Z_\ell, X_\ell$ satisfying $Z_\ell X_\ell = \omega X_\ell Z_\ell$ with $\omega = e^{2\pi i / N}$ and $Z_\ell^N = X_\ell^N = \mathbb{1}$. The Hamiltonian reads

$$H_{\mathbb{Z}_N} = -\frac{g^2}{2}\sum_{\ell \in E(\Lambda)} \left(X_\ell + X_\ell^\dagger\right) - \frac{1}{2g^2}\sum_{p \in P(\Lambda)} \left(B_p + B_p^\dagger\right), \qquad B_p = \prod_{\ell \in \partial p} Z_\ell^{\epsilon(\ell,p)},$$

where $\epsilon(\ell,p) = \pm 1$ encodes edge orientation around plaquette $p$. At $N=2$ ($X_\ell = \sigma^x_\ell$, $Z_\ell = \sigma^z_\ell$), this reduces to the $\mathbb{Z}_2$ lattice gauge theory whose deconfined fixed point ($g \to 0$ with soft Gauss's law penalty $-J\sum_v A_v$) is Kitaev's toric code.

For a non-abelian finite group $G$ (such as $S_3$ or $D_4$), the link basis $\{|g\rangle_\ell : g \in G\}$ supports left and right regular translations $L_+^g |h\rangle = |gh\rangle$, $L_-^g |h\rangle = |hg^{-1}\rangle$, and diagonal group-element projectors $T^h |g\rangle = \delta_{g,h}|g\rangle$. The magnetic plaquette projector enforces trivial holonomy around $\partial p$:

$$B_p = \sum_{g_1 g_2 g_3^{-1} g_4^{-1} = 1} T^{g_1}_{\ell_1} T^{g_2}_{\ell_2} T^{g_3}_{\ell_3} T^{g_4}_{\ell_4}, \qquad A_v = \frac{1}{|G|}\sum_{g \in G} \left(\prod_{\ell \text{ out of } v} L^g_{+,\ell}\right)\left(\prod_{\ell \text{ into } v} L^g_{-,\ell}\right).$$

### $SU(N)$ Kogut–Susskind Hamiltonian <Badge type="warning" text="Draft" />

For continuous non-abelian gauge groups $G = SU(N)$, link variables are group-valued parallel transporters $U_\ell \in SU(N)$ with conjugate left/right electric-field generators $E^a_{L,\ell}, E^a_{R,\ell}$ obeying the $\mathfrak{su}(N)$ commutation relations $[E^a_{L,\ell}, U_{\ell'}] = -\delta_{\ell\ell'} T^a U_\ell$ and $[E^a_{R,\ell}, U_{\ell'}] = \delta_{\ell\ell'} U_\ell T^a$. The Kogut–Susskind Hamiltonian is

$$H_{\mathrm{KS}} = \frac{g^2}{2a^{d-2}} \sum_{\ell \in E(\Lambda)} \sum_{a=1}^{N^2-1} \left(E^a_\ell\right)^2 - \frac{1}{2g^2 a^{4-d}} \sum_{p \in P(\Lambda)} \left(\operatorname{Tr} U_p + \operatorname{Tr} U_p^\dagger\right), \qquad U_p = U_{\ell_1} U_{\ell_2} U_{\ell_3}^\dagger U_{\ell_4}^\dagger,$$

where the quadratic Casimir $\sum_a (E^a_\ell)^2$ is diagonal in the Peter–Weyl representation basis $|R, m_L, m_R\rangle_\ell$ with eigenvalue $C_2(R)$.

| Theory | Link Space $\mathcal{H}_\ell$ | Electric Term | Magnetic Term | Weyl Support |
| :--- | :--- | :--- | :--- | :--- |
| $\mathbb{Z}_2$ Toric / LGT | $\mathbb{C}^2$ (`qubit`) | $-h\sum_\ell \sigma^x_\ell$ | $-J\sum_p \prod_{\ell\in\partial p}\sigma^z_\ell$ | Phase 1 (`weyl-canonical` Pauli) |
| $\mathbb{Z}_N$ Clock LGT | $\mathbb{C}^N$ (`qudit<ℤ_N>`) | $-\frac{g^2}{2}\sum_\ell (X_\ell + \text{h.c.})$ | $-\frac{1}{2g^2}\sum_p (B_p + \text{h.c.})$ | Phase 1–2 (`weyl-topo` abelian $D(G)$) |
| Finite Non-Abelian ($S_3, D_4$) | $\mathbb{C}[G]$ (`qudit<G>`) | $-\sum_v A_v$ / Casimir penalty | $-\sum_p B_p$ | Phase 2 (`weyl-topo` + `weyl-lean`) |
| Continuous $SU(N)$ KS | $\bigoplus_R V_R \otimes V_R^*$ | $\frac{g^2}{2}\sum_\ell C_2(R_\ell)$ | $-\frac{1}{2g^2}\sum_p (\operatorname{Tr} U_p + \text{h.c.})$ | Phase 3 (`Rep(G)` truncated irreps) |

## Gauss's Law as a Static Type Invariant

The physical Hilbert space $\mathcal{H}_{\mathrm{phys}} \subset \bigotimes_\ell \mathcal{H}_\ell$ is carved out by local **Gauss's law constraints** at every vertex $v$:

$$G_v^g |\psi\rangle = |\psi\rangle \quad (\forall g \in G, \; \forall v \in V(\Lambda)), \qquad \text{or} \qquad \left(\sum_{\ell \text{ out of } v} E^a_{L,\ell} - \sum_{\ell \text{ into } v} E^a_{R,\ell} - Q^a_v\right)|\psi\rangle = 0$$

in the continuous case with static background charge $Q^a_v$. A physical observable $\mathcal{O}$ must commute with every Gauss generator, $[G_v^g, \mathcal{O}] = 0$; any operator violating this condition creates an unphysical isolated gauge charge unless paired with an appropriate matter operator or Wilson line.

In `weyl-types`, every operator expression carries a five-tuple type `Op<Space, Charge, Herm, Grade, Support>` inferred symbolically on unit-cell templates—never by constructing dense matrices. The `Charge` component tracks the syndrome (stabilizer violation pattern) via symplectic inner products for Pauli algebras, or via conjugacy-class and centralizer-irrep labels for general `Rep(G)`. Declaring `conserves A_v` (or marking a sector `A_v = +1`) instructs the type checker to verify $[A_v, \mathcal{O}] = 0$ statically across all lattice translations; for perturbations on a gapped boundary $\partial\Lambda$, the boundary consistency rule likewise checks whether the net bulk charge of a boundary operator is absorbable by the declared condensed subgroup (for example, $\{1, e\}$ on a rough boundary).

::: warning Compile-Time Violation of Gauss's Law or Spectrum Preconditions
If a user declares a gauge-invariant observable or an equidistant pCUT expansion with an invalid parameter or uncompensated charge, `weylc` rejects the program statically before entering KIR:
```text
error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> toric_boundary.weyl:6:8
   |  given  J : real number
   |  excitation energies of H₀ are {2 (P_i), 2J (A_v), 2J (B_p)}: J is a continuous symbol,
   |  so no common energy quantum exists for all J
   = help: write `given J : positive integer` (assumption A3), or use epCUT (planned for Phase 2)
```
:::

## Gauging Combinators and Normal-Form Equivalence

Following Weyl's design philosophy of **freedom and elegance**, high-level field-theoretic combinators (`gauge`, `condense`, `dual`, `stack`, `couple`) are first-class, orthogonal constructs that lower deterministically into microscopic lattice operators. You can write a $\mathbb{Z}_2$ gauge theory with a rough–smooth boundary using `gauge ℤ₂` or by spelling out every $A_v, B_p, P_i$ explicitly, and verify exact equivalence via `claim H = H_explicit`:

```weyl
model  ℤ₂ gauge theory with a boundary between its two condensates

given  Λ    : square lattice on a cylinder (circumference L, height W)
given  ∂Λ   : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W
given  J    : positive integer
given  x, κ₁, κ₂ : small parameter

define bulk ≔ gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J
define R    ≔ boundary terms of bulk at ∂Λ condensing {1, e}
define S    ≔ boundary terms of bulk at ∂Λ condensing {1, m}

define H₀ ≔ bulk − R
define H  ≔ H₀ − x S − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}

claim  H : Hermitian, local
claim  dual of (R + x S) under KW(∂Λ) = S + x R

define H_explicit ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
                    − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
claim  H = H_explicit

define 𝒟 ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)
claim  𝒟 = D(ℤ₂)
```

When `weylc` checks `claim H = H_explicit`, both sides lower to SIR translation-orbit templates (`TermTemplate`), normalize in `weyl-canonical` into canonical Pauli word form (big-endian `(site << 2) | code` with phase in $\mathbb{Z}_4$), and verify that their difference is identically zero across all bulk and boundary unit-cell orbits.

```bash
$ weylc explain --expand examples/toric_gauge_combinators.weyl
[sir.expand] bulk  := -J * sum_{v in vertices(Λ)} prod_{l ∋ v} σˣ_l
                      -J * sum_{p in plaquettes(Λ)} prod_{l ∈ ∂p} σᶻ_l
[sir.expand] R     := sum_{i in cells(∂Λ)} σᶻ_{d_i} σᶻ_{h_i} σᶻ_{d_{i+1}}
[sir.expand] S     := sum_{i in cells(∂Λ)} σˣ_{d_i}
[claim]      H = H_explicit                          ... OK (Exact, Pauli normal form)
[claim]      dual of (R + x S) under KW(∂Λ) = S + x R ... OK (Exact, boundary self-dual at x = 1)
[claim]      𝒟 = D(ℤ₂)                               ... OK (Exact, weyl-topo modular data)
```

::: tip Formatting Preserves Authorial Intent
`weylc fmt` only normalizes whitespace and Unicode notation—it **never** expands high-level combinators or rewrites expressions into canonical normal form. Normalization occurs solely inside the compiler kernel for verification and derivation.
:::

## Wilson Loops, Polyakov Loops, and Confinement

Gauge-invariant non-local order parameters diagnose phases of lattice gauge theories. For a closed spatial contour $C$, the **spatial Wilson loop** is $W_R(C) = \operatorname{Tr}_R \prod_{\ell \in C} U_\ell$ (in $\mathbb{Z}_2$, $W_e(C) = \prod_{\ell \in C} \sigma^z_\ell$, paired with the dual magnetic loop $W_m(\tilde{C}) = \prod_{\ell \perp \tilde{C}} \sigma^x_\ell$). In pure gauge theory without dynamical matter, the expectation value distinguishes the two regimes directly: in the confined phase ($g \gg 1$) it follows an area law $\langle W_R(C) \rangle \sim \exp(-\sigma\,\mathrm{Area}(C))$, indicating a linear quark–antiquark potential $V(r) = \sigma r$ with non-zero string tension $\sigma > 0$, whereas in the deconfined phase ($g \ll 1$) it obeys a perimeter law $\langle W_R(C) \rangle \sim \exp(-\mu\,\mathrm{Perimeter}(C))$, signaling topological order for discrete $G$ or a massless photon for continuous $U(1)$ in $d \ge 3$.

At finite temperature $T = 1/\beta$, the **Polyakov loop**—a Wilson loop wrapping the Euclidean time direction—plays the complementary role:

$$P(\mathbf{x}) = \operatorname{Tr}\!\left(\prod_{\tau=0}^{N_\tau - 1} U_{(\mathbf{x},\tau),\hat{0}}\right), \qquad \langle P(\mathbf{x}) \rangle \propto e^{-\beta F_q}.$$

It measures the free energy $F_q$ of an isolated static quark and serves as the order parameter for center symmetry $\mathbb{Z}_N \subset SU(N)$ breaking across the confinement–deconfinement transition.

### Cylinder Sector Constraints in Weyl

On a rough–smooth cylinder of circumference $L$ and height $W$ (as in `examples/toric_boundary.weyl`), the lower and upper $e$-Wilson loops $W_e^{\text{bot}} = \prod_i \sigma^z_{h_{i,0}}$ and $W_e^{\text{top}} = \prod_i \sigma^z_{h_{i,W}}$ obey exact operator identities:

$$\prod_{i=0}^{L-1} P_i = W_e^{\text{bot}}, \qquad \prod_{p \in \mathrm{bulk}} B_p = W_e^{\text{bot}} W_e^{\text{top}}.$$

In the $B_p = +1$ bulk sector, $W_e^{\text{top}} = \prod_i P_i = (-1)^{N_m}$ coincides with the boundary $m$-anyon parity! Consequently, the vacuum lies in $W_e^{\text{top}} = +1$, while a single boundary $m$ excitation lies in $W_e^{\text{top}} = -1$. Computing the one-particle dispersion $\omega_L(k)$ via exact diagonalization (ED) **must** subtract energies across these two distinct Wilson-loop sectors:

```weyl
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7
```

::: info Why Sector Specification Prevents False Oracles
Within the same $W_e^{\text{top}} = +1$ sector, the lowest excited state is a *two-particle* $m$-pair state rather than a single-particle excitation. Because `weyl-oracle` independently constructs Clifford/stabilizer bases on the $(2W+2)L = 72$ qubit cylinder, fixing the 48 conserved deep stars and bulk plaquettes and tagging both `(k, W_e^top)` sectors guarantees an unambiguous one-particle gap comparison.
:::

## Kramers–Wannier Duality and Boundary Phase Transitions

Gauging a global $\mathbb{Z}_2$ symmetry implements the **Kramers–Wannier (KW) duality** between a transverse-field Ising model and its dual gauge theory (or between rough and smooth boundary condensates). On the lower boundary $\partial\Lambda$ of the $\mathbb{Z}_2$ toric code, the boundary operators $P_i$ and $\sigma^x_{d_i}$ satisfy the exact Ising algebra $\tau^x_{i+1/2} = P_i$, $\tau^z_{i-1/2}\tau^z_{i+1/2} = \sigma^x_{d_i}$ in the bulk $+1$ sector. Under the boundary Kramers–Wannier map $\mathrm{KW}(\partial\Lambda)$:

$$P_i \longleftrightarrow \sigma^x_{d_i}, \qquad R = \sum_i P_i \longleftrightarrow S = \sum_i \sigma^x_{d_i},$$

which immediately implies `dual of (R + x S) under KW(∂Λ) = S + x R`. At $x = 0$, the boundary condenses $\{1, e\}$ (rough boundary); as $x \to \infty$ (with $\kappa_1 = \kappa_2 = 0$), projecting onto $\sigma^x_{d_i} = +1$ yields the $\{1, m\}$ condensate (smooth boundary). By self-duality, the continuous boundary phase transition sits strictly at $x_c = 1$ in the $c = 1/2$ Ising universality class ($z\nu = 1$). Turning on bulk-coupling perturbations $\kappa_1 \sigma^z_{d_i} + \kappa_2 \sigma^z_{h_i}$ breaks exact boundary self-duality via virtual bulk $e$-anyon fluctuations of energy $2J$ and $4J$, shifting $x_c(J, \kappa_1, \kappa_2)$ starting at order $x\kappa_1^2$ and $\kappa_1^2\kappa_2$—precisely the Stage B pCUT target verified by Weyl's multi-sector ED oracle.

## Stabilizer Coordinates and KIR Compilation

To evaluate high-order perturbation theory or multi-sector ED on lattice gauge models without exponentially large dense matrices, `weyl-topo` and `weyl-canonical` apply a **symplectic Gram–Schmidt** coordinate transformation to the independent stabilizers $\{S_j\}$ of $H_0$. Completing the basis with destabilizers $D_j$ ($D_j^2 = \mathbb{1}$, $[D_i, D_j] = 0$, $D_i S_j = (-1)^{\delta_{ij}} S_j D_i$) and commuting logical pairs $(\bar{X}_r, \bar{Z}_r)$ puts every Pauli string into a unique factorized form:

$$P = i^\phi \prod_j D_j^{a_j} \prod_j S_j^{b_j} \prod_r \bar{X}_r^{u_r} \bar{Z}_r^{v_r}, \qquad P|s, \ell\rangle = i^\phi (-1)^{b \cdot s + v \cdot \ell} |s \oplus a, \ell \oplus u\rangle.$$

Rather than expanding $2^r$ projectors in SIR, each perturbation term stores only its flip mask $a$ and dynamically evaluates the quasiparticle change $n = \Delta Q = Q(s', \ell') - Q(s, \ell)$ during KIR `Apply`:

| Perturbation Term | Flipped Stabilizers | Energy Cost ($\varepsilon_0 = 2$) | Allowed $T_n$ Channels ($\Delta Q$) |
| :--- | :--- | :--- | :--- |
| $-x\,\sigma^x_{d_i}$ | $P_{i-1}, P_i$ | $\pm 2, 0$ | $n \in \{-2, 0, +2\}$ |
| $-\kappa_1\,\sigma^z_{d_i}$ | $A_{i,0}$ | $\pm 2J$ | $n \in \{-J, +J\}$ |
| $-\kappa_2\,\sigma^z_{h_i}$ | $A_{i,0}, A_{i+1,0}$ | $\pm 4J, 0$ | $n \in \{-2J, 0, +2J\}$ |

In `weyl-cas`, the KIR term stream packs coefficients over $K \ge 4$ 63-bit primes alongside big-endian canonical monomials and parameter exponents $(x^a \kappa_1^b \kappa_2^c)$ in a flat 8-byte-aligned record:

```rust
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,
    pub mono_len: u16,
    pub flags: u16, // encodes imaginary-unit parity (i^0 vs i^1); sign folds into Fp
}
// Record layout: [TermHeader][coeff: [u64; K]][mono: mono_len bytes][pad to 8]
```

Because `weyl-types` enforces that all bulk stars at $y \ge 1$ and all bulk plaquettes $B_p$ commute with $V$, virtual $e$-anyons remain confined to the $y = 0$ boundary row. Consequently, both Stage A ($\kappa_1 = \kappa_2 = 0$) and Stage B ($J \in \{1, 2\}$) reduce to quasi-1D linked-cluster expansions where order $k$ requires clusters of length at most $k + 1$, making 10th–15th order exact rational reconstruction feasible on a single workstation.


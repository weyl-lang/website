---
title: Representation Theory & D(G)
description: Symbolically compute finite group algebras ℂ[G], character tables, Clebsch–Gordan decompositions, Kitaev Quantum Doubles D(G), ribbon operators, and Ribbon(G) boundary algebras with static irrep checks in Weyl.
group: Mathematical Physics
subgroup: Groups & Representations
order: 11
---

Finite-group representation theory and Kitaev's Quantum Double $D(G)$ form the algebraic backbone of non-abelian topological order and discrete gauge theories. Weyl treats finite groups, irreducible representations, centralizers, and `Ribbon(G)` algebras as first-class symbolic objects in `weyl-topo` and `weyl-types`—computing character tables, fusion rules, projectors, and gapped-boundary classifications over exact cyclotomic fields $\mathbb{Q}(\zeta_n)$ without ever materializing exponentially large dense matrices.

## Finite Group Algebras, Characters, and Clebsch–Gordan Decomposition

For any finite group $G$, the group algebra $\mathbb{C}[G]$ is the $|G|$-dimensional Hilbert space with orthonormal basis $\{|g\rangle : g \in G\}$, equipped with left and right regular representations:

$$L_+^g |h\rangle = |g h\rangle, \qquad L_-^g |h\rangle = |h g^{-1}\rangle, \qquad T^h |g\rangle = \delta_{g,h}|g\rangle.$$

By the Artin–Wedderburn theorem, $\mathbb{C}[G] \cong \bigoplus_{\pi \in \mathrm{Irrep}(G)} \mathrm{End}(V_\pi)$, so $\sum_{\pi} d_\pi^2 = |G|$ where $d_\pi = \dim V_\pi$. Each irreducible representation $\pi$ is uniquely determined up to isomorphism by its character $\chi_\pi(g) = \operatorname{Tr}_{V_\pi}(\pi(g))$, which is constant on conjugacy classes $[g] = \{h g h^{-1} : h \in G\}$ and satisfies Schur orthogonality:

$$\frac{1}{|G|} \sum_{g \in G} \chi_\pi(g)^* \chi_\sigma(g) = \delta_{\pi,\sigma}, \qquad N_{\pi\sigma}^\tau = \frac{1}{|G|} \sum_{g \in G} \chi_\pi(g)\chi_\sigma(g)\chi_\tau(g)^*.$$

Here $N_{\pi\sigma}^\tau \in \mathbb{Z}_{\ge 0}$ are the **Clebsch–Gordan (fusion) multiplicities** in $V_\pi \otimes V_\sigma \cong \bigoplus_\tau N_{\pi\sigma}^\tau V_\tau$. To classify reality and time-reversal properties of irreps, `weyl-topo` also computes the **Frobenius–Schur indicator**:

$$\nu_2(\pi) = \frac{1}{|G|} \sum_{g \in G} \chi_\pi(g^2) \in \begin{cases} +1 & \text{real (orthogonal)} \\ -1 & \text{pseudoreal (symplectic / quaternionic)} \\ 0 & \text{complex (}\pi \not\cong \pi^*\text{)} \end{cases}$$

For the smallest non-abelian group $S_3 = \langle r, s \mid r^3 = s^2 = 1,\, srs = r^{-1}\rangle$, all three irreps are real ($\nu_2 = +1$) and the exact character table over $\mathbb{Q}$ is:

| Irrep $\pi$ | $d_\pi$ | $[e]$ (size 1) | $[r] = \{r, r^2\}$ (size 2) | $[s] = \{s, sr, sr^2\}$ (size 3) | $\nu_2(\pi)$ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| $\mathbf{1}$ (trivial) | $1$ | $1$ | $1$ | $1$ | $+1$ |
| $\mathbf{1}_-$ (sign) | $1$ | $1$ | $1$ | $-1$ | $+1$ |
| $\mathbf{2}$ (standard) | $2$ | $2$ | $-1$ | $0$ | $+1$ |

For the dihedral group $D_4$ ($|D_4| = 8$), `weyl-topo` similarly derives its 5 conjugacy classes, four 1D irreps ($\mathbf{1}, \mathbf{1}_a, \mathbf{1}_b, \mathbf{1}_{ab}$), and one 2D irrep $\mathbf{2}$ satisfying $1^2 + 1^2 + 1^2 + 1^2 + 2^2 = 8$, along with exact Clebsch–Gordan tensors over $\mathbb{Q}$.

## Kitaev's Quantum Double $D(G)$ and Centralizers in `weyl-topo`

The elementary anyon excitations (dyons) of Kitaev's Quantum Double $D(G)$ are labeled by pairs $a = ([g], \pi)$, where $[g]$ is a conjugacy class of $G$ (magnetic flux) and $\pi \in \mathrm{Irrep}(Z_G(g))$ is an irreducible representation of the **centralizer** $Z_G(g) = \{h \in G : hg = gh\}$ (electric charge). From the group multiplication table alone, `weyl-topo` computes the full modular tensor category (MTC) data over $\mathbb{Q}(\zeta_{\exp(G)})$: each dyon carries quantum dimension $d_{([g],\pi)} = |[g]| \cdot \dim(\pi)$ (obeying $\sum_a d_a^2 = |G|^2$), topological spin ($T$-matrix diagonal) $\theta_{([g],\pi)} = \chi_\pi(g) / \dim(\pi)$, and modular $S$-matrix entries

$$S_{([g],\pi),([h],\sigma)} = \frac{1}{|G|} \sum_{\substack{g' \in [g],\, h' \in [h] \\ g' h' = h' g'}} \chi_\pi\!\left(k_{g'}^{-1} h' k_{g'}\right)^* \chi_\sigma\!\left(k_{h'}^{-1} g' k_{h'}\right)^*,$$

where $k_{g'} g k_{g'}^{-1} = g'$ maps representatives back to the canonical centralizer.

For $D(S_3)$ ($|S_3|^2 = 36$), `weyl-topo` enumerates all 8 anyons across the three centralizers $Z_{S_3}(e) = S_3$, $Z_{S_3}(r) = \mathbb{Z}_3$, and $Z_{S_3}(s) = \mathbb{Z}_2$ ($\omega = e^{2\pi i/3}$):

| Label | Conjugacy Class $[g]$ | Centralizer $Z_G(g)$ | Irrep $\pi$ | Quantum Dim $d_a$ | Spin $\theta_a$ |
| :--- | :--- | :--- | :--- | :---: | :---: |
| $A$ (vac) | $\{e\}$ | $S_3$ | $\mathbf{1}$ | $1$ | $+1$ |
| $B$ | $\{e\}$ | $S_3$ | $\mathbf{1}_-$ | $1$ | $+1$ |
| $C$ | $\{e\}$ | $S_3$ | $\mathbf{2}$ | $2$ | $+1$ |
| $D$ | $\{s, sr, sr^2\}$ | $\mathbb{Z}_2$ | $+$ | $3$ | $+1$ |
| $E$ | $\{s, sr, sr^2\}$ | $\mathbb{Z}_2$ | $-$ | $3$ | $-1$ |
| $F$ | $\{r, r^2\}$ | $\mathbb{Z}_3$ | $1$ | $2$ | $+1$ |
| $G$ | $\{r, r^2\}$ | $\mathbb{Z}_3$ | $\omega$ | $2$ | $\omega$ |
| $H$ | $\{r, r^2\}$ | $\mathbb{Z}_3$ | $\omega^2$ | $2$ | $\omega^2$ |

Notice $\sum_a d_a^2 = 1^2 + 1^2 + 2^2 + 3^2 + 3^2 + 2^2 + 2^2 + 2^2 = 36 = |S_3|^2$. For $D(D_4)$, the 5 centralizers yield 22 simple anyons with total quantum dimension $\mathcal{D} = |D_4| = 8$.

## Vertex/Plaquette Projectors and Ribbon Operators

On an oriented lattice $\Lambda$ with $\mathbb{C}[G]$ on each edge, the bulk Hamiltonian is built from commuting vertex and plaquette projectors $A_v = \frac{1}{|G|}\sum_{g\in G} A_v^g$ and $B_p$. Excitations are created and transported along a ribbon $\rho$ (an alternating sequence of direct and dual triangles) by **ribbon operators** $F_\rho^{h,g}$, which satisfy the $D(G)$ Hopf-algebra multiplication and comultiplication laws:

$$F_\rho^{h_1, g_1} F_\rho^{h_2, g_2} = \delta_{g_1, g_2}\, F_\rho^{h_1 h_2, g_1}, \qquad F_{\rho_1 \rho_2}^{h, g} = \sum_{k \in G} F_{\rho_1}^{h, k} \, F_{\rho_2}^{k^{-1} h k,\, k^{-1} g}.$$

A gapped boundary $\partial\Lambda$ classified by a subgroup $K \le G$ (and 2-cocycle $\mu \in H^2(K, U(1))$) replaces the boundary terms with $A_v^K$ and $T_l^K$. In `.weyl`, the entire group-generic model is written cleanly without matrix indices:

```weyl
model  quantum double D(G) with a gapped boundary of type K

given  G : finite group
given  K : subgroup of G
given  Λ : oriented square lattice on a half-plane,   ∂Λ : boundary of Λ at y = 0
given  |g⟩ : basis of ℂ[G] on edges(Λ)                 for g ∈ G

define L₊^g ≔ Σ_{h ∈ G} |g h⟩⟨h|
define L₋^g ≔ Σ_{h ∈ G} |h g⁻¹⟩⟨h|
define T^h  ≔ |h⟩⟨h|

define A_v^g ≔ ∏_{l out of v} L₊^g_l · ∏_{l into v} L₋^g_l
define A_v   ≔ 1/|G| Σ_{g ∈ G} A_v^g
define B_p   ≔ projector onto holonomy(∂p) = 1

define A_v^K ≔ 1/|K| Σ_{k ∈ K} A_v^k                   for v ∈ vertices(∂Λ)
define T_l^K ≔ Σ_{k ∈ K} T^k_l                         for l ∈ edges(∂Λ)

define H ≔ − Σ_{v ∉ ∂Λ} A_v − Σ_p B_p − Σ_{v ∈ ∂Λ} A_v^K − Σ_{l ∈ ∂Λ} T_l^K

claim  A_v^g : unitary,  and  g ↦ A_v^g : representation of G
claim  A_v, B_p, A_v^K, T_l^K : projector
claim  all terms of H commute

given  𝒞 : topological order D(G)
claim  ∂Λ condenses 𝒜(K) : Lagrangian algebra of 𝒞
claim  dim ground space on a cylinder with boundaries K, K′ = Σ_a n_a(K) n_a(K′)

check  all claims for G = S₃, K ∈ subgroups(S₃)
check  all claims for G = D₄, K ∈ subgroups(D₄)

theorem for all G, K :  [A_v^K, T_l^K] = 0
        falsify on G ∈ {ℤ₂, S₃, D₄, Q₈}
```

### Finite Checks (`check`) vs. Universal Theorems (`theorem`)

A `check` directive evaluates exact operator algebra on `Qudit<G>` for concrete finite instances ($S_3$, $D_4$) and verifies the cylinder ground-state degeneracy $\mathrm{GSD}(K, K') = \sum_a n_a(K) n_a(K')$ against the Lagrangian algebra multiplicities $n_a(K)$ computed by `weyl-topo`. By contrast, `theorem` targets universally quantified statements (`for all G : finite group`): it first runs fast finite-group falsification (`falsify on ...`) to reject broken conjectures immediately, then translates the typed HIR to Lean 4 via `weyl-lean` for machine-checked proof search.

## Solving `Ribbon(G)` Boundary Algebras (`solve`)

To discover all consistent gapped boundaries from first principles, Weyl's Phase 2 `solve` engine solves polynomial consistency equations over the cyclotomic field $\mathbb{Q}(\zeta_n)$:

```weyl
model  boundaries of the quantum double D(G) from the consistency conditions

given  G : finite group
given  a : unknown coefficients of Ribbon(G)

solve for a such that  a a = a,  a Ω = Ω,  S[a] = a,  T[a] = a   modulo G   for G ∈ {ℤ₂, S₃}

theorem ssb_boundary:
  for all G : finite group,  H : subgroup of G
  define A ≔ 1/|H| Σ_{h₁, h₂ ∈ H} F[h₁, h₂]
  define Ω ≔ 1/|G| Σ_{h ∈ G} F[1, h]
  claim  A A = A
  claim  A Ω = Ω
  claim  S[A] = A   and   T[A] = A
  prove automatically within 2 h
  falsify on G ∈ {S₃, D₄, Q₈, A₄}
```

The solver pipeline in `weyl-num` (`crates/weyl-num/src/solve/`) proceeds through four stages, all implemented in Rust. First, linear elimination resolves $a\Omega = \Omega$, $S[a] = a$, and $T[a] = a$ over $\mathbb{Q}(\zeta_n)$, shrinking the $|G|^2$ unknowns down to $S,T$-orbit coordinates. Next, the modular Gröbner engine (`modular.rs`) computes the reduced monic Gröbner basis via Buchberger over $\mathbb{F}_p$ for each prime $p \equiv 1 \pmod n$ under all $\varphi(n)$ embeddings $\zeta_n \mapsto \omega$; a prime is kept only if every embedding produces the same leading monomials, after which coefficients are interpolated to the power basis $1, \zeta, \dots, \zeta^{\varphi(n)-1}$ by Vandermonde inversion, combined across primes by CRT, and lifted to rationals (a single embedding is never lifted on its own).

Exact verification then accepts a lift only after one more prime leaves it unchanged and, in $\mathbb{Q}(\zeta_n)$, every generator reduces to zero modulo the candidate and every S-polynomial of the candidate reduces to zero. With the leading monomials matching the modular images, Arnold's criterion (*J. Symbolic Comput.* 35, 2003) certifies equality of the ideals without computing the reverse inclusion separately; if no candidate passes, the solver falls back to exact Buchberger over $\mathbb{Q}(\zeta_n)$, and the run reports which route produced each basis.

Finally, `decompose.rs` and `factor.rs` split the variety into irreducible components until every piece is *proved* prime. Splitting draws on factorizations over $\mathbb{Q}(\zeta_n)$—Zassenhaus over $\mathbb{Q}$, Trager's norm for the cyclotomic extension, and Kronecker substitution for several variables—applied to a factoring basis element, the minimal polynomial of a separating linear form in dimension zero, or the characteristic polynomial of a linear form over the free unknowns in positive dimension. Primality is certified in one of four ways: the quotient is a field $K[t]/(m)$ with $m$ irreducible; the piece is the graph of a polynomial map (in which case it comes with its parametrization); the quotient is free of rank $D$ over its free unknowns and one rational fibre is a single reduced closed point of degree $D$; or the characteristic polynomial is irreducible. The cover is then checked exactly: every equation reduces to zero on every piece, and the input together with one Rabinowitsch-style equation per piece generates the unit ideal, ensuring no solution lies outside the pieces.

```text
$ weylc run family.weyl        # solve for a such that  T[a] = a   modulo G   for G = ℤ₂
solve for a on G = ℤ₂: 4 unknowns, 3 after linear elimination
  0 solution(s) in 0 orbit(s) modulo G; 1 further irreducible component(s) are not points over Q(ζ); the decomposition is complete and verified
    component (orbit 0): irreducible family of dimension 3, degree 1; polynomial parametrization by 3 parameter(s); mapped to itself by 2 acting elements, each fixing it point by point
warning[W0376]: on ℤ₂ the solutions of `solve for a` include a continuous family of dimension 3
```

Each component reports its dimension, its degree, and either its points, its minimal polynomial (conjugate points outside $\mathbb{Q}(\zeta_n)$), its parametrization, or the number of sheets over its free unknowns. Under `modulo K` the components are sorted into orbits, with the stabilizer of each and whether the stabilizer fixes it point by point.

::: warning Limits of `solve`
A piece is called irreducible only with a certificate. If none is reached — the quotient is not free in any of the coordinate systems tried (mixed dimension or embedded components with no factoring basis element), or a factorization exceeds its size limit (Kronecker images above degree 2048, more than 16 univariate factors) — the piece is listed as *not proved irreducible* with the reason, and the result says so. The descriptor of a positive-dimensional family is a Gröbner basis plus sheets; rational parametrizations are produced only for graphs of polynomial maps. If the Gröbner basis of the whole system exceeds its limit, the solver falls back to solutions supported on few unknowns and marks the result as an **incomplete search**.
:::

::: warning Orbit Partitioning under `modulo G`
Weyl **never** pre-restricts variables to the invariant subspace $V^G$. In $D(S_3)$, the three conjugate $\mathbb{Z}_2$ subgroups $\{1, s\}$, $\{1, sr\}$, $\{1, sr^2\}$ form a single length-3 orbit: none of the three individual solutions is $G$-invariant, and their average fails $a^2 = a$. `solve` computes the full algebraic variety first and partitions orbits under $G$ afterward.
:::

```bash
$ weylc theorem          # prints the built-in theorems as Weyl source
theorem modular_relations:
  for all G : finite group
  claim  for all g, h ∈ G:  S[S[S[S[F[g, h]]]]] = F[g, h]
  claim  for all g, h ∈ G with g h = h g:  S[T[S[T[S[T[F[g, h]]]]]]] = S[S[F[g, h]]]
  prove automatically within 10 min
  falsify on G ∈ {Z₂, S₃, D₄, Q₈}
…
```

`ssb_boundary` and `twisted_boundary` (every abelian subgroup $H$ and every 2-cocycle $\mu$ on it) are proved by Lean's kernel for all finite groups; `modular_relations_everywhere` and `boundary_is_the_vacuum` are deliberate false statements that stage 1 refutes.

## Static Irrep-Compatibility Checking in `weyl-types`

Every operator in `weyl-types` carries `Op<Space, Charge, Herm, Grade, Support>`, where `Charge` accepts `Rep(G)` index kinds for arbitrary finite groups $G$. When multiplying or taking matrix elements of operators transforming in irreps $\pi_1, \pi_2, \pi_3$, the type checker applies **Schur's lemma** statically:

$$\langle \pi_1 | \mathcal{O}_{\pi_2} | \pi_3 \rangle \neq 0 \implies N_{\pi_2 \pi_3}^{\pi_1} \ge 1 \quad \Longleftrightarrow \quad \pi_1 \subset \pi_2 \otimes \pi_3.$$

If an operator contraction or symmetry-protected perturbation violates selection rules (for example, coupling a $\mathbf{1}_-$ operator between two $\mathbf{1}$ states in $S_3$, where $N_{\mathbf{1}_-,\mathbf{1}}^{\mathbf{1}} = 0$), `weyl-types` immediately proves the matrix element vanishes identically without entering KIR or allocating a single term stream—catching symmetry bugs and pruning forbidden perturbation channels at compile time.

### Point-Group Irreps of Brillouin-Zone Functions

For crystallographic point groups the same machinery is available from source. A point group is represented by signed-permutation integer matrices (the subgroups of $m\bar{3}m$; hexagonal and trigonal groups are not covered), its character table is computed by the Burnside–Dixon method, and Mulliken labels are derived from the characters. A claim of the form

```weyl
define J(k) ≔ 2 t_J (cos(k_x a) − cos(k_y a))
claim  J : B₁g of 4/mmm
claim  J(k) = 0  on  k_x = ± k_y
```

is decided by projecting the function onto every irrep with the character table; the functions that can be classified are sums and products of $\cos(\mathbf{n}\cdot\mathbf{k}a)$ and $\sin(\mathbf{n}\cdot\mathbf{k}a)$ with real coefficients. Writing `A₁g` instead reports `E0520` with the computed irrep, and replacing the body by `sin(k_x a) sin(k_y a)` makes the function `B₂g`, with nodes on the axes instead of the diagonals.

### Lagrangian Algebras and Cylinder GSD in `weyl-topo`

For $D(S_3)$, `weyl-topo` enumerates all four Lagrangian algebras $\mathcal{A}(K) = \bigoplus_a n_a(K)\, a$ corresponding to the four conjugacy classes of subgroups $K \le S_3$, verifying $\sum_a n_a(K)\, d_a = |S_3| = 6$ and modular invariance $S \mathbf{n} = \mathbf{n}$, $T \mathbf{n} = \mathbf{n}$:

| Subgroup $K \le S_3$ | Lagrangian Algebra $\mathcal{A}(K)$ | Total Dim $\sum n_a d_a$ | Self-Cylinder $\mathrm{GSD}(K, K) = \sum n_a^2$ |
| :--- | :--- | :---: | :---: |
| $\{e\}$ (trivial) | $A \oplus B \oplus 2C$ | $1 + 1 + 2(2) = 6$ | $1^2 + 1^2 + 2^2 = 6$ |
| $\mathbb{Z}_2 = \{e, s\}$ | $A \oplus C \oplus D$ | $1 + 2 + 3 = 6$ | $1^2 + 1^2 + 1^2 = 3$ |
| $\mathbb{Z}_3 = \{e, r, r^2\}$ | $A \oplus B \oplus 2F$ | $1 + 1 + 2(2) = 6$ | $1^2 + 1^2 + 2^2 = 6$ |
| $S_3$ (full group) | $A \oplus F \oplus D$ | $1 + 2 + 3 = 6$ | $1^2 + 1^2 + 1^2 = 3$ |

Inside `weyl-topo`, these checks are backed by exact algebraic structures over cyclotomic integers:

```rust
pub struct QuantumDouble {
    pub group: FiniteGroup,
    pub anyons: Vec<DyonLabel>,           // ([g], pi in Irrep(Z_G(g)))
    pub s_matrix: CyclotomicMatrix,       // exact entries in Q(zeta_exp(G))
    pub t_diag: Vec<Cyclotomic>,          // theta_([g], pi) = chi_pi(g) / dim(pi)
}

impl QuantumDouble {
    pub fn lagrangian_algebras(&self) -> Vec<LagrangianAlgebra>;
    pub fn cylinder_gsd(&self, left: &LagrangianAlgebra, right: &LagrangianAlgebra) -> usize {
        left.mults.iter().zip(&right.mults).map(|(a, b)| a * b).sum()
    }
}
```

Because `weyl-topo` computes `s_matrix` and `t_diag` directly from group characters and centralizers, every `claim ∂Λ condenses 𝒜(K)` and braiding consistency check is resolved at compile time with `Exact` provenance.


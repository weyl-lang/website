---
title: Surface Syntax & Physics DSL
description: Weyl surface syntax, the "types as physical rules" framework, 17 top-level declarations, Unicode/ASCII notation, and type-directed elaboration into HIR and λ_Weyl.
group: Getting Started & Language
subgroup: Surface Syntax
order: 2
---

Weyl's surface syntax follows a single guiding principle: **source code should read like the "Model" section of a theoretical physics paper**. There are no `fn` keywords, `::` paths, angle-bracket generics, or mutable loops. Sums, adjoints, commutators, bra-ket matrix elements, and topological-order combinators use standard physics notation, while the type system compiles every exact physical law into a static check.

## Top-Level Declarations

Every `.weyl` file is a sequence of top-level statements introduced by 17 English verbs. Phrase-shaped derivations (such as `pCUT of H around H₀ to O(x¹⁵)`) correspond to fixed, unambiguous grammar productions rather than free-form natural language.

| Verb | Semantic Role | Representative Example |
| --- | --- | --- |
| `model` | Names the module and physical system | `model Z₂ toric code with a rough boundary` |
| `units` | Sets natural units or physical energy scales (quotienting $\mathbb{Z}^k$) | `units ℏ = k_B = 1`, `units U = 1 eV`, `units h = meV = 1` |
| `given` | Introduces lattices, degrees of freedom, parameters, symmetries, datasets, omitted interactions, or topological orders | `given σ : qubit on edges(Λ)`, `given J_perp : omitted interaction "…" at scale 1/5 on H_eff` |
| `define` | Defines operators, Hamiltonians, observables (`spin_manifold`, `spin_wave_dispersion`, `static_structure_factor`, `doubleCylinder`, `inverse_fourier`), or combinator models | `define A_v ≔ ∏_{l ∋ v} σˣ_l for v ∈ vertices(Λ)` |
| `claim` | Asserts a physical proposition (3-tier decision: typer → kernel → Lean) | `claim H : Hermitian, local` |
| `check` | Triggers exact kernel verification on concrete finite instances | `check all claims for G = S₃, K ∈ subgroups(S₃)` |
| `require` | Declares static/runtime error-gating thresholds and fallback clauses | `require uncertainty of x_c [at J = 1, κ₁ = 1/100] < 10⁻³ otherwise ...` |
| `expand` | Requests a canonical perturbative expansion (pCUT / SW) in a sector, optionally `starting at order N` | `expand H_eff ≔ pCUT of H around H₀ to O(x¹⁵)` |
| `solve` | Solves algebraic consistency equations for unknown operator coefficients (exact Gröbner bases over $\mathbb{Q}(\zeta_n)$ in `weyl-topo`) | `solve for a such that a a = a, S[a] = a modulo G` |
| `estimate` | Extrapolates a truncated series or fits parameters to data (`plus offset`, `by least squares [backend python_gls seed S samples M]`) | `estimate (t, U) from ω with E of LCO_K10 by least squares` |
| `compare` | Invokes an independent oracle, tests predictions against data, or weighs multiple `against` rivals by AIC | `compare ω against ω_nn with E of LCO_K10 at U = 22/10` |
| `theorem` | States a universally quantified theorem (falsify first, then Lean 4) | `theorem for all G, K : [A_v^K, T_l^K] = 0` |
| `theory` | Declares objects, generators, relations and rules of a diagram calculus | `theory Fibonacci { … }` |
| `rule` | States a rewrite rule inside its theory or explicitly scoped (`rule unit in T : …`) | `rule bubble : adj(v) ; v ⇝ scale(phi_inv, id(tau)) @ exact` |
| `transform` | Relates two theories by a condensation or duality | `transform Condense_e : Z_Vec_Z2 → Bdy_Dirichlet = condense {1, e}` |
| `derive` | Rewrites a term by a sequence of steps and records the trace | `derive derive_snake from … { … }` |
| `realize` | Maps objects and generators into another theory or a lattice model | `realize KW_Map : Bdy_Dirichlet → Bdy_Neumann { … }` |

Use `claim A : Hermitian` for self-adjointness and `claim H : Hamiltonian` for the physical conditions on a Hamiltonian. To check the interaction range as well, write `claim H : Hamiltonian, local`. For example, the fermion operator `c_1 + c†_1` is self-adjoint but has odd parity, so only the first claim holds. See [Type Theory](./type-theory).

::: info Syntactic Separation of Finite Checks and Universal Theorems
Weyl strictly separates `check … for G = S₃` (exact finite-instance verification in the kernel) from `theorem for all G, K` (universal mathematical statement routed to Lean 4). The type checker never conflates passing a finite check with proving a universal theorem.
:::

A parameter `given` states its physical identity as comma-separated clauses: a dimension (compound forms such as `energy per length` work), parity (`𝒯-odd`, `𝒫-even`), vector character (`polar vector`, `pseudoscalar`), and registered indices (`valley 1`). Clauses are matched as whole tokens, never as substrings, so a word that merely contains `t-odd` does not set a parity. A clause that matches nothing is `E0101` (`unrecognized physical identity clause`); `given t : energy, bogus_modifier` is rejected and is not silently read as `energy`. Additional `given` forms declare multi-doublet $\mathrm{SU}(2)$ symmetries (`given 𝒮 : spin rotations of (a↑, a↓, b↑, b↓)`), experimental data tables (`given D : data from "…" with columns …`), and explicit model omissions (`given J_perp : omitted interaction "…" [at scale 1/5] [on H_eff, …]` or `model assumption`), which propagate through the error lattice into `suspected_assumptions` when data exclude a prediction.

## Unicode Math Notation & ASCII Equivalents

Unicode is the canonical representation, and every mathematical symbol has a LaTeX-style ASCII fallback. `weylc fmt` normalizes ASCII into Unicode and warns about confusable homoglyphs (such as Greek `ν` vs. Latin `v`).

| Canonical Unicode | Meaning | ASCII Fallback |
| --- | --- | --- |
| `A ≔ …` | Declarative definition | `:=` |
| `Σ_{v ∈ V}`, `Σ_⟨i,j⟩`, `∏_{l ∋ v}` | Domain sum, nearest-neighbor sum, product | `\sum_{v \in V}`, `\sum_<i,j>`, `\prod` |
| `σˣ_l`, `S^a_i`, `c†_{kσ}` | Superscript component, subscript site/momentum, adjoint | `sigma^x_l`, `c^\dagger_{k sigma}` |
| `[A, B]`, `[A, B]₊` | Commutator, anticommutator (`{…}` is reserved for sets) | `[A, B]`, `[A, B]_+` |
| `\|ψ⟩`, `⟨φ\|`, `⟨φ\|O\|ψ⟩` | Ket, bra, matrix element / expectation value | `\|psi>`, `<phi\|`, `<phi\|O\|psi>` |
| `A ⊗ B`, `M₁ ⊠ M₂`, `Γ₁ ⊕ Γ₂` | Tensor product, stacking systems, direct sum of irreps | `\otimes`, `\boxtimes`, `\oplus` |
| `g ▷ O`, `𝒯 ▷ O` | Group or anti-unitary symmetry action on operators | `act(g, O)` |
| `… + O(x¹⁵)` | Truncation remainder monomial ideal tag | `O(x^15)` |
| `a = b`, `a ≈ b within …` | Exact equality (Exact only), approximate equality within bound | `~=` |

### Six Disambiguation Rules

Six conventions keep mathematical notation unambiguous without heavy punctuation. Juxtaposition always denotes multiplication—`J A_v B_p` is the product of three factors, while function application is restricted to identifiers declared as functions such as `ε(k)`. Index roles are resolved from `given` declarations during type-directed elaboration rather than guessed lexically, distinguishing component indices like `x` in `σˣ_l` from exponents like `2` in `x²`. Sums and products (`Σ` and `∏`) follow blackboard convention by binding tighter than `+`/`−` and looser than juxtaposition, so their body extends to the next top-level `+` or `−`.

Index binding and brackets follow equally strict rules. Einstein summation applies only to repeated component indices such as `S^a_i S^a_j`; repeating an unbound lattice or momentum index triggers `E0210` so accidentally dropped sums do not slip through. A `Σ` binder may not reuse the name of a declared `given` either: after `given a : length`, writing `Σ_a σˣ_a` is `E0210`, not a silent shadowing of the parameter. Free indices are universally quantified over their enclosing definition, as with `v` in `define A_v ≔ … for v ∈ vertices(Λ)`. Finally, anticommutators never use braces: `[A, B]₊` denotes the anticommutator, leaving `{1, e}` unambiguously for sets and subgroups.

## Lattices, Hilbert Spaces & Operator Algebra

The physical identity on the right-hand side of `given` determines the algebra, type indices, and legal operations for every derived expression:

```weyl
-- Lattice geometry and boundary terminations
given  Λ    : square lattice on a cylinder (circumference L, height W)
given  ∂Λ   : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W

-- Local Hilbert-space degrees of freedom
given  σ    : qubit on edges(Λ)                   -- Pauli algebra, Herm generators
given  c↑, c↓ : fermion on vertices(Λ)            -- CAR; also `boson` (CCR) and `Majorana`
given  S    : spin-1 on vertices(Λ)               -- SU(2) generators Sˣ, Sʸ, Sᶻ, S⁺, S⁻ (S ≥ 1)
given  χ    : ℤ_3 parafermion on vertices(Λ)      -- χ^N = 1, χ_i χ_j = ω χ_j χ_i (i < j)
given  |g⟩  : basis of ℂ[G] on edges(Λ) for g ∈ G -- Finite-group algebra basis

-- Parameter identities
given  J    : positive integer                    -- Compile-time symbolic integer (pCUT A3)
given  x, κ₁, κ₂ : small parameter                -- Expansion variables introducing Trunc
```

Symmetry statements are written as in a paper and decided by representation theory. Spin groups act on spin and real space separately, `[R_spin ‖ R_space]`; a state and the tensors measured in it are declared, and each claim is checked exactly: the irrep of a Brillouin-zone function by projection with the character table, a nodal line by restricting the function to it, a vanishing or allowed tensor component from the invariant subspace of the tensor under the group.

```weyl
model  d-wave altermagnet on the square lattice

units  ℏ = 1
given  Λ : square lattice (lattice constant a : length)
given  t, t_J : energy
given  𝒢 : spin group generated by [E ‖ mmm], [C₂⊥ ‖ C₄z], [𝒯_s C₂⊥ ‖ 𝒯_r], spin rotations about z
given  ρ : equilibrium state invariant under 𝒢
given  M : magnetization in ρ
given  σ_ij : charge conductivity, response of electric current to electric field in ρ
given  σˢ_ij : z-spin conductivity, response of z-spin current to electric field in ρ

define ε(k) ≔ − 2 t (cos(k_x a) + cos(k_y a))
define J(k) ≔ 2 t_J (cos(k_x a) − cos(k_y a))
define Δ(k) ≔ 2 J(k)

claim  Δ : B₁g of 4/mmm
claim  Δ(k) = 0  on  k_x = ± k_y
claim  M_z = 0
claim  σ_[xy] = 0
claim  σ_(xy) = 0
claim  σ_xy = 0
claim  σˢ_xx − σˢ_yy : allowed
```

Changing `B₁g` to `A₁g`, the nodal line to `k_x = 0`, or `M_z = 0` to `M_z : allowed` is rejected with `E0520` or `E0530`. Replacing `[C₂⊥ ‖ C₄z]` by `[E ‖ C₄z]` describes a ferromagnet, and both the moment and the $d$-wave spin conductivity claims flip.

The compiler derives these statements from a momentum-space Hamiltonian, or from a real-space hopping Hamiltonian through `fourier of H_r`: it extracts `one-particle dispersion of H`, verifies `H : Hermitian, invariant under 𝒢, conserves N and Sᶻ` and decides every selection rule (`examples/altermagnet_selection.weyl`):

```weyl
units  ℏ = 1
given  Λ : square lattice (lattice constant a : length)
given  c_{kσ} : fermion, k ∈ BZ(Λ), σ ∈ {↑, ↓}
given  t, t_J : energy
given  𝒢 : spin group generated by [E ‖ mmm], [C₂⊥ ‖ C₄z], [𝒯_s C₂⊥ ‖ 𝒯_r], spin rotations about z
given  ρ : equilibrium state of H invariant under 𝒢

define ε(k) ≔ − 2 t (cos(k_x a) + cos(k_y a))
define J(k) ≔   2 t_J (cos(k_x a) − cos(k_y a))
define H    ≔ Σ_k Σ_σ (ε(k) + σ J(k)) c†_{kσ} c_{kσ}

claim  H : Hermitian, invariant under 𝒢, conserves N and Sᶻ

define E_σ(k) ≔ one-particle dispersion of H
define Δ(k) ≔ E_↑(k) − E_↓(k)
define Mᶻ   ≔ Σ_k ⟨c†_{k↑} c_{k↑} − c†_{k↓} c_{k↓}⟩

claim  Δ(k) = 2 J(k)                      -- computed by the kernel, exact
claim  Δ : B₁g of 4/mmm
claim  Mᶻ = 0                             -- Selection rule: odd under [C₂⊥ ‖ C₄z], type Zero
```

Replacing `J(k)` by an $A_{1g}$ harmonic that breaks `[C₂⊥ ‖ C₄z]` or adding a spin-mixing term is rejected immediately with `E0520` / `E0320`. <Badge type="warning" text="Draft" /> For a general spin–orbit-coupled Rashba term, the planned diagnostic format is:

```bash
error[E0520]: term is not invariant under the declared symmetry 𝒢
   |  + α Σ_k (k_x σʸ − k_y σˣ)_{σσ′} c†_{kσ} c_{kσ′}
   |  k is a polar vector (𝒫-odd), σ is an axial vector (𝒫-even): the term is 𝒫-odd,
   |  but 𝒫 ∈ mmm ⊂ 𝒢; it also breaks spin rotations about z
```

### High-Level Physics Combinators

Weyl provides seven orthogonal, nestable combinators, each with a canonical microscopic expansion inspectable via `weylc explain --expand`:

```weyl
define TC ≔ gauge ℤ₂ in (paramagnet on vertices(Λ))        -- infers topological order D(ℤ₂)
define 𝒟  ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)            -- type checker derives 𝒟 ≅ D(ℤ₂)
define ∂  ≔ boundary terms of TC at ∂Λ condensing {1, e}   -- synthesizes rough boundary terms
claim  dual of (R + x S) under KW(∂Λ) = S + x R            -- Kramers–Wannier self-duality
```

Combinator expansion is hygienic. The binders that an expansion introduces (such as the vertex variable in the Gauss-law terms of `gauge ℤ₂`) are picked to avoid every user-declared name (`v` becomes `v1` when `v` is taken). So `gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J` elaborates cleanly even in a file that declares `given v : real number`.

### Core Derivations & SymTFT

`theory`, `rule`, `transform`, `derive` and `realize` write string-diagram calculi and symmetry topological field theories directly. In a term, `;` composes and `*` is the tensor product:

```weyl
theory Fibonacci {
    obj 1, tau
    gen v : tau * tau → tau

    rule bubble : adj(v) ; v ⇝ scale(phi_inv, id(tau)) @ exact

    derive derive_double_bubble from (adj(v) ; v) ; (adj(v) ; v) {
        saturate(bubble, limit = 16, nodes = 2000)
        extract(min_size)
    }
}
```

Write a rewrite rule inside its enclosing `theory` block or scope it explicitly with `in`, as in `rule unit in T : g ; id(A) ~> g @ exact`. Only declared generators take indices; a bound variable such as `f` in `fn (f : End(Q)) => f` cannot be indexed. `weylc run FILE --json` records every intermediate term, and Lean checks the diagram equalities under the declared rules. A condensation or duality that does not exist is reported as obstructed, and an obligation without a proof stays open. The full programs are `examples/core_fibonacci_derivation.weyl` and `examples/symtft_closed_loop.weyl`.

## Types as Physical Rules

Weyl models every physical quantity's type as a **base type × tuple of algebraic indices**. Multiplication acts homomorphically on indices (dimensions add, parities multiply, group representations tensor), while addition requires strict indices (dimensions, $\mathcal{P}/\mathcal{T}$ parity, polar/axial character) to match identically and joins mixable indices (grading, conserved charges, irreps):

$$\frac{\Gamma \vdash a : \tau\langle d, \pi, \rho \rangle \quad \Gamma \vdash b : \tau'\langle d', \pi', \rho' \rangle}{\Gamma \vdash a\,b : (\tau\tau')\langle d + d',\ \pi\pi',\ \rho \otimes \rho' \rangle}\;(\textsc{T-Idx-Mul})$$

$$\frac{\Gamma \vdash \langle f| : \rho_f^{*} \quad \Gamma \vdash O : \rho_O \quad \Gamma \vdash |i\rangle : \rho_i \quad \langle \chi_{\rho_f^{*}}\chi_{\rho_O}\chi_{\rho_i},\, \chi_{\mathbf{1}} \rangle_G = 0}{\Gamma \vdash \langle f | O | i \rangle : \mathrm{Zero}}\;(\textsc{T-Select})$$

| Physical Law | Type Mechanism | Static Decision Procedure | Diagnostic |
| --- | --- | --- | --- |
| Dimensions & natural units | Index: $\mathbb{Z}^k$ free abelian group (quotient) | Smith normal form linear solver | `E0510` |
| Statistics & graded commutation | Index: grading group $\Gamma$ & bicharacter $\epsilon$ | Bicharacter lookup & even-fermion check | `E0305` / `E0306` |
| Hermiticity, unitarity, projectors | Refinement: `Herm` / `Unitary` / `Projector` | Compositional rules (e.g., group average → projector) | `E0301` / `E0302` |
| Group irreps & selection rules | Restricted dependent: `Irrep(G)` & singleton `Zero` | Character-table inner product, $O(\text{conjugacy classes})$ | `E0520` / `E0530` |
| Topological boundary condensation | Refinement + dependent: `Lagrangian` | Fixed-point centralizer quotient space | `E0311` / `E0360` |

### Quantum Double Boundaries & Three-Tier `claim` Decision

For Kitaev's quantum double $D(G)$ with a gapped boundary specified by a subgroup $K \le G$ (`examples/quantum_double_boundary.weyl`), the syntax demonstrates both group-average projector inference and the boundary between finite `check` and universal `theorem`:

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
claim  A_v, A_v^K, T_l^K : projector                   -- inferred from unitary group average
given  𝒞 : topological order D(G)
claim  ∂Λ condenses 𝒜(K) : Lagrangian algebra of 𝒞

check  all claims for G = S₃, K ∈ subgroups(S₃)        -- Tier 2: exact finite-instance kernel
theorem for all G, K :  [A_v^K, T_l^K] = 0             -- Tier 3: falsify, then Lean 4
        falsify on G ∈ {ℤ₂, S₃, D₄}
```

To preserve decidability while supporting full mathematical expressiveness, every `claim` runs through a strict **three-tier decision pipeline** with zero silent acceptance. First, the type checker decides dimensions, parities, abelian charges, character-table selection rules (`Mᶻ = 0`), and compositional Hermiticity or projector refinements. Claims that require explicit algebraic evaluation pass to the deterministic kernel (`Exact` layer), which verifies concrete identities and finite instances such as `Δ(k) = 2 J(k)`, `check … for G = S₃`, and `H = H_explicit` exactly. Finally, universally quantified `for all` statements go to the Lean 4 sandbox, which first runs quick counterexample falsification (`falsify on …`) on small groups before exporting the proof obligation to Lean 4; if all three tiers fail, compilation reports an unproven diagnostic.

## Elaboration into HIR and Core Type System λ_Weyl

Surface syntax lowers into the core type system $\lambda_{\mathrm{Weyl}}$ via a two-stage frontend (for the full specification and implementation gaps, see [Type System](./type-theory)). In the first stage (`weyl-syntax`), a hand-written recursive-descent parser builds a lossless `rowan` concrete syntax tree (CST) that preserves all whitespace, comments, and source spans for LSP tooling and `weylc fmt`, leaving ambiguous superscripts and juxtapositions unresolved. In the second stage (`weyl-types` + `weyl-hir`), type-directed elaboration resolves names and scopes, maps physical vocabulary onto the internal first-order operator type `OpTy` (algebra, grade, anyon charge, Hermiticity class, symbolic support template, strict physical indices, and fermion parity) paired with the error grade `Err = Trunc × EpiKind`, and emits a typed `HirModule`.

In $\lambda_{\mathrm{Weyl}}$, types depend only on indices—never on terms—and there is no λ-abstraction or general dependent typing. Supports and grades are represented as offsets relative to a region-class representative and never mention the lattice size $L$, so the result of type checking is $L$-independent by construction:

```rust
// Actual core value types in weyl-types (general refinements {v:τ|φ} and Π α:κ.τ are not implemented)
enum Ty {
    Scalar(ScalarTy),                                    // Nat | Int | Real | Complex | Bool
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Zero,                                                // selection-rule or commutator zero type
    Ham(HamTy),                                          // Hamiltonian context: Op(OpTyId) | Model(Box<ModelTy>)
    Cov(CovTy),                                          // covariant context: Amplitude | LoopIntegral | IbpRelation
    State(StateTy),                                      // first-class state (refined by group, H, KMS, sector)
    States(StateTy),                                     // refinement set of states (e.g. moment_cone of H in sector S)
    Functional(FunctionalTy),                            // state functional: Correlator | Response
    Theory(TheoryTy),                                    // codomain of a theory morphism: Lattice | Conformal
}
struct Typed { ty: Ty, err: Err }                        // τ @ (I, E, m)
```

::: tip Run-Time Admissibility Check for High-Level Combinators
After combinators like `stack`, `couple`, `gauge`, and `dual` expand into microscopic HIR terms, `check_admissible` erases the synthesized `ModelTy` to `OpTy` and compares it with the expansion's type (checking Hermiticity, fermion parity, algebra, strict indices, and grade, not charge or support). Any mismatch triggers internal compiler error `E0001`.
:::

---
title: Type System & Core Calculus λ_Weyl
description: The precise position, signature, syntax, judgments, typing rules and error grades of λ_Weyl, with the implementation status of every item and the proof status of the metatheory.
group: PL & Formal Methods
subgroup: Type Systems
order: 13
---

This page defines Weyl's core type system $\lambda_{\mathrm{Weyl}}$ precisely. The rules are implemented in `weyl/crates/weyl-types` (rules and type representations) and `weyl/crates/weyl-hir` (the elaborator that calls the rules). Where the compiler checks less than a rule states, this page says so explicitly.

::: warning How to read this page
Unless marked otherwise, everything on this page is checked by the current compiler, and the text notes where the implementation is narrower than the rule. Parts of the calculus that the compiler does not yet implement carry a <Badge type="warning" text="Draft" /> badge. The metatheoretic statements of §8 are **conjectures**: none of them currently has a complete paper proof or has been machine-checked.
:::

## 1. Position

**Definition.** $\lambda_{\mathrm{Weyl}}$ is a **first-order** type system with **indexed types**, a small number of **decidable refinement classes**, and **error grades** attached to typing judgments. Its term language is an expression language for lattice operator algebras.

| Claim | Holds? | Reason |
| :--- | :--- | :--- |
| $\lambda_{\mathrm{Weyl}}$ is a (typed) λ-calculus | **No** | The term syntax has no λ-abstraction $\lambda x.\,e$, no first-class functions, no β-reduction. The "λ" in the name is only a naming convention. |
| $\lambda_{\mathrm{Weyl}}$ is a dependent type theory | **No** (only in a restricted sense) | Types depend on **indices** only, never on **terms**, and there is no definitional equality by term reduction. It belongs to the Dependent ML (Xi–Pfenning) family of indexed type systems. |
| Types can be polymorphic in indices ($\Pi\,\alpha{:}\kappa.\,\tau$) | In the spec, **not in the implementation** | All indices in the implementation are concrete. $L$-independence is not obtained via $\Pi$; it holds because $L$ never appears in a type (§5.6). |
| It is a graded monad | **Not strictly** | There are no `return` / `bind` terms; grades are just attached to the judgment $e \Rightarrow \tau \mathbin{@} \varepsilon$. "Graded typing judgment" is the accurate term. |
| It is a proof assistant | **No** | It cannot express arbitrary propositions; universally quantified statements are routed to Lean (§7). |
| The metatheorems are proven | **No** | See §8. |

Relation to existing systems:

| Source | Borrowed | Not borrowed |
| :--- | :--- | :--- |
| Kennedy's units-of-measure types | Dimensions as indices in the free abelian group $\mathbb{Z}^4$, compared on addition | Dimension variables and polymorphism (not implemented) |
| Dependent ML / ATS | Separation of an index layer from the term layer; constraints discharged by decision procedures | Index variables, $\Pi$, existentials (not implemented) |
| Refinement types (DML, Liquid Types) | $\{v : \tau \mid \varphi\}$ in the spec | The implementation has no general refinement types, only fixed "class" fields (Hermiticity, parities) |
| Graded effects (graded monads / coeffects) | Grades from an ordered algebraic structure, composed along the rules | Monadic term formers |
| Bidirectional typing | Synthesis ($\Rightarrow$) separated from checking ($\Leftarrow$) | The implementation only synthesizes; checking appears only at `claim`, as "synthesize, then compare" |

## 2. Signature $\Sigma$

The signature is a globally fixed context built from the `given` and `units` declarations and left implicit in the typing rules. It comprises four components. First, the lattice $\Lambda$ specifies the unit cell, sublattices (such as `d`, `h`, and `u`), topology (`Cylinder`, `Torus`, or `Plane`), and open-end terminations (`weyl-hir/src/lattice.rs`; square lattices and finite chains only). Second, the operator algebra families $\mathfrak{A}$ declare generators, their grades, and the commutation bicharacter $\epsilon : \Gamma \times \Gamma \to U(1)$ (the Pauli algebra with grading group $\mathbb{F}_2^{2n}$ is typed by its bicharacter; fermion, boson, Majorana, spin-$S$ and $\mathbb{Z}_N$ parafermion modes are typed by exact normal ordering, see §5.1 and §5.4). Third, the topological theory $\mathcal{C}$ supplies anyon labels and fusion rules (abelian theories in the type checker; non-abelian $D(G)$ through the gauge-model checks). Finally, the signature records the symmetry group $G$ together with natural-unit relations (`units ℏ = 1`, ...) (for operator types a symmetry group records only whether it contains spatial inversion / time reversal, plus generator names; spin groups written `[R_spin ‖ R_space]` are kept as explicit finite groups and used for selection rules, see [Spintronics](./spintronics)).

Signature well-formedness $\vdash \Sigma\ \mathsf{sig}$ (ε is a bicharacter, pentagon and hexagon equations hold, ...) has no single entry point in the implementation; it is spread across data validation in crates such as `weyl-topo`.

## 3. Syntax

### 3.1 Specified syntax

```text
index sorts  κ ::= Dim | Vec | Par | Grade(𝔄) | Charge(𝒞) | Rep(G) | Herm | Supp(Λ) | Val | FPar
indices      i ::= α | c | i · i | i⁻¹ | i ⊔ i | i ⊗ i | supp(i)
constraints  φ ::= i = i | i ≤ i | 1 ∉ i | φ ∧ φ | ∀α:κ. φ
grades       ε ::= (I, E, m)                       -- defined in §6

types        τ ::= Scalar[σ]
                 | Op_𝔄[γ; q; ρ; h; S; σ; f]
                 | State[q; ρ]
                 | Series_x⃗[v](τ)
                 | Zero
                 | {v : τ | φ}
                 | Π α:κ. τ
                 | Model[Λ; 𝔄; G; 𝒞@θ]              -- high-level constructs, §5.9

terms        e ::= x | n | c                       -- variable, integer, scalar constant
                 | g_s                             -- signature generator g at site s
                 | e e | e + e | e − e | c · e | e†
                 | [e, e] | [e, e]₊
                 | Σ_{s ∈ D} e | ∏_{s ∈ D} e        -- D a finite site domain
                 | ⟨ψ| e |ψ′⟩
                 | f(e, …, e)                      -- saturated application of a signature primitive (cos, exp, log, ...)
                 | expand_M(e; e; I) | estimate_M(e)
                 | Λα. e | e[i]                    -- index abstraction and index application

declarations d ::= units … | given x : τ | define x ≔ e | claim P | require … | expand … | estimate …
```

Here $\sigma = (d, v, t, p)$ are the **strict indices**: dimension $d \in \mathbb{Z}^4$ (exponents of energy, length, time, charge), $O(3)$ character $v \in \{\mathrm{Scalar}, \mathrm{Polar}, \mathrm{Axial}, \mathrm{PseudoScalar}\}$, and time-reversal / inversion parities $t$, $p$ (each $\mathrm{Even}$, $\mathrm{Odd}$ or unknown). $f \in \mathbb{Z}_2$ is the fermion parity.

Three remarks on the grammar. There is no function type $\tau \to \tau$: the term syntax has no introduction form for one (no λ-abstraction), so functions such as `cos` and `exp` are first-order primitives in $\Sigma$ that may only be applied saturated. Scalar multiplication is written $c \cdot e$. And although the operator type is often abbreviated to five components, $\mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S]$, the typing rules (strict indices in Add and the fermion-parity check in T-Ham) also rely on $\sigma$ and $f$, so both components are part of the type here.

### 3.2 Structural facts

Several structural consequences follow directly from the syntax, independently of any theorem. The language has **only two term-level binders**: $\Sigma_{s\in D}$ and $\prod_{s\in D}$ bind a site variable over a finite domain $D$, while $\Lambda\alpha$ binds an index variable (<Badge type="warning" text="Draft" />); nothing ever abstracts over a term variable. Consequently, there are **no higher-order functions, no β-reduction, and no recursion**—a `define` declaration merely names an expression. Furthermore, because only indices and never terms appear inside types, type equality reduces entirely to equality in the index theories and never requires evaluating terms.

### 3.3 Type representation in the implementation

The implementation covers a subset of the specified syntax. From `weyl-types/src/ty.rs`:

```rust
pub enum Ty {
    Scalar(ScalarTy),                                   // Nat | Int | Real | Complex | Bool
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Op(OpTyId),                                         // interned in TypeInterner
    Zero,
    Model(Box<ModelTy>),
}

pub struct OpTy {
    pub alg: AlgId,              // 𝔄
    pub grade: GradeSet,         // γ: Single(PauliGrade) | Mixed(SmallVec<PauliGrade>)
    pub charge: ChargeSet,       // q: formal sum of anyons, Single | Mixed
    pub herm: Herm,              // h: Herm | AntiHerm | Gen
    pub supp: SuppTemplate,      // S: region class + finite set of (cell offset, sublattice label)
    pub strict: StrictIndices,   // σ = (dim: [i8; 4], vector_kind, t_parity, p_parity)
    pub fermion_grade: Grade,    // f: Even | Odd
}

pub struct Typed { pub ty: Ty, pub err: Err }           // τ @ ε
```

Where the implementation is narrower than the rule:

| Component | Implementation status |
| :--- | :--- |
| Representation component $\rho$ | **Absent.** Symmetry information appears only as the parities and $O(3)$ character in $\sigma$; irreps in `Sel` are strings (§5.7) |
| $\mathrm{Scalar}[\sigma]$ | `Ty::Scalar` carries no $\sigma$; strict indices of scalars are tracked separately by the elaborator (`weyl-hir/src/elaborate/strict.rs`) |
| $\mathrm{State}[q; \rho]$ | **Absent** |
| Refinement types $\{v : \tau \mid \varphi\}$ | **Absent.** Refinements such as Hermiticity are fixed fields (e.g. `herm`) |
| $\Pi\,\alpha{:}\kappa.\,\tau$, $\Lambda\alpha.\,e$, $e[i]$ | **Absent.** There are no index variables |
| Index sorts `κ` | No uniform representation; each sort is a dedicated Rust type. The `enum Kind` in `ty.rs` (`Nat`, `Group`, `Lattice`, ...) is a namespace classification unused by the rules; do not confuse it with index sorts |

`TypeInterner` hash-conses `OpTy`, so comparing operator types is a single integer comparison.

## 4. Judgments

| Judgment | Reading | Implementation status |
| :--- | :--- | :--- |
| $\vdash \Sigma\ \mathsf{sig}$ | signature is well-formed | spread out (§2) |
| $\Delta \vdash i : \kappa$ | index $i$ has sort $\kappa$ | ensured by Rust types; no explicit judgment |
| $\Delta; \Phi \models \varphi$ | constraint $\varphi$ holds under assumptions $\Phi$ | no $\Delta$, $\Phi$; every constraint is closed and decided by direct computation |
| $\Delta; \Phi \vdash \tau <: \tau'$, $\varepsilon \sqsubseteq \varepsilon'$ | subtyping and grade order | $\sqsubseteq$ implemented (`Err::leq`); no general subtyping relation |
| $\Delta; \Phi; \Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ | synthesis | implemented: the `synth_*` functions |
| $\Delta; \Phi; \Gamma \vdash e \Leftarrow \tau \mathbin{@} \varepsilon$ | checking | only at `claim`, as synthesize-then-compare (the `check_*` functions) |
| $\Delta; \Phi; \Gamma \vdash P\ \mathsf{ok}$ | proposition holds | §7 |

$\Delta$ is the index-variable context, $\Phi$ the constraint assumptions, $\Gamma$ the term-variable context. In the implementation $\Delta = \Phi = \varnothing$; the rules below omit them.

## 5. Typing rules

Notation: $\oplus$ and $\circledast$ are addition and multiplication of grades, $\bot$ is Exact (§6). All rules are syntax-directed: each term form has exactly one synthesis rule.

### 5.1 Generators: Gen

$$\frac{(g : \mathrm{Gen}_{\mathfrak{A}}(\gamma_g, q_g, h_g, f_g)) \in \Sigma \qquad s \in \mathrm{Site}(\Lambda)}{\Gamma \vdash g_s \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_g@s;\ q_g@s;\ \rho_g;\ h_g;\ \{s\};\ \sigma_0;\ f_g] \mathbin{@} \bot}\;(\textsc{Gen})$$

$\sigma_0$ means dimensionless, $O(3)$ scalar, parities unknown.

In the implementation (`synth_gen` and `synth_fermion_gen`), Pauli generators $\sigma^{x,y,z}_s$ receive a single-site Pauli grade $\gamma$, $h = \mathrm{Herm}$, $f = \mathrm{Even}$, and charge $q$ from the signature. Fermion modes $c_s$ and $c^\dagger_s$, by contrast, receive the **identity grade** for $\gamma$, $h = \mathrm{Gen}$, and $f = \mathrm{Odd}$ (see §8.2 on fermion commutators for the consequence). Boson modes `a : boson` are even with $h = \mathrm{Gen}$, and Majorana modes `γ : Majorana` are odd with $h = \mathrm{Herm}$. Spin components `Sˣ`, `Sʸ`, `Sᶻ` of `S : spin-S` ($S \ge 1$) are even with $h = \mathrm{Herm}$, `S⁺`, `S⁻` even with $h = \mathrm{Gen}$, and parafermions `χ : ℤ_N parafermion` even with $h = \mathrm{Gen}$. The components `Sˣ`, `Sʸ`, `Sᶻ` of a field declared `spin-S`, including the Pauli components of a `spin-½` field, carry the strict indices of an axial, $\mathcal{T}$-odd vector component; `S⁺`, `S⁻` have no $\mathcal{T}$ parity: under a symmetry group containing time reversal, an operator with ladder components is compared with its exact image $\Theta X \Theta^{-1}$ in the normal form ($S^\pm \mapsto -S^\mp$, coefficients conjugated, $\mathcal{T}$-odd couplings change sign), and a different image, or one that cannot be computed within the budget, is `E0520`. For every expression built from such modes the elaborator also computes the exact normal-ordered polynomial in the graded tensor product of these algebras (CAR ⊗ CCR ⊗ SU(2) ⊗ parafermion, coefficients in $\mathbb{Q}(\zeta_{\mathrm{lcm}(N,4)})$), with symbolic real couplings kept as commuting indeterminates, and the `define` takes its Hermiticity class and parity from that normal form rather than from the grade.

### 5.2 Multiplication: Mul

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; q_1; \rho_1; h_1; S_1; \sigma_1; f_1] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; q_2; \rho_2; h_2; S_2; \sigma_2; f_2] \mathbin{@} \varepsilon_2}{\Gamma \vdash a\,b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1 \gamma_2;\ q_1 \otimes q_2;\ \rho_1 \otimes \rho_2;\ h_1 \star_{\epsilon(\gamma_1,\gamma_2)} h_2;\ S_1 \cup S_2;\ \sigma_1 \cdot \sigma_2;\ f_1 + f_2] \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Mul})$$

Here $\sigma_1 \cdot \sigma_2$ adds dimensions, multiplies $O(3)$ characters by the usual table, and multiplies parities when both are known (otherwise the result is unknown).

**The Hermiticity operation $\star_\epsilon$.** Let $a$ and $b$ be homogeneous with $ab = \epsilon\, ba$. When $\epsilon = \pm 1$, we have $\epsilon^{-1} = \epsilon$: if both factors are Hermitian ($a^\dagger = a$, $b^\dagger = b$) or both are anti-Hermitian ($a^\dagger = -a$, $b^\dagger = -b$), then $(ab)^\dagger = ba = \epsilon\, ab$, whereas if one is Hermitian and the other anti-Hermitian ($a^\dagger = a$, $b^\dagger = -b$), then $(ab)^\dagger = -ba = -\epsilon\, ab$.

This gives the table (`herm_product`):

| $h_1$ | $h_2$ | $\epsilon = +1$ | $\epsilon = -1$ | $\epsilon \notin \{\pm 1\}$ |
| :--- | :--- | :--- | :--- | :--- |
| `Herm` | `Herm` | `Herm` | `AntiHerm` | `Gen` |
| `Herm` | `AntiHerm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `Herm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `AntiHerm` | `Herm` | `AntiHerm` | `Gen` |
| either `Gen` | any | `Gen` | `Gen` | `Gen` |

The table presupposes that $ab = \epsilon\, ba$ holds **exactly** for the operators involved. Pauli words satisfy this. Canonical anticommutation (CAR) or commutation (CCR) relations on overlapping supports do not (swapping produces contraction terms), and neither do group qudits. For those algebras the spec computes Hermiticity from a normal form and falls back to `Gen`; **the implementation has no such fallback**, because the Pauli algebra is the only implemented algebra with non-trivial grades.

In the implementation (`synth_mul`), multiplying operators from different algebras ($\mathfrak{A}_1 \neq \mathfrak{A}_2$) is rejected with `E0101`. When either $\gamma_1$ or $\gamma_2$ is `Mixed` (an inhomogeneous sum), the resulting grade is the set of pairwise products, and $h$ is taken from the table above only if all pairwise bicharacters $\epsilon$ agree, falling back to `Gen` otherwise. For charges, two `Single` charges are fused position-wise by **bitwise XOR** (`fuse_z2`), which is valid only for theories whose fusion group is $\mathbb{Z}_2^k$ with bitwise-encoded labels such as $D(\mathbb{Z}_2)$ (see §8.2 on charge fusion for other theories), while if either side is `Mixed` their union is taken. Finally, $\circledast$ is always invoked with valuation $0$ for both factors, so by §6 error-grade multiplication degenerates to $\oplus$.

### 5.3 Addition (Add) and scaling (Scale)

$$\frac{\Gamma \vdash a \Rightarrow \tau_1 \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \tau_2 \mathbin{@} \varepsilon_2 \qquad \sigma(\tau_1) \equiv_U \sigma(\tau_2)}{\Gamma \vdash a + b \Rightarrow \tau_1 \sqcup \tau_2 \mathbin{@} \varepsilon_1 \oplus \varepsilon_2}\;(\textsc{Add})$$

**Equivalence of strict indices $\equiv_U$** (`check_strict_add`). Let $U \subseteq \mathbb{Z}^4$ be the sublattice generated by the `units` declarations; `units ℏ = 1`, for example, adds $(1, 0, 1, 0)$. Addition requires that $d_1 - d_2 \in U$ (decided via integer Hermite normal form, failing with `E0510`), that the $O(3)$ characters match ($v_1 = v_2$, failing with `E0521`), and that $t_1 = t_2$ whenever both time-reversal parities are known and likewise $p_1 = p_2$ for spatial-inversion parities (failing with `E0520`).

**Merging the mixable indices, $\tau_1 \sqcup \tau_2$:**

| Component | Merge |
| :--- | :--- |
| $\gamma$, $q$ | union (may become `Mixed`) |
| $S$ | union |
| $h$ | kept if $h_1 = h_2$, otherwise `Gen`. So `AntiHerm + AntiHerm` stays `AntiHerm` |
| $f$ | kept if $f_1 = f_2$, otherwise `Odd`, meaning "may contain an odd part". A sound over-approximation for the evenness check, but lossy |
| $t$, $p$ | kept if both known and equal, otherwise unknown |

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Op}[\ldots; h; \ldots; (d, v, t, p); f] \mathbin{@} \varepsilon \qquad c : \mathrm{cls} \in \{\mathbb{R},\ i\mathbb{R},\ \mathbb{C}\}}{\Gamma \vdash c \cdot e \Rightarrow \mathrm{Op}[\ldots; h'; \ldots; (d, v, t', p); f] \mathbin{@} \varepsilon_c \circledast \varepsilon}\;(\textsc{Scale})$$

| Class of $c$ | $h'$ | $t'$ |
| :--- | :--- | :--- |
| real | $h$ | $t$ |
| purely imaginary | flipped (`Herm` ↔ `AntiHerm`, `Gen` unchanged) | flipped |
| general complex | `Gen` | unknown |

### 5.4 Commutators: Comm

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; \ldots] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; \ldots] \mathbin{@} \varepsilon_2 \qquad \epsilon(\gamma_1, \gamma_2) = +1}{\Gamma \vdash [a, b] \Rightarrow \mathrm{Zero} \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Comm-Zero})$$

The rule for the anticommutator $[a, b]_+$ is the same with the condition $\epsilon = -1$.

In the implementation (`synth_comm`), `Mixed` grades yield `Zero` only when every pair of constituent grades satisfies the commutation condition—a sufficient, not necessary, check. Whenever `Zero` cannot be derived, the rule assigns the type of $a\,b$ (the conclusion of Mul), which is exact for homogeneous grades because $\epsilon = -1$ implies $[a, b] = 2ab$. A claim `[a, b] = n` or `[a, b]₊ = n` between fermion, boson, Majorana, spin-$S$ or parafermion expressions is not decided by this rule at all: the bracket is normal-ordered with the defining relations of the algebras and compared with the claimed right-hand side (`E0340` on a mismatch).

### 5.5 Hamiltonian claims: T-Ham

`claim H : Hermitian, local` is checked by `check_hermitian_local`:

$$\frac{\Gamma \vdash H \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; \sigma; f] \mathbin{@} \varepsilon \qquad h = \mathrm{Herm} \qquad f = \mathrm{Even} \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathtt{claim}\ H : \mathrm{Hermitian, local}\ \ \mathsf{ok}}\;(\textsc{T-Ham})$$

The three premises correspond to `E0301`, `E0305` and `E0303`. $\mathrm{diam}(S)$ is the maximal Manhattan distance between cell offsets in the support template.

The rule gives a **sufficient condition** only: Hermiticity synthesis loses information (e.g. the `Gen` fallback in Add), so some physically Hermitian Hamiltonians are rejected.

### 5.6 Finite sums (Sum) and $L$-independence

The rule as stated; what the compiler does differently follows it:

$$\frac{D = \bigsqcup_{c \in \mathcal{C}} D_c \qquad \forall c \in \mathcal{C}.\ \ \Gamma,\ s : D_c \vdash e \Rightarrow \tau_c \mathbin{@} \varepsilon_c}{\Gamma \vdash \sum_{s \in D} e \Rightarrow \bigsqcup_c \tau_c \mathbin{@} \bigoplus_c \varepsilon_c}\;(\textsc{Sum})$$

$\mathcal{C}$ is the set of translation-equivalent **region classes**; each class is typed once, on a symbolic representative.

In the implementation, region classes are constructed in `lattice.rs`: along an open direction, every row closer than $R_{\max}$ to an open end forms its own class, while all remaining rows collapse into `BULK`, giving a reference strip of height $\max(2R_{\max} + 1, 3)$. However, the generic Sum rule does **not** type each region class separately; instead, $\sum_{s\in D} e$ simply takes the type of $e$ on the representative, and region classes are consulted only by boundary checks (`bdy.rs`, for conserved quantities and boundary condensation) and by lowering. Meanwhile, $\prod$ is hard-coded for just two domains—the square-lattice star $\{l \ni v\}$ and the plaquette boundary $\{l \in \partial p\}$—by folding over their four edges with `synth_gen` and `synth_mul`.

**What $L$-independence means precisely.** Supports $S$ and grades $\gamma$ are stored as "cell offset relative to the representative + sublattice label". They never contain absolute coordinates or $L$, so "the result of type checking does not depend on $L$" holds by construction. The statement "a program that type-checks is semantically correct for all $L \ge L_0$" is Conjecture 1 and is **unproven**.

### 5.7 Selection rules: Sel

Specification:

$$\frac{\Gamma \vdash \psi \Rightarrow \mathrm{State}[q_1; \rho_1] \quad \Gamma \vdash O \Rightarrow \mathrm{Op}[\gamma; q; \rho; \ldots] \quad \Gamma \vdash \psi' \Rightarrow \mathrm{State}[q_2; \rho_2] \quad 1 \notin \bar\rho_1 \otimes \rho \otimes \rho_2 \ \lor\ q_1 \neq q \otimes q_2}{\Gamma \vdash \langle \psi | O | \psi' \rangle \Rightarrow \mathrm{Zero} \mathbin{@} \bot}\;(\textsc{Sel})$$

`Sel` is the only introduction rule for a scalar `Zero` (`Comm-Zero` concerns operators). Division and `log` reject arguments of type `Zero` (`E0530`).

The implementation (`synth_select_expectation` and `synth_select_braket`) does **not** implement this rule: there is no $\mathrm{State}$ type and no computation in the representation ring $R(G)$. Instead, an expectation value $\langle O \rangle$ is typed `Zero` whenever $O$ carries a non-trivial charge, has a non-trivial irrep, is $\mathcal{P}$-odd (or `Polar` / `PseudoScalar`) under a symmetry group containing spatial inversion, or is $\mathcal{T}$-odd under a symmetry group containing time reversal. Irreps are represented merely as **strings**, with only `"1"`, `"A1"`, and `"A1g"` recognised as trivial.

### 5.8 Perturbative expansion (Expand) and extrapolation (Est)

Specification:

$$\frac{\Gamma \vdash H_0 \Leftarrow \{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid \mathrm{Pcut}(v)\} \mathbin{@} \bot \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad \mathrm{val}_{\vec{x}}(V) \ge 1}{\Gamma \vdash \mathrm{expand}_{\mathrm{pCUT}}(H_0; V; I) \Rightarrow \mathrm{Series}_{\vec{x}}[0](\{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid [v, Q] = 0\}) \mathbin{@} \varepsilon \oplus (I, \varnothing, \mathrm{Exact})}\;(\textsc{Expand})$$

$\mathrm{Pcut}(v)$ means: the terms of $H_0$ commute pairwise, square to $1$, and have integer coefficients (so the spectrum is equidistant).

In the implementation, `check_pcut` verifies integer coefficients (`E0412`) via an elaborator flag recording whether the coupling was declared `positive integer`, and checks pairwise commutation (`E0413`) using the Pauli bicharacter. It does **not** separately check that terms square to $1$, since that holds automatically for Hermitian Pauli words. Moreover, because the implementation lacks refinement types, the quasi-particle conservation refinement $[v, Q] = 0$ in the conclusion is **not recorded in the type**.

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Series}_{x}[v](\mathrm{Scalar}[\sigma]) \mathbin{@} (I, E, m)}{\Gamma \vdash \mathrm{estimate}_M(e) \Rightarrow \mathrm{Scalar}[\sigma'] \mathbin{@} (0,\ E \cup \{M\},\ m \vee m_M)}\;(\textsc{Est})$$

`Est` is the only rule that clears the truncation component and introduces an epistemic source. That makes "an extrapolated value is no longer a theorem" visible in the type.

Implementation (`elaborate_estimate`): the result is `Scalar(Real)`. Its source set is $E \cup \{\mathrm{PadeSpread}(M)\}$: the source series' epistemic component is joined with the new Padé source rather than overwritten, so chained extrapolations keep their upstream sources. Only the extrapolated variable is projected out of the truncation ideal (`Trunc::extrapolate_var`). For a multivariate series, truncation in the remaining variables survives, so the first component is $0$ only in the one-variable case.

**Exact equality: ClaimEq.** `claim a = b` requires both sides to have grade $\bot$, otherwise `E0330`. Operator equalities are deferred to the normal-form stage (`weyl-canonical`). Comparisons with error must be written `≈ … within k`.

### 5.9 High-level constructs and admissibility

The spec defines constructs such as `stack`, `couple`, `gauge` and `dual` as **derived forms**: each construct $k(\ldots)$ has an expansion $\lfloor k(\ldots) \rfloor$, which is a core term. Their typing rules are **admissible rules** and derive no new judgments. The spec also stipulates $\mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C}@\theta] <: \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; \ldots]$, with the topological-order index valid only at the parameter point $\theta$.

$$\frac{\Gamma \vdash M_1 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1; G_1; \mathcal{C}_1 @ \theta_1] \qquad \Gamma \vdash M_2 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_2; G_2; \mathcal{C}_2 @ \theta_2]}{\Gamma \vdash \mathrm{stack}(M_1, M_2) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1 \hat{\otimes} \mathfrak{A}_2; G_1 \times G_2; \mathcal{C}_1 \boxtimes \mathcal{C}_2 @ (\theta_1, \theta_2)]}\;(\textsc{Stack})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad K = \mathrm{Stab}_G(V) \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathrm{couple}(M; V) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; K; \mathcal{C} @ (\theta, V = 0)] \mathbin{@} \varepsilon}\;(\textsc{Couple})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad N \trianglelefteq G\ \text{on-site} \qquad [\omega_M]\big|_N = 1 \in H^{d+1}(N, U(1))}{\Gamma \vdash \mathrm{gauge}_N(M) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A} \otimes \mathrm{Qudit}\langle N \rangle_{\mathrm{edges}}; G/N \times \widehat{N}^{(d-2)}; (\mathcal{C} /\!/ N) @ \theta]}\;(\textsc{Gauge})$$

Implementation (`combinators.rs`, `expand_model.rs`): `rule_stack`, `rule_couple`, `rule_gauge` and `rule_dual` are implemented for the abelian case. Admissibility is **not proven; it is checked on every run**: `check_admissible` erases the construct's type to an `OpTy`, compares it with the type of the expansion, and reports internal error `E0001` on mismatch. The compared components are $h$, $f$, $\mathfrak{A}$, $\sigma$ and $\gamma$; **$q$ and $S$ are not compared.**

## 6. Error grades

**Definition.** The set of grades is

$$\mathbb{E} = \mathcal{I} \times \mathcal{P}_{\mathrm{fin}}(\mathrm{Src}) \times \mathcal{M},$$

where $\mathcal{I}$ consists of monomial ideals (truncation remainders) over a fixed variable set $\vec{x}$, represented uniquely by their Dickson basis—the antichain of minimal generators (`Trunc`). The set $\mathrm{Src}$ holds epistemic source tags (`EpiSource`), drawn from `PadeSpread`, `TruncationAt`, `MonteCarlo`, `NeuralPotential`, `ScalingLimit`, and `External`. Finally, $\mathcal{M}$ tracks the propagation method (`EpiMethod`), totally ordered as $\mathrm{Exact} < \mathrm{JointEnsemble} < \mathrm{LinearizedDelta} < \mathrm{ConservativeBound}$; a grade is therefore a triple, not the pair $(I, E)$ that the informal notation suggests.

At the core value-type level, `weyl-types` nests `Op` and `Model` inside the Hamiltonian context `Ty::Ham(HamTy)` so that `Scalar`, `Series`, and `Zero` sit as cross-context top-level types alongside the covariant context `Ty::Cov(CovTy)`, first-class states and state refinements `Ty::State(StateTy)` / `Ty::States(StateTy)` (with subtyping via `StateTy::refines`), state functionals `Ty::Functional(FunctionalTy)`, and theory-morphism codomains `Ty::Theory(TheoryTy)`. Strict indices now use a signature-registered open index table (`IndexRegistry`) with generalized dimensions $\mathbb{Z}^k \oplus \mathbb{Q}\cdot\varepsilon$ (`RatExp`). Theory morphisms (`Fourier`, `Gauge`, `Dual`, `SchriefferWolff`, `ScalingLimit`) propagate input grades through a uniform `TheoryMorphism::error_contract`, with unproved `scaling_limit` adding `Epi{ScalingLimit}`.

**Order and operations** (`err.rs`):

$$(I, E, m) \sqsubseteq (J, F, n) \iff I \subseteq J \ \wedge\ E \subseteq F \ \wedge\ m \le n$$

$$(I, E, m) \oplus (J, F, n) = \big(I + J,\ E \cup F,\ \mu\big), \qquad \mu = \begin{cases} \mathrm{Exact} & E \cup F = \varnothing \\ \max(m, n) & \text{otherwise} \end{cases}$$

$$(I, E, m) \circledast_{v_a, v_b} (J, F, n) = \big(I \cdot \langle \vec{x}^{v_b} \rangle + J \cdot \langle \vec{x}^{v_a} \rangle + I J,\ E \cup F,\ \mu\big)$$

where $v_a$ and $v_b$ are the factors' valuation lower bounds and $\bot = (0, \varnothing, \mathrm{Exact})$. Convention: if a factor is an exact zero (grade $\bot$ and value identically $0$), the product has grade $\bot$.

**Properties that can be checked directly.** The ideal component $(\mathcal{I}, \subseteq)$ forms a distributive lattice with join $I + J$ and meet $I \cap J$; unit tests (`trunc_monomial_ideal_lattice_axioms`) exercise commutativity, associativity, absorption, and distributivity, though as tests rather than formal proofs of these standard facts. On the full grade set, $\oplus$ is the join of $\sqsubseteq$ with identity element $\bot$, and both $\oplus$ and $\circledast$ are monotone in $\sqsubseteq$ because ideal sum and product are monotone under inclusion and $\cup$ and $\max$ are likewise monotone. Notably, whenever $v_a = v_b = 0$, the ideal $\langle \vec{x}^0 \rangle = \langle 1 \rangle$ is the whole ring and $IJ \subseteq I$, so the truncation part of $\circledast$ collapses to $I + J$ and multiplication degenerates to $\oplus$.

**$\circledast$ depends on valuations, which distinguishes this system from ordinary graded effects:** grade composition is parameterised by the type index $v$ (`Series[v]`). In the current implementation, however, `synth_mul`, `synth_scale` and the elaborator always pass valuation $0$, so as just noted **multiplication currently propagates truncation exactly like $\oplus$**. That errs on the safe side but is coarser than the spec.

Numeric epistemic data (variances, ensemble samples) is not part of the type. It travels only at run time (`RuntimeUncertainty`) and takes no part in type interning or hashing.

## 7. Three levels of deciding propositions

$\lambda_{\mathrm{Weyl}}$ strictly separates types (which can only express constraints $\varphi$) from propositions $P$ (arbitrary statements written in `claim`). Deciding $\Gamma \vdash P\ \mathsf{ok}$ proceeds through three levels in order. At the first level, `weyl-types` directly discharges type-level constraints: Hermiticity class, fermion parity, locality, strict indices, pCUT preconditions, `E0330` / `E0331` grade checks, and bounded enumeration of Lagrangian subgroups for abelian theories. At the second level, exact closed equalities and finite instances are decided without theorem proving—quantifier-free operator equalities by `weyl-canonical` normal forms, and statements over finite groups by direct enumeration. At the third level, universally quantified propositions containing `for all` are lowered by `weyl-lean` into Lean 4 proof obligations and certified by the Lean kernel (see [Lean Theorem Proving](./lean-proving)).

Each level answers within its own scope. A level-1 diagnostic such as `E0301` says the property does not follow from the synthesized types (for example, Hermiticity is `Gen` after Add); it is not a counterexample. Level 2 is exact on the instances a claim names, and level 3 covers every instance of a theorem.

What level 3 proves are statements about **physical objects**, such as group cohomology or ribbon operator identities, **not** statements about the type system itself.

## 8. Metatheory

### 8.1 Statements and status

**Denotation.** Write $\llbracket \tau \rrbracket_L$ for the denotation of a type on a lattice of size $L$. For an operator type, $\llbracket \mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S; \sigma; f] \rrbracket_L$ denotes the set of elements of $\mathfrak{A}(\Lambda_L)$ whose grade lies in $\gamma$, whose charge lies in $q$, that transform as $\rho$, belong to Hermiticity class $h$, have support inside the translates of $S$, carry strict indices $\sigma$, and have fermion parity $f$. For a graded type, $\llbracket \tau \mathbin{@} (I, E, m) \rrbracket_L$ denotes the set of pairs of (true value, computed value) whose difference lies in the formal-series ideal generated by $I$ and whose computed value depends only on the epistemic sources in $E$.

Under this denotation the calculus is designed to satisfy the statements below. They are design goals with proof sketches, not completed proofs, and this page calls them **conjectures**.

| No. | Statement | Status | Existing evidence |
| :--- | :--- | :--- | :--- |
| Conjecture 1 (soundness, uniform in $L$) | If $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ and environment $\eta$ satisfies $\Gamma$, then there is an $L_0$ depending only on the program such that $\llbracket e \rrbracket_{\eta, L} \in \llbracket \tau \mathbin{@} \varepsilon \rrbracket_L$ for all $L \ge L_0$ | **Unproven**, and the current implementation **is known to violate it** (§8.2) | Unit tests, e.g. $\sigma^x \sigma^z$ typed anti-Hermitian |
| Conjecture 2 (preservation under rewriting) | If $e \mapsto e'$ is one kernel rewrite step and $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$, then $\Gamma \vdash e' \Leftarrow \tau \mathbin{@} \varepsilon$ | **Unproven** | The e-graph checker verifies, for **every** rewrite at run time, that the normal-form difference is zero, and re-checks type tags ([E-Graph Rewriting](./egraph-rewriting)). A run-time check, not a theorem |
| Conjecture 3 (totality) | Evaluating a well-typed closed program yields a graded value or stops at an explicit run-time gate | **Unproven**, though by the structural facts of §3.2 a proof should be routine | — |
| Conjecture 4 (decidability and complexity) | Type checking is decidable, polynomial in program size and independent of $L$; principal types exist for some fragments | **Decidability** holds for the implementation: each rule is a finite computation with no fixpoint iteration. **The polynomial bound is unproven.** Principal types are moot in the implementation, which has no index variables | — |
| Conjecture 5 (Exact non-interference) | If $\Gamma \vdash e \Rightarrow \tau \mathbin{@} (I, \varnothing, \mathrm{Exact})$, the value of $e$ depends on no epistemic source | **Proven in Lean for a core fragment**: `WeylLib.Metatheory.exact_noninterference` covers exact constants, epistemic inputs, $+$, $\times$, $\div$ and `Est`. For the full judgement it is **unproven**. | `epiOf e = [] → eval o₁ e = eval o₂ e` |
| Conjecture 6 (admissibility) | The type of a high-level construct equals the erasure of its expansion's type | **Unproven**; partially checked at run time (§5.9) | `check_admissible` |

**State of Lean formalization.** `weyl/lean/WeylLib/Metatheory.lean` (no `sorry`, no `native_decide`, standard axioms only) proves three statements about **simplified models** of individual rules. These are proofs about re-statements of the rules, not about the full typing judgement, and nothing mechanically ties them to the Rust code:

1. `exact_noninterference`, the Conjecture 5 fragment. Expressions are `CoreExpr` (integer constants, epistemic inputs, `add`/`mul`/`div`, `est`), the synthesized source list is `epiOf`, and an oracle maps each source to a value. If `epiOf e = []`, then `eval` gives the same result under any two oracles. `est s e` records `s :: epiOf e`, which mirrors the $E \cup \{M\}$ fix above.
2. `no_parity_laundering` and `complex_scale_breaks_t_invariance`. These cover the parity table of `check_strict_add`. Adding `even` to an unannotated (`none`) operator cannot launder the result into `none` and so let a later `odd` through. Scaling by a general complex scalar yields `mixed`, which a $\mathcal{T}$-invariant symmetry rejects.
3. `herm_mul_sound`, for the Hermiticity table of T-Mul (`herm_product`). If $A^\dagger = s_1 A$, $B^\dagger = s_2 B$ and $AB = \epsilon BA$, the table's result has sign $s_1 s_2 \epsilon$.

The algebraic laws of the index theories, the Pauli fragment of Conjecture 1 and Sel are still **planned**. The other `WeylLib` files (`Boundary`, `DoubleCoset`, `Duality`, `Gauge`, `Modular`, `Ribbon`/`RibbonDefs`, `Scaling`, `Twisted`, `Topo`) contain lemmas about physical models and scaling limits, plus abstract carriers for theorem parameters.

### 8.2 Known deviations in the current implementation

The two earlier soundness gaps on fermion commutators (mode generators are no longer typed `Zero` via the Pauli bicharacter) and abelian charge fusion (`synth_mul` now uses theory-aware `ChargeSet::fuse_pairwise` instead of bitwise XOR) have been fixed and pinned by regression tests. The `Est` source-dropping deviation has also been fixed: sources are now joined as $E \cup \{M\}$ (§5.8). Two deviations remain, one in selection rules and one in admissibility. First, general irrep selection rules still have a string-comparison path (§5.7); spin-group tensors and $k$-space harmonics are computed exactly from character tables and group averages. Second, the run-time admissibility check in §5.9 compares only $h$, $f$, $\mathfrak{A}$, $\sigma$ and $\gamma$, and omits both $q$ and $S$.

### 8.3 Properties not claimed

The type system deliberately makes no claim to completeness: some physically valid programs are rejected, for instance when Hermiticity degrades to `Gen` under Add. Nor does it guarantee phase correctness away from the declared fixed point $\theta$, since topological order and condensation types hold only at $\theta$ and are not inherited under perturbations. Likewise, a remainder $+\,O(x^n)$ is strictly a statement about formal power series and says nothing about analytic convergence. Finally, the type system does not vouch for the numerical accuracy of epistemic uncertainty estimates; the type guarantees only that epistemic sources are recorded faithfully, not that the magnitude of $\sigma$ is trustworthy.

## 9. Worked derivation

Consider the toric-code boundary perturbation $V = -x \sum_i \sigma^x_{d_i} \sigma^z_{d_i}$. By Gen, both $\sigma^x_{d_i}$ and $\sigma^z_{d_i}$ are typed as `Herm` with support $\{d_i\}$. Their Pauli grades at $d_i$ are $X$ and $Z$, whose symplectic product is $1$, yielding $\epsilon = -1$; Mul and its Hermiticity table therefore produce $\mathrm{Herm} \star_{-1} \mathrm{Herm} = \mathrm{AntiHerm}$. Scaling by the real coefficient $-x$ under Scale leaves $h$ as `AntiHerm`, and Sum propagates that summand type to the sum. When Add combines this perturbation with the remaining terms of $H$, the resulting Hermiticity class becomes `Gen` if the other terms differ in $h$ or remains `AntiHerm` if they are also `AntiHerm`—in either case, not `Herm`. Consequently, `claim H : Hermitian, local` fails the T-Ham premise $h = \mathrm{Herm}$ and emits `E0301`:

```text
error[E0301]: `H` is claimed Hermitian but inferred as anti-Hermitian
   = reasoning (T-Ham): hermiticity synthesis yielded `anti-Hermitian`
     (note: product of anticommuting Hermitian generators is anti-Hermitian under T-Mul)
   = help: ensure every term is Hermitian (e.g. multiply anticommuting Pauli products by i
           or replace σˣ σᶻ with -i σʸ)
```

The generator, multiplication, and T-Ham steps of this derivation correspond directly to the `weyl-types` unit test `type_rules_hermiticity_and_pcut_diagnostics`.

## 10. Diagnostic catalogue

| Code | Rule | Meaning |
| :--- | :--- | :--- |
| `E0101` | Mul, Add, Comm, T-Ham | operand is not an operator, or algebras differ |
| `E0201` | affine index reduction | index crosses an open boundary, or a template overlaps itself |
| `E0301` | T-Ham | claimed Hermitian, but the synthesized class is not `Herm` |
| `E0303` | T-Ham | support diameter exceeds $R_{\max}$ |
| `E0305` | T-Ham | contains a fermion-parity-odd term, or a term of nonzero (or undecidable) $\mathbb{Z}_N$ parafermion charge |
| `E0330` | ClaimEq | a non-Exact value appears in an exact equality |
| `E0331` | `require` | truncation order insufficient, or the required epistemic component is missing |
| `E0412` | T-Pcut | non-integer coefficient; equidistant spectrum not guaranteed |
| `E0413` | T-Pcut | terms of $H_0$ do not commute pairwise |
| `E0510` | Add, primitives | dimension mismatch (modulo `units` relations) |
| `E0520` | Add, T-Sym | $\mathcal{T}$ / $\mathcal{P}$ parity mismatch, or a term breaks a declared symmetry |
| `E0521` | Add, primitives | $O(3)$ character mismatch (polar vs axial, etc.) |
| `E0530` | division, `log` | argument has type `Zero` |
| `E0001` | admissibility check | internal error: a high-level construct's type disagrees with its expansion |

The complexity figures below for each checking stage are **design estimates**: neither proven nor systematically measured.

---
title: Type System & Core Calculus λ_Weyl
description: Position, signature, syntax, typing rules and error grades of λ_Weyl, where the compiler checks less than a rule states, and the metatheory proven in Lean.
group: PL & Formal Methods
subgroup: Type Systems
order: 13
---

This page defines Weyl's core type system $\lambda_{\mathrm{Weyl}}$. The rules are implemented in `weyl/crates/weyl-types` (rules and type representations) and `weyl/crates/weyl-hir` (the elaborator that calls them). Where the compiler checks less than a rule states, the rule says so. Parts of the calculus the compiler does not implement carry a <Badge type="warning" text="Draft" /> badge.

## 1. Position

$\lambda_{\mathrm{Weyl}}$ is a **first-order** type system with **indexed types**, a few **decidable refinement classes**, and **error grades** attached to typing judgments. Its terms are expressions in lattice operator algebras.

| Claim | Holds? | Reason |
| :--- | :--- | :--- |
| It is a typed λ-calculus | No | There is no λ-abstraction, no first-class function and no β-reduction; "λ" is only a name. |
| It is a dependent type theory | Only in the Dependent ML sense | Types depend on indices, never on terms, and there is no definitional equality by reduction. |
| It is a graded monad | No | There are no `return` / `bind` terms; grades are attached to the judgment $e \Rightarrow \tau \mathbin{@} \varepsilon$. |
| It is a proof assistant | No | Universally quantified statements are sent to Lean (§7). |

It borrows dimensions as indices in $\mathbb{Z}^4$ from Kennedy's units of measure, the separation of an index layer from terms from Dependent ML, and synthesis versus checking from bidirectional typing. The implementation has no index variables, no general refinement types and no checking mode beyond "synthesize, then compare" at `claim`.

## 2. Signature $\Sigma$

The signature is the fixed context built from `given` and `units` declarations; the rules leave it implicit. It holds:

- the lattice $\Lambda$: unit cell, sublattices (`d`, `h`, `u`, …), topology (`Cylinder`, `Torus`, `Plane`) and open-end terminations (`weyl-hir/src/lattice.rs`);
- the operator algebras $\mathfrak{A}$: generators, grades and the commutation bicharacter $\epsilon : \Gamma \times \Gamma \to U(1)$. Pauli words are typed by the bicharacter on $\mathbb{F}_2^{2n}$; fermion, boson, Majorana, spin-$S$ and $\mathbb{Z}_N$ parafermion modes by exact normal ordering (§5.1, §5.4);
- the topological theory $\mathcal{C}$: anyon labels and fusion rules;
- the symmetry group $G$ and natural-unit relations (`units ℏ = 1`, …). Spin groups `[R_spin ‖ R_space]` are explicit finite groups ([Spintronics](./spintronics)).

Well-formedness of $\Sigma$ (ε is a bicharacter, pentagon and hexagon equations hold, …) is checked by data validation in crates such as `weyl-topo`, not by a single judgment.

## 3. Syntax

### 3.1 Specified syntax

```text
index sorts  κ ::= Dim | Vec | Par | Grade(𝔄) | Charge(𝒞) | Rep(G) | Herm | Supp(Λ) | Val | FPar
indices      i ::= α | c | i · i | i⁻¹ | i ⊔ i | i ⊗ i | supp(i)
constraints  φ ::= i = i | i ≤ i | 1 ∉ i | φ ∧ φ | ∀α:κ. φ
grades       ε ::= (I, E, m)                       -- §6

types        τ ::= Scalar[σ]
                 | Op_𝔄[γ; q; ρ; h; S; σ; f]
                 | State[q; ρ]
                 | Series_x⃗[v](τ)
                 | Zero
                 | {v : τ | φ}
                 | Π α:κ. τ
                 | Model[Λ; 𝔄; G; 𝒞@θ]              -- §5.9

terms        e ::= x | n | c
                 | g_s                             -- generator g at site s
                 | e e | e + e | e − e | c · e | e†
                 | [e, e] | [e, e]₊
                 | Σ_{s ∈ D} e | ∏_{s ∈ D} e        -- D a finite site domain
                 | ⟨ψ| e |ψ′⟩
                 | f(e, …, e)                      -- saturated primitive (cos, exp, log, …)
                 | expand_M(e; e; I) | estimate_M(e)
                 | Λα. e | e[i]

declarations d ::= units … | given x : τ | define x ≔ e | claim P | require … | expand … | estimate …
```

$\sigma = (d, v, t, p)$ are the **strict indices**: dimension $d \in \mathbb{Z}^4$ (energy, length, time, charge), $O(3)$ character $v \in \{\mathrm{Scalar}, \mathrm{Polar}, \mathrm{Axial}, \mathrm{PseudoScalar}\}$, and time-reversal and inversion parities $t$, $p$ (`Even`, `Odd` or unknown). $f \in \mathbb{Z}_2$ is the fermion parity.

There is no function type: `cos` and `exp` are first-order primitives applied saturated. The only binders are $\Sigma_{s\in D}$ and $\prod_{s\in D}$ over finite site domains, and $\Lambda\alpha$ over indices (<Badge type="warning" text="Draft" />). So there is no recursion, `define` only names an expression, and type equality is equality of indices, never evaluation of terms.

### 3.2 Representation in the implementation

From `weyl-types/src/ty.rs` and `reps.rs`, simplified:

```rust
pub enum Ty {
    Scalar(ScalarTy),
    Series { base: ScalarTy, vars: VarSet, val: Valuation },
    Zero(ZeroOf),
    Ham(HamTy),               // Op(OpTyId) | Model(Box<ModelTy>)
    Cov(CovTy),               // Amplitude | LoopIntegral | IbpRelation
    State(StateTy),           // a state ω on an observable algebra
    States(StateTy),          // a set of states, e.g. a moment cone
    Functional(FunctionalTy), // a value assigned by a state
    Theory(TheoryTy),
}

pub struct OpTy { pub alg: AlgId, pub supp: SuppTemplate, pub herm: Herm, pub reps: Reps }

pub struct Reps {
    pub pauli: GradeSet,          // γ
    pub factors: AlgFactors,      // which algebra families occur
    pub parity: ParitySet,        // f
    pub anyon: ChargeSet,         // q
    pub spacetime: StrictIndices, // σ
}

pub struct Typed { pub ty: Ty, pub err: Err }   // τ @ ε
```

`TypeInterner` hash-conses `OpTy`, so comparing operator types is one integer comparison. Strict indices live in an open table registered by the signature (`IndexRegistry`), with dimensions in $\mathbb{Z}^k \oplus \mathbb{Q}\cdot\varepsilon$ (`RatExp`).

Where the implementation is narrower than the syntax:

| Component | Implementation |
| :--- | :--- |
| $\rho$ in $\mathrm{Op}$ | Not a field of `OpTy`. Representation claims are decided separately, exactly from character tables (§5.7) |
| $\mathrm{Scalar}[\sigma]$ | The elaborator tracks scalar strict indices (`weyl-hir/src/elaborate/strict.rs`) |
| $\{v : \tau \mid \varphi\}$ | Fixed fields such as `herm`; `States` refines `State` (`StateTy::refines`) |
| $\Pi\,\alpha{:}\kappa.\,\tau$, $\Lambda\alpha.\,e$, $e[i]$ | Absent: every index is concrete |

## 4. Judgments

| Judgment | Reading | Implementation |
| :--- | :--- | :--- |
| $\Delta; \Phi \models \varphi$ | constraint holds | every constraint is closed and decided by computation |
| $\varepsilon \sqsubseteq \varepsilon'$ | grade order | `Err::leq` |
| $\Gamma \vdash e \Rightarrow \tau \mathbin{@} \varepsilon$ | synthesis | the `synth_*` functions |
| $\Gamma \vdash e \Leftarrow \tau \mathbin{@} \varepsilon$ | checking | at `claim` only, as synthesize-then-compare (`check_*`) |
| $\Gamma \vdash P\ \mathsf{ok}$ | proposition holds | §7 |

$\Delta$ (index variables) and $\Phi$ (assumptions) are empty in the implementation and omitted below.

## 5. Typing rules

$\oplus$ and $\circledast$ add and multiply grades; $\bot$ is Exact (§6). Every rule is syntax-directed: each term form has one synthesis rule.

### 5.1 Generators: Gen

$$\frac{(g : \mathrm{Gen}_{\mathfrak{A}}(\gamma_g, q_g, h_g, f_g)) \in \Sigma \qquad s \in \mathrm{Site}(\Lambda)}{\Gamma \vdash g_s \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_g@s;\ q_g@s;\ \rho_g;\ h_g;\ \{s\};\ \sigma_0;\ f_g] \mathbin{@} \bot}\;(\textsc{Gen})$$

$\sigma_0$ is dimensionless, $O(3)$ scalar, parities unknown.

Pauli generators $\sigma^{x,y,z}_s$ get a single-site Pauli grade, $h = \mathrm{Herm}$, $f = \mathrm{Even}$ and the charge from the signature (`synth_gen`). Mode generators get the identity Pauli grade (`synth_fermion_gen`):

| Generator | $f$ | $h$ |
| :--- | :--- | :--- |
| fermion $c_s$, $c^\dagger_s$ | Odd | `Gen` |
| boson `a` | Even | `Gen` |
| Majorana `γ` | Odd | `Herm` |
| spin `Sˣ`, `Sʸ`, `Sᶻ` | Even | `Herm` |
| spin `S⁺`, `S⁻`, parafermion `χ` | Even | `Gen` |

Spin components of a `spin-S` field, including the Pauli components of a `spin-½` field, carry the strict indices of an axial, $\mathcal{T}$-odd vector. Under a group containing time reversal, an operator with ladder components is compared with its exact image $\Theta X \Theta^{-1}$ ($S^\pm \mapsto -S^\mp$, coefficients conjugated, $\mathcal{T}$-odd couplings negated); a different image, or one not computable within the budget, is `E0520`.

For every expression built from modes the elaborator also computes the exact normal-ordered polynomial in CAR ⊗ CCR ⊗ SU(2) ⊗ parafermion, with coefficients in $\mathbb{Q}(\zeta_{\mathrm{lcm}(N,4)})$ and symbolic real couplings as commuting indeterminates. A `define` takes its Hermiticity class and parity from that normal form.

### 5.2 Multiplication: Mul

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; q_1; \rho_1; h_1; S_1; \sigma_1; f_1] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; q_2; \rho_2; h_2; S_2; \sigma_2; f_2] \mathbin{@} \varepsilon_2}{\Gamma \vdash a\,b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1 \gamma_2;\ q_1 \otimes q_2;\ \rho_1 \otimes \rho_2;\ h_1 \star_{\epsilon(\gamma_1,\gamma_2)} h_2;\ S_1 \cup S_2;\ \sigma_1 \cdot \sigma_2;\ f_1 + f_2] \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Mul})$$

$\sigma_1 \cdot \sigma_2$ adds dimensions, multiplies $O(3)$ characters, and multiplies parities when both are known.

If $ab = \epsilon\, ba$ exactly with $\epsilon = \pm 1$, then $(ab)^\dagger = \pm\epsilon\, ab$, with the sign $+$ when $a$ and $b$ have the same Hermiticity class. This gives `herm_product`:

| $h_1$ | $h_2$ | $\epsilon = +1$ | $\epsilon = -1$ | otherwise |
| :--- | :--- | :--- | :--- | :--- |
| `Herm` | `Herm` | `Herm` | `AntiHerm` | `Gen` |
| `Herm` | `AntiHerm` | `AntiHerm` | `Herm` | `Gen` |
| `AntiHerm` | `AntiHerm` | `Herm` | `AntiHerm` | `Gen` |
| `Gen` | any | `Gen` | `Gen` | `Gen` |

The table needs $ab = \epsilon\, ba$ to hold exactly. Pauli words satisfy it. CAR and CCR relations on overlapping supports and group qudits do not, so `synth_mul` gives `Gen` when both factors contain modes or either contains a group qudit; Pauli factors commute with every mode factor, so a Pauli-times-mode product uses the table. For a `Mixed` grade (an inhomogeneous sum) the table applies only if all pairwise $\epsilon$ agree.

Operators from different algebras are rejected with `E0101`. Charges fuse in the declared theory (`ChargeSet::fuse_pairwise`): every branch with every branch, in every channel. The rule calls $\circledast$ with valuation $0$, so by §6 it reduces to $\oplus$.

### 5.3 Addition (Add) and scaling (Scale)

$$\frac{\Gamma \vdash a \Rightarrow \tau_1 \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \tau_2 \mathbin{@} \varepsilon_2 \qquad \sigma(\tau_1) \equiv_U \sigma(\tau_2)}{\Gamma \vdash a + b \Rightarrow \tau_1 \sqcup \tau_2 \mathbin{@} \varepsilon_1 \oplus \varepsilon_2}\;(\textsc{Add})$$

$\equiv_U$ (`check_strict_add`): with $U \subseteq \mathbb{Z}^4$ the sublattice generated by `units` relations (`units ℏ = 1` adds $(1, 0, 1, 0)$), it requires $d_1 - d_2 \in U$ (integer Hermite normal form; `E0510`), $v_1 = v_2$ (`E0521`), and equal $t$ and $p$ where both are known (`E0520`).

The merge $\tau_1 \sqcup \tau_2$ takes the union of $\gamma$, $q$ and $S$; keeps $h$, $f$, $t$, $p$ when they agree; and otherwise gives $h = $ `Gen`, $f = $ `Odd` ("may contain an odd part") and unknown parities.

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Op}[\ldots; h; \ldots; (d, v, t, p); f] \mathbin{@} \varepsilon \qquad c : \mathrm{cls} \in \{\mathbb{R},\ i\mathbb{R},\ \mathbb{C}\}}{\Gamma \vdash c \cdot e \Rightarrow \mathrm{Op}[\ldots; h'; \ldots; (d, v, t', p); f] \mathbin{@} \varepsilon_c \circledast \varepsilon}\;(\textsc{Scale})$$

A real $c$ keeps $h$ and $t$; a purely imaginary $c$ swaps `Herm` and `AntiHerm` and flips $t$; a general complex $c$ gives `Gen` and unknown $t$.

### 5.4 Commutators: Comm

$$\frac{\Gamma \vdash a \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_1; \ldots] \mathbin{@} \varepsilon_1 \qquad \Gamma \vdash b \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\gamma_2; \ldots] \mathbin{@} \varepsilon_2 \qquad \epsilon(\gamma_1, \gamma_2) = +1}{\Gamma \vdash [a, b] \Rightarrow \mathrm{Zero} \mathbin{@} \varepsilon_1 \circledast \varepsilon_2}\;(\textsc{Comm-Zero})$$

The anticommutator $[a, b]_+$ has the same rule with $\epsilon = -1$. For `Mixed` grades `synth_comm` requires the condition for every pair, a sufficient check. Otherwise the bracket gets the type of $ab$. Claims `[a, b] = n` and `[a, b]₊ = n` between mode expressions are decided in the normal form instead (`E0340` on a mismatch).

### 5.5 Hamiltonian claims: T-Ham

$$\frac{\Gamma \vdash H \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; \sigma; f] \mathbin{@} \varepsilon \qquad h = \mathrm{Herm} \qquad f = \mathrm{Even} \qquad Q_{\mathrm{para}}(H) = 0 \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathtt{claim}\ H : \mathrm{Hamiltonian, local}\ \ \mathsf{ok}}\;(\textsc{T-Ham})$$

`check_operator_properties` checks the properties in the claim. `Hermitian` alone requires self-adjointness (`E0301`). `Hamiltonian` also requires even fermion parity and a proof of zero total parafermion charge from the front end (`E0305`). `local` requires the same parity and charge conditions and a support diameter of at most 4 (`E0303`).

The diameter is the largest distance between any two sites in the support. For concrete sites on a finite cluster, the compiler uses the shortest distance given the lattice geometry and boundary conditions. Sites 1 and 10 are nine steps apart on a ten-site open chain and one step apart on a ring. Symbolic cell offsets use Manhattan distance, with displacements wrapped on finite rings.

### 5.6 Finite sums (Sum) and $L$-independence

$$\frac{D = \bigsqcup_{c \in \mathcal{C}} D_c \qquad \forall c \in \mathcal{C}.\ \ \Gamma,\ s : D_c \vdash e \Rightarrow \tau_c \mathbin{@} \varepsilon_c}{\Gamma \vdash \sum_{s \in D} e \Rightarrow \bigsqcup_c \tau_c \mathbin{@} \bigoplus_c \varepsilon_c}\;(\textsc{Sum})$$

$\mathcal{C}$ is the set of translation-equivalent **region classes**. `lattice.rs` builds them: along an open direction each row closer than $R_{\max}$ to an end is its own class and the rest form `BULK`, giving a reference strip of height $\max(2R_{\max} + 1, 3)$. The generic Sum types $e$ once, on the representative; region classes are used by boundary checks (`bdy.rs`) and by lowering. $\prod$ is defined for the square-lattice star $\{l \ni v\}$ and the plaquette boundary $\{l \in \partial p\}$, folding `synth_gen` and `synth_mul` over four edges.

Supports and grades are stored as cell offsets relative to the representative plus sublattice labels, never as absolute coordinates, so the result of type checking does not depend on $L$. That operator typing is sound for every $L$ above a minimum is proven for models of the rules (§8).

### 5.7 Selection rules: Sel

$$\frac{\Gamma \vdash O \Rightarrow \mathrm{Op}[\gamma; q; \rho; h; S; (d, v, t, p); f] \qquad G \text{ verified for the model } H \qquad 1 \notin q \ \lor\ (\mathcal{P} \in G \wedge \mathcal{P}\text{-odd}(v, p)) \ \lor\ (\mathcal{T} \in G \wedge h = \mathrm{Herm} \wedge t = \mathrm{Odd})}{\Gamma \vdash \langle O \rangle \Rightarrow \mathrm{Zero} \mathbin{@} \bot}\;(\textsc{Sel})$$

`Sel` is the only rule that introduces a scalar `Zero`. Division and `log` reject a `Zero` argument (`E0530`).

$\langle O \rangle$ is the expectation in the equilibrium state of the model Hamiltonian, or $\langle \psi | O | \psi \rangle$ in a declared state invariant under $G$. $\mathcal{P}\text{-odd}(v, p)$ holds when $p$ is `Odd` or $v$ is `Polar` or `PseudoScalar`. Superselection ($1 \notin q$: purely fermion-odd, or no fusion channel containing the vacuum) forbids the expectation in every state, whatever its symmetry. Only symmetries verified for the model Hamiltonian count (`synth_select_expectation_with_herm`); a zero derived from another operator's symmetry is reported once the model is known (`E0530`). A matrix element $\langle \psi | O | \psi' \rangle$ between different states is `Complex` and is never reduced to `Zero`.

Claims `Δ : ρ of G` and `Δ : ρ at k₀ of G` on a lattice harmonic $\Delta(k)$ are decided exactly: `RepTy` is a multiplicity vector over the irreps of $G$, computed through the character table that `weyl-topo` builds (`check_irrep_claim`, `E0520`).

### 5.8 Perturbative expansion (Expand) and extrapolation (Est)

$$\frac{\Gamma \vdash H_0 \Leftarrow \{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid \mathrm{Pcut}(v)\} \mathbin{@} \bot \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad \mathrm{val}_{\vec{x}}(V) \ge 1}{\Gamma \vdash \mathrm{expand}_{\mathrm{pCUT}}(H_0; V; I) \Rightarrow \mathrm{Series}_{\vec{x}}[0](\{v : \mathrm{Op}[\ldots; \mathrm{Herm}; \ldots] \mid [v, Q] = 0\}) \mathbin{@} \varepsilon \oplus (I, \varnothing, \mathrm{Exact})}\;(\textsc{Expand})$$

$\mathrm{Pcut}(v)$: the terms of $H_0$ commute pairwise, square to $1$ and have integer coefficients, so the spectrum is equidistant. `check_pcut` checks integer coefficients (`E0412`, from a `positive integer` declaration) and pairwise commutation (`E0413`); Hermitian Pauli words square to $1$ by construction. The refinement $[v, Q] = 0$ is not recorded in the type.

$$\frac{\Gamma \vdash e \Rightarrow \mathrm{Series}_{x}[v](\mathrm{Scalar}[\sigma]) \mathbin{@} (I, E, m)}{\Gamma \vdash \mathrm{estimate}_M(e) \Rightarrow \mathrm{Scalar}[\sigma'] \mathbin{@} (0,\ E \cup \{M\},\ m \vee m_M)}\;(\textsc{Est})$$

`Est` is the only rule that clears truncation and adds an epistemic source, so an extrapolated value is visibly no longer a theorem. `elaborate_estimate` returns `Scalar(Real)` with sources $E \cup \{\mathrm{PadeSpread}(M)\}$, keeping upstream sources. Only the extrapolated variable leaves the truncation ideal (`Trunc::extrapolate_var`); truncation in other variables of a multivariate series remains.

**ClaimEq.** `claim a = b` requires grade $\bot$ on both sides, otherwise `E0330`. Operator equalities are decided in normal form (`weyl-canonical`). A comparison with error is written `≈ … within k`.

### 5.9 High-level constructs and admissibility

`stack`, `couple`, `gauge` and `dual` are **derived forms**: each has an expansion $\lfloor k(\ldots) \rfloor$ into core terms, and its rule must be admissible. $\mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C}@\theta] <: \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; \ldots]$, with the topological index valid only at the parameter point $\theta$.

$$\frac{\Gamma \vdash M_1 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1; G_1; \mathcal{C}_1 @ \theta_1] \qquad \Gamma \vdash M_2 \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_2; G_2; \mathcal{C}_2 @ \theta_2]}{\Gamma \vdash \mathrm{stack}(M_1, M_2) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}_1 \hat{\otimes} \mathfrak{A}_2; G_1 \times G_2; \mathcal{C}_1 \boxtimes \mathcal{C}_2 @ (\theta_1, \theta_2)]}\;(\textsc{Stack})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad \Gamma \vdash V \Rightarrow \mathrm{Op}_{\mathfrak{A}}[\ldots; \mathrm{Herm}; S] \mathbin{@} \varepsilon \qquad K = \mathrm{Stab}_G(V) \qquad \mathrm{diam}(S) \le R_{\max}}{\Gamma \vdash \mathrm{couple}(M; V) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; K; \mathcal{C} @ (\theta, V = 0)] \mathbin{@} \varepsilon}\;(\textsc{Couple})$$

$$\frac{\Gamma \vdash M \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A}; G; \mathcal{C} @ \theta] \qquad N \trianglelefteq G\ \text{on-site} \qquad [\omega_M]\big|_N = 1 \in H^{d+1}(N, U(1))}{\Gamma \vdash \mathrm{gauge}_N(M) \Rightarrow \mathrm{Model}[\Lambda; \mathfrak{A} \otimes \mathrm{Qudit}\langle N \rangle_{\mathrm{edges}}; G/N \times \widehat{N}^{(d-2)}; (\mathcal{C} /\!/ N) @ \theta]}\;(\textsc{Gauge})$$

`rule_stack`, `rule_couple`, `rule_gauge` and `rule_dual` (`combinators.rs`, `expand_model.rs`) cover the abelian case. Admissibility is checked on every run: `check_admissible` erases the construct's type to an `OpTy` and compares $h$, $f$, $\mathfrak{A}$, $\sigma$ and $\gamma$ with the type of the expansion, reporting internal error `E0001` on a mismatch. $q$ and $S$ are not compared.

## 6. Error grades

A grade is a triple in

$$\mathbb{E} = \mathcal{I} \times \mathcal{P}_{\mathrm{fin}}(\mathrm{Src}) \times \mathcal{M}.$$

$\mathcal{I}$ is the set of monomial ideals (truncation remainders) over the variables $\vec{x}$, each stored as its antichain of minimal generators (`Trunc`). $\mathrm{Src}$ holds epistemic sources (`EpiSource`: `PadeSpread`, `TruncationAt`, `MonteCarlo`, `NeuralPotential`, `ScalingLimit`, `External`). $\mathcal{M}$ is the propagation method (`EpiMethod`), ordered $\mathrm{Exact} < \mathrm{JointEnsemble} < \mathrm{LinearizedDelta} < \mathrm{ConservativeBound}$.

Order and operations (`err.rs`):

$$(I, E, m) \sqsubseteq (J, F, n) \iff I \subseteq J \ \wedge\ E \subseteq F \ \wedge\ m \le n$$

$$(I, E, m) \oplus (J, F, n) = \big(I + J,\ E \cup F,\ \mu\big), \qquad \mu = \begin{cases} \mathrm{Exact} & E \cup F = \varnothing \\ \max(m, n) & \text{otherwise} \end{cases}$$

$$(I, E, m) \circledast_{v_a, v_b} (J, F, n) = \big(I \cdot \langle \vec{x}^{v_b} \rangle + J \cdot \langle \vec{x}^{v_a} \rangle + I J,\ E \cup F,\ \mu\big)$$

$v_a$, $v_b$ are the factors' valuation lower bounds and $\bot = (0, \varnothing, \mathrm{Exact})$. A factor that is an exact zero makes the product $\bot$.

$\oplus$ is the join of $\sqsubseteq$ with unit $\bot$, and both operations are monotone. Unlike ordinary graded effects, $\circledast$ depends on the valuation index $v$ of `Series[v]`. `synth_mul`, `synth_scale` and the elaborator pass $v_a = v_b = 0$; then $\langle \vec{x}^0 \rangle$ is the whole ring and $\circledast$ equals $\oplus$, which is safe but coarser than the rule.

Theory morphisms (`Fourier`, `Gauge`, `Dual`, `SchriefferWolff`, `ScalingLimit`) carry grades through `TheoryMorphism::error_contract`; an unproved `scaling_limit` adds `Epi{ScalingLimit}`. Numeric uncertainty (variances, ensemble samples) is not part of the type; it travels at run time as `RuntimeUncertainty`. See [Error Tags](./error-lattice).

## 7. Three levels of deciding propositions

Types express constraints $\varphi$; a `claim` states a proposition $P$. $\Gamma \vdash P\ \mathsf{ok}$ is decided at three levels in order:

1. `weyl-types` discharges type-level constraints: Hermiticity class, fermion parity, locality, strict indices, pCUT preconditions, `E0330` / `E0331`, and Lagrangian subgroups of abelian theories.
2. Exact closed equalities and finite instances are decided without proof search: operator equalities by `weyl-canonical` normal forms, statements about finite groups by enumeration.
3. Propositions with `for all` are lowered by `weyl-lean` to Lean 4 and checked by the Lean kernel ([Lean Theorem Proving](./lean-proving)).

A level-1 diagnostic such as `E0301` says the property does not follow from the synthesized type; it is not a counterexample. Level 3 proves statements about physical objects, such as group cohomology or ribbon identities, not about the type system.

## 8. Metatheory

$\llbracket \mathrm{Op}_{\mathfrak{A}}[\gamma; q; \rho; h; S; \sigma; f] \rrbracket_L$ is the set of elements of $\mathfrak{A}(\Lambda_L)$ with grade in $\gamma$, charge in $q$, representation $\rho$, Hermiticity class $h$, support in the translates of $S$, strict indices $\sigma$ and parity $f$. $\llbracket \tau \mathbin{@} (I, E, m) \rrbracket_L$ is the set of pairs (true value, computed value) whose difference lies in the ideal generated by $I$ and whose computed value depends only on the sources in $E$.

### 8.1 Proven in Lean

`weyl/lean/WeylLib/Metatheory.lean` (no `sorry`, no `native_decide`, standard axioms only) proves the following about models of the rules. The models restate the rules; they are not extracted from the Rust code.

| Result | Statement | Theorems |
| :--- | :--- | :--- |
| Exact non-interference | A term whose derived source set is empty evaluates the same under any two oracles. Proved for `CoreExpr` (constants, epistemic inputs, `add`/`mul`/`div`, `est`) and for `Core.Term` (variables, application, λ, `let`, indexed families, matrix elements, `expand`, `solve`, folds), and carried to operator expressions | `OpExpr.exact_noninterference` |
| Operator typing | In any `OperatorModel` (Hermitian generators squaring to 1 and exchanging with signs $\varepsilon$), the derived exchange sign, Hermiticity class, grade, charge and representation sectors and support hold of the denotation, at every lattice size above a minimum and for sums over translated regions. Instantiated for Pauli and Majorana generators | `OperatorTyping.sound`, `pauli_sound`, `operator_sound_at_size`, `region_family_sound`, `chargeSector_mul` |
| Truncation | Lattice and product laws of monomial ideals; the error ideal of `Add` and `Mul` for scalars and matrices; whole expressions | `remainder_add_sound`, `remainder_mul_sound`, `matrix_remainder_mul`, `HasRemainder.sound` |
| Preservation | Pauli word rewriting keeps the value, the remainder and the sources; term-stream merging keeps the normal form, key types and coefficient errors; substitution and renaming carry derivations | `PauliRewrite.preservation`, `core_subject_reduction`, `TermStream.preservation` |
| Rule tables | Strict parity under `Add` and `Scale`; Hermiticity under Mul | `no_parity_laundering`, `complex_scale_breaks_t_invariance`, `herm_mul_sound` |

`Sel` and the representation-ring laws are not formalized. Admissibility (§5.9) and preservation under e-graph rewriting ([E-Graph Rewriting](./egraph-rewriting)) are checked at run time on every use. Type checking terminates: each rule is a finite computation without fixpoint iteration.

### 8.2 Not claimed

- **Completeness.** Some valid programs are rejected, for instance when Hermiticity degrades to `Gen` under Add.
- **Phases away from $\theta$.** Topological-order and condensation types hold only at the declared fixed point.
- **Convergence.** A remainder $+\,O(x^n)$ is a statement about formal power series.
- **Size of epistemic errors.** The type records the sources faithfully; it does not vouch for the magnitude of $\sigma$.

## 9. Worked derivation

Take the toric-code boundary perturbation $V = -x \sum_i \sigma^x_{d_i} \sigma^z_{d_i}$. By Gen, $\sigma^x_{d_i}$ and $\sigma^z_{d_i}$ are `Herm` with support $\{d_i\}$; their grades $X$ and $Z$ have symplectic product $1$, so $\epsilon = -1$ and Mul gives $\mathrm{Herm} \star_{-1} \mathrm{Herm} = \mathrm{AntiHerm}$. Scale by the real $-x$ keeps `AntiHerm`, and Sum passes it to the sum. Add with the other terms of $H$ gives `Gen` or `AntiHerm`, never `Herm`, so `claim H : Hermitian, local` fails T-Ham:

```text
error[E0301]: `H` is claimed Hermitian but inferred as anti-Hermitian
   = reasoning (T-Ham): hermiticity synthesis yielded `anti-Hermitian`
     (note: product of anticommuting Hermitian generators is anti-Hermitian under T-Mul)
   = help: ensure every term is Hermitian (e.g. multiply anticommuting Pauli products by i
           or replace σˣ σᶻ with -i σʸ)
```

The `weyl-types` unit test `type_rules_hermiticity_and_pcut_diagnostics` covers the Gen, Mul and T-Ham steps.

## 10. Diagnostic catalogue

The authoritative list of active diagnostic codes (`DiagCode` in `weyl-syntax/src/diag.rs`):

| Code | Rule | Meaning |
| :--- | :--- | :--- |
| `E0001` | Syntax / admissibility | lexer error or internal admissibility mismatch between a high-level construct's type and its expansion |
| `E0002` | Syntax | parse error, unknown declaration form, or exceeded expression nesting limit |
| `E0003` | Syntax | unclosed delimiter (`{`, `⟨`, etc.) in a script or expression |
| `E0101` | Kind-Check | operand is not an operator, algebras differ, or unrecognized physical identity clause |
| `E0201` | Index-Infer | index crosses an open boundary, template overlaps itself, or ill-typed Core/diagram rule |
| `E0210` | Index-Infer | unbound repeated lattice/momentum index, or `Σ` binder shadows a declared `given` |
| `E0301` | T-Ham | claimed Hermitian, but the synthesized class is not `Herm` |
| `E0302` | T-Ham | claimed unitary or projector refinement fails |
| `E0303` | T-Ham | support diameter exceeds $R_{\max}$ |
| `E0305` | T-Ham | fermion-parity-odd term, nonzero/undecidable $\mathbb{Z}_N$ parafermion charge, or frame mismatch |
| `E0306` | T-Ham | statistics / commutation-relation mismatch (e.g. bosonic commutator claimed for fermions) |
| `E0311` | T-Bdy | declared boundary condensate disagrees with derived subgroup, or uncompensated net charge |
| `E0320` | Conserves | `claim H conserves …` violated against $\mathrm{Cons}(H)$ |
| `E0330` | Err-Lattice | non-Exact value used in an exact equality (`ClaimEq`) |
| `E0331` | Err-Lattice | `require` truncation order insufficient, or required epistemic component missing |
| `E0340` | T-Braid | claimed braiding phase or exchange relation disagrees with $\varepsilon(g_a, g_b)$ |
| `E0341` | ClaimEq | exact operator, scalar, or algebraic equality claim is refuted |
| `E0342` | Claim | claim is undecided (normal-form/site-order/coverage/prerequisite/resource limit) |
| `E0343` | Claim | claim form is unsupported by the decision procedure |
| `E0350` | Cocycle | 2-/3-cocycle condition violated or cohomology verification budget exceeded |
| `E0360` | Lagrangian | boundary subgroup is not Lagrangian (non-bosonic, gapless, or underconstrained) |
| `E0370` | NonAbelian-Topo | invalid fusion category / F-symbol (e.g. pentagon violation) or quantum-double orientation error |
| `E0371` | NonAbelian-Topo | non-abelian `Ungraded` algebra mismatch or string-net coherence failure |
| `E0372` | NonAbelian-Topo | invalid Lagrangian algebra, cocycle/phase obstruction, or failed Core derivation verification |
| `E0373` | NonAbelian-Topo | microscopic boundary realization mismatch ($n^\partial \neq n$) or PEPS/MPO pulling-through failure |
| `E0374` | T-Solve | `solve` contract error (non-exact quantity or undeclared unknown) |
| `E0375` | T-Solve | `solve` equation invariance or solver precondition failure |
| `W0376` | T-Solve | warning: `solve` completeness/exhaustiveness could not be certified by Lean |
| `E0412` | T-Pcut / T-SW | expansion precondition failed (non-equidistant $H_0$, unsupported geometry, symbolic scale, or sector) |
| `E0413` | T-Pcut | terms of $H_0$ do not commute pairwise |
| `E0510` | T-Dim | dimension mismatch (modulo `units` relations) |
| `E0520` | T-Sym | $\mathcal{T}$ / $\mathcal{P}$ parity mismatch, symmetry breaking, or representation claim failure |
| `E0521` | T-Sym | $O(3)$ polar/axial vector character mismatch |
| `E0530` | T-Select | forbidden selection rule (`Zero` type in division/`log` or non-zero claim) |

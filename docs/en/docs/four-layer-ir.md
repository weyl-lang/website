---
title: IRs and Crate Layout
description: What weylc's four intermediate representations (HIR, SIR, KIR, TIR) hold and when each lowers to the next, how the 21 workspace crates are layered, the main cross-crate traits, and how Weyl talks to external software.
group: Getting Started & Language
subgroup: Compiler Architecture
order: 4
---

The symbolic part of `weylc` does not use LLVM IR or MLIR. The reason is concrete: those IRs are built from SSA values and instructions, while symbolic derivation deals in normal forms of non-commuting operators, series carrying truncation ideals, and tens of millions of intermediate terms at high orders. None of that maps naturally or efficiently onto a general-purpose IR. So the compiler defines four representations of its own, HIR → SIR → KIR → TIR, with the last layer holding pure numerical kernels evaluated in Rust or exported via `weyl-ffi`.

## Overview

| Layer | Contents | Main types | Lowers when |
| --- | --- | --- | --- |
| HIR | The source program after name resolution and type checking | `HirModule`, `Item`, `Expr`, `TypeTable` | Always; deterministic translation to SIR |
| SIR | Translation-invariant Hamiltonian templates plus a DAG of derivation steps | `SirModel`, `TermTemplate`, `DeriveGraph`, `PassNode` | A pass has fixed clusters, sectors and order; templates are instantiated into KIR |
| KIR | Flat term streams: fixed header + prime-field coefficients + monomial bytes | `TermHeader`, `Stream<F>`, `KirOp` | Rational coefficients have been recovered by CRT; TIR is generated |
| TIR | Numerical kernels with no symbolic content: mat-vec, affine maps, series tables | `TirKernel` | Evaluated by `weyl-tir` reference evaluators or exported through `weyl-ffi` |

The oracle (`weyl-oracle`) is strictly isolated from the symbolic derivation passes (`weyl-cas`, `weyl-series`, `weyl-egraph`, `weyl-symtft`): Pauli exact diagonalization (`oracle.ed`) reads the direct HIR lowering and builds its own `TirKernel::MatVec`, quantum-double checks (`oracle.double`) consume shared `sir.cylinder` and finite-ring submissions, and `oracle.sw_spectrum` runs an independent finite-patch lattice SW assembly check. All verdicts flow back as typed `VerificationRecord` entries to the Pass Manager, so a bug in the expansion code cannot appear on both the checked and the checking side.

## HIR and SIR

### HIR

HIR is the syntax tree after type checking and corresponds closely to the `.weyl` source. Indexed expressions such as `l ∋ v` or `d_{i+1}` stay symbolic and are not unrolled to concrete sites. Simplified definitions:

```rust
pub struct HirModule {
    pub items: Arena<Item>,
    pub exprs: Arena<Expr>,
    pub types: TypeTable,
    pub spans: SpanMap,
    // plus an interner, symbol table, etc.
}

pub enum Item {
    Units(UnitsDecl), Given(GivenDecl), Define(DefineDecl), Claim(ClaimDecl),
    Check(CheckDecl), Require(RequireDecl), Expand(ExpandDecl), Solve(SolveDecl),
    Estimate(EstimateDecl), Compare(CompareDecl), Theorem(TheoremDecl),
}

pub enum Expr {
    Sum  { binder: SmolStr, domain: DomainExpr, body: ExprId },
    Prod { binder: SmolStr, domain: DomainExpr, body: ExprId },
    Mul(ExprId, ExprId), Add(ExprId, ExprId), Scale(ScalarExpr, ExprId),
    // plus commutators [A, B], adjoints A†, group actions g ▷ A, generators σˣ_l,
    // references to defined quantities A_v, bra-kets, etc.
}
```

`TypeTable` records, for every `ExprId`, the operator type (space, charge, hermiticity, grade, support), physical dimension, and [error tag](./error-lattice) `Err`.

### SIR

SIR writes the Hamiltonian as templates of the form "local operator in a unit cell + translation orbit" (`TermTemplate`) and compiles `expand`, `estimate`, `compare` and similar statements into a dataflow DAG (`DeriveGraph`). The Pass Manager, equality saturation with `egg`, and LLM scheduling all operate on this layer only:

```rust
pub struct TermTemplate {
    pub name: SmolStr,
    pub coeff: ParamPoly,   // rational polynomial in J, x, κ₁, κ₂
    pub local: LocalOp,     // operator within a unit cell: (offset, sublattice, generator)
    pub orbit: OrbitSpec,   // translation group and region (bulk / Bot / Top)
    pub tags: TermTags,     // charge, hermiticity, part of H₀?, T_n selection
}

pub struct PassNode { pub pass: PassId, pub params: PassParams, pub out_err: Err, pub state: NodeState }
```

## KIR and TIR

### KIR

The intermediate terms of high-order perturbation theory are handled in KIR. It follows FORM: terms are stored as contiguous flat records rather than pointer trees, sorting and collecting like terms work on bytes, and data spills to disk when memory runs out.

```rust
#[repr(C, align(8))]
pub struct TermHeader {
    pub len: u32,       // record length in bytes, including padding
    pub mono_len: u16,  // length of the monomial bytes
    pub flags: u16,     // one bit says whether the coefficient carries a factor i
}
// Record layout: [TermHeader 8B][coeff: [u64; K]][mono: mono_len B][pad to 8B]

pub enum KirOp {
    Load(SourceRef),              // instantiate a SIR template on a concrete cluster
    Multiply(StreamId, StreamId), // multiply and normalize
    Normalize(StreamId),          // sort, collect like terms, drop zeros
    Project(StreamId, Sector),    // project to a quasiparticle-number / symmetry sector
    Truncate(StreamId, Trunc),    // drop terms in the truncation ideal
    Apply(StreamId, StreamId),    // act with operators on cluster states
    Reconstruct(StreamId),        // CRT + rational reconstruction to exact rationals
}
```

Coefficients are computed in parallel over $K$ 63-bit prime fields (in Montgomery form) and recovered as rationals at the end by the Chinese remainder theorem and rational reconstruction, so numerators and denominators never blow up along the way. $K$ is at least 4 by default; the actual value comes from a bound on coefficient size estimated before the expansion runs.

### TIR

TIR holds only numerical kernels, with no reference to symbolic structure:

```rust
pub enum TirKernel {
    AffineMap(AffineMap),       // sparse affine maps (SDP blocks, linear reductions)
    MatVec { basis: SectorBasis, terms: Vec<PauliTerm>, precision: Precision },
    SeriesTable { var: String, coeffs: Vec<Rational>, err: Err },
    MultiSeriesTable { vars: Vec<String>, terms: Vec<(Vec<u32>, Rational)>, err: Err },
    OperatorSeries { operator: FermionOperator, vars: Vec<String>, terms: Vec<(Vec<u32>, Rational)>, err: Err },
}
```

`weyl-tir` includes reference evaluators for every kind, and `weyl-ffi` exposes them to C, Python and external numerical solvers ([External Interop](./interop-ecosystem#weyl-ffi)).

## The 21 workspace crates

The workspace has 21 compiler crates (plus `xtask`). `weylc` provides both a library and the sole executable; the rest are libraries. Dependencies may only point from a higher layer to a lower one, with only a few explicitly listed intra-layer edges (such as `weyl-series → weyl-cas` and `weyl-oracle → weyl-tir`). `cargo run -p xtask -- check-layers` verifies the seven-layer DAG from `cargo metadata` and additionally enforces isolation boundaries:

- `weyl-oracle` (normal and dev dependencies) never depends on `weyl-cas`, `weyl-series`, `weyl-egraph`, or `weyl-symtft`.
- `weyl-mcp` is independent of `weyl-hir`, and `weyl-symtft` is independent of `weyl-sir`.
- `weyl_sir::hir` is confined to `weyl-sir`, `weyl-hir`, and `weyl-models`, and `weylc` never reads syntax trees (`SyntaxNode`, `SyntaxKind`, `SyntaxToken`).
- Runtime dependencies of `weyl-series`, `weyl-oracle`, and `weyl-egraph` exclude `weyl-topo` (whose topological-order generators are accessed only by `weyl-models`, `weyl-symtft`, `weyl-lean`, and `weylc`).

| Layer | Crate | Purpose |
| --- | --- | --- |
| 0 | `weyl-num` | Rationals, big integers, 63-bit prime fields, CRT, Wang reconstruction, double-double, cyclotomics, univariate roots, shared Jacobi eigensolver |
| 0 | `weyl-syntax` | Lexer, recursive-descent parser, lossless `rowan` syntax tree, formatter, diagnostics |
| 1 | `weyl-canonical` | Graded-algebra normal forms: Pauli, fermion, boson, Majorana, spin-$S$, $\mathbb{Z}_N$ parafermion |
| 1 | `weyl-group` | Finite groups, characters, point groups, abelian anyon data, stabilizer formalism |
| 1 | `weyl-topo` | Quantum doubles $D(G)$, fusion categories, group cohomology, ribbon equations, tensor networks, Lean-free lift witness search (`weyl-topo::lift`) |
| 2 | `weyl-types` | Type checking, operator types, error tags, symmetry, anomaly pullback, unified `VerificationRecord` |
| 2 | `weyl-rep` | Group actions, representation and fusion rings, exact SU(2) recoupling, little groups |
| 3 | `weyl-sir` | Typed declarations, unit cells, lattices, symbolic models (including `CylinderModel`), derivation plans, parameter polynomials |
| 3 | `weyl-core` | Core calculus: theories, rewrite rules, transforms, derivations, realizations and their checker |
| 3 | `weyl-models` | Exact model readers (gauge, cohomology, string-net, tensor) and modular orders |
| 3 | `weyl-hir` | HIR elaboration, physical type checking, micro-expansion and HIR → SIR translation |
| 4 | `weyl-cas` | KIR term streams, sort-merge, disk spill, finite-field reconstruction |
| 4 | `weyl-series` | pCUT, epCUT, cluster expansion, Schrieffer–Wolff, truncated series, dlog-Padé |
| 4 | `weyl-egraph` | Equality saturation on SIR with `egg` |
| 4 | `weyl-symtft` | Condensations, dualities, fusion carriers and anomaly pullback for Core declarations |
| 5 | `weyl-tir` | TIR definitions, unified sparse kernels and reference evaluators |
| 5 | `weyl-oracle` | Independent oracles: stabilizer-reduced ED, exact free fermions, SW spectra, finite-patch lattice SW assembly, and quantum-double checks |
| 5 | `weyl-ffi` | C ABI, PyO3, and optional foreign libraries |
| 6 | `weyl-mcp` | MCP protocol, JSON Schema validation of actions, telemetry, replay logs |
| 6 | `weyl-lean` | Translation of Weyl claims and certificates (ribbon, modular, Core, SW) to Lean 4, counterexample pre-checks |
| 6 | `weylc` | Compiler driver, Pass Manager, default scheduler, CLI |

The driver and Pass Manager of `weylc` live in its library; `main.rs` only dispatches subcommands (`check`, `fmt`, `dump-ir`, `explain`, `run`, `mcp`, `replay`, `export-ed`, `theorem`, `diagram`, `sched-eval`, and `sdp`). The MCP server is started with `weylc mcp`, and integration tests call the driver library directly.

## Main cross-crate traits

These traits define the boundaries between modules, so implementations can be swapped and property-tested:

```rust
// weyl-num: coefficient fields
pub trait Field: Copy + Eq + Hash + Add<Output = Self> + Sub<Output = Self>
                 + Mul<Output = Self> + Neg<Output = Self> {
    fn zero() -> Self; fn one() -> Self; fn inv(self) -> Option<Self>;
}

// weyl-canonical: non-commutative graded algebras
pub trait GradedAlgebra {
    type Word: AsRef<[u8]> + Ord + Hash;  // byte order is the monomial order
    type Phase: Copy;                     // Z₄ phase for Pauli, ±1 for fermions
    fn grade(w: &Self::Word) -> Grade;
    fn mul(a: &Self::Word, b: &Self::Word, out: &mut WordBuf) -> Self::Phase;
    fn commutes(a: &Self::Word, b: &Self::Word) -> bool;
    fn adjoint(w: &Self::Word, out: &mut WordBuf) -> Self::Phase;
}

// weyl-cas: the write side of a term stream
pub trait TermSink<F: Field> {
    fn push(&mut self, coeff: &[F], mono: &[u8]);
    fn push_flagged(&mut self, coeff: &[F], mono: &[u8], imaginary: bool);
    fn finish(self) -> Stream<F> where Self: Sized;
}

// weyl-series: perturbative expansions
pub trait Expansion {
    fn prepare(&mut self, model: &SirModel, opts: &ExpandOpts) -> Result<ExpansionPlan, Diagnostic>;
    fn coefficients(&self, order: u32) -> &CoeffTable;
    fn evaluate_on_cluster<F: Field>(&self, c: &Cluster, obs: Observable, sink: &mut dyn TermSink<F>);
}

// weyl-oracle: oracles
pub trait Oracle {
    fn name(&self) -> &'static str;
    fn applicable(&self, claim: &Claim) -> bool;
    fn check(&self, claim: &Claim, budget: &Budget) -> Verdict;
}

// weylc: passes. Params is the only thing a scheduler (including an LLM) can set
pub trait Pass {
    const NAME: &'static str;
    type Params: Serialize + DeserializeOwned + JsonSchema;
    fn run(&self, node: &mut PassNode, cx: &mut PassCx, p: &Self::Params) -> PassOutcome;
}
```

## Working with external software

The compiler is written in Rust. Foreign code is reached only through `weyl-ffi` or as separate processes, in the order given in [External Interop](./interop-ecosystem), and its values are never tagged `Exact`.

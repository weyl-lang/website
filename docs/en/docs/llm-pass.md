---
title: LLM Pass & MCP Sandbox
description: How weyl-mcp encapsulates an LLM as an untrusted superoptimization and tactic-suggestion pass with zero algebraic write access, epistemic tagging, and bit-exact replay.
group: Compilers & AI Scheduling
subgroup: AI Scheduling
order: 21
---

High-order perturbation theory, cluster sharding, and derivation scheduling involve vast combinatorial search spaces where physical intuition pays off. Weyl lets an LLM guide these decisions under one safety invariant: **the LLM is strictly an untrusted superoptimization and tactic-suggestion pass with zero direct write access to the algebraic kernel**.

Replacing the LLM with a purely random scheduler yields either **bit-identical** published output or an explicit oracle rejection—an LLM can never forge or alter a single rational coefficient.

::: warning LLM proposals carry no error tag
A rewrite proposed by an LLM never enters the derivation in an "unverified" state. The trusted kernel first checks that the candidate SIR is equivalent to the current templates (an E-Graph equivalence proof, or identical normal forms with geometry, topological data and ΔQ selection rules preserved). If the check passes, the candidate replaces the templates; otherwise it is rejected. There is therefore no LLM source in `EpiSource`: an accepted rewrite is indistinguishable from a hand-written template.
:::

## Capability-Scoped MCP Tool Surface (`weyl-mcp`)

`weylc mcp` serves MCP over stdio. Files share one session budget. Use `weyl.workspace` operations `list`, `load`, `select` and `log` to list files, load named source texts, switch the active input and retrieve its log.

```sh
weylc mcp examples/quantum_double_boundary.weyl examples/ribbon_composition.weyl
```

| MCP Tool | Access | Capability Boundary & Role |
| --- | --- | --- |
| `weyl.check`, `weyl.run` | Compile | Check supplied source or run it with targets and overrides |
| `weyl.query` | Read | Check rewrites, estimate plans, explain decisions or inspect obligations |
| `weyl.diagram`, `weyl.theorem`, `weyl.replay` | Verify | Derive diagram equations, check library theorems or replay JSONL |
| `weyl.graph.inspect` | Read | Inspect `DeriveGraph` node states, error tags, and oracle verdicts |
| `weyl.ir.stats` | Read | Read SIR/KIR peak term counts, peak memory, spill bytes, and cluster counts |
| `weyl.passes.list` | Read | List available passes and their parameter JSON Schemas (the LLM's entire parameter space) |
| `weyl.schedule.submit` | Schedule | Use `targets` to run named passes or labeled nodes with dependencies. Omit it to run the graph |
| `weyl.run.telemetry` | Read | Stream structured telemetry records and deterministic compiler `hints` |
| `weyl.rewrite.propose` | Propose | Propose an SIR template rewrite; accepted only after exact algebraic equivalence proof |
| `weyl.budget.status` | Read | Query remaining CPU-hour, wall-minute, memory, disk, and action quotas |
| `lean_goal_state`, `lean_apply_tactic`, `lean_search_lemma`, `lean_check` | Propose | Search a proof of a `theorem` claim: a tactic is kept only if Lean accepts it (`sorry`, `native_decide` and new axioms are refused); the claim counts as proved only when `lean_check` re-checks the whole file and audits its axioms. Passing `source` or `file` replaces the current theorem source: unchanged theorems retain their tactics, editing or deleting a theorem invalidates its proof sessions, and after a failed load a valid source must be supplied before continuing. Each call is logged as a `lean.tool` action |

The passes a plan may use depend on the active `.weyl` program, and `weyl.passes.list` returns that exact set (`pcut.coeffs`, `cluster.eval`, `sw.expand`, `sw.observables`, `series.dlog_pade`, `oracle.free_fermion`, `oracle.ed`, `oracle.double`, `oracle.sw_spectrum`, and the `gate.uncertainty` / `gate.fallback` gates of its `require` statements). Pass parameters control expansion-order pacing, cluster enumeration order and sharding, prime-field count $K$, memory budgets, ED cylinder sizes and sectors, and retry policy.

Both CLI (`weylc run --json`) and MCP share a single authoritative list of typed `VerificationRecord` entries (`weyl-types::verdict`) spanning exact checks, oracles, data fits, and Lean certificates. When an exact-layer budget is exceeded, the driver emits a typed `exact.budget` `VerificationRecord` with `InconclusiveCause::ResourceLimit` rather than silently dropping the obligation.

## Proposal–Verification Loop & Action Schema

Every LLM interaction executes inside a closed **proposal–verification loop**. First, the LLM observes the current state by querying `weyl.graph.inspect`, `weyl.ir.stats`, and `weyl.budget.status`, and then proposes an action by submitting a `weyl.action` envelope (`schedule.submit` or `rewrite.propose`). Before anything runs, `weyl-mcp` enforces a strict schema and budget gate, rejecting unknown fields via `#[serde(deny_unknown_fields)]`, validating `Pass::Params` against its JSON Schema, and checking `SessionBudget` caps.

Validated actions then undergo kernel or oracle verification depending on their kind. A `rewrite.propose` action is scoped strictly to SIR templates and is accepted only if the trusted kernel checks an exact E-Graph proof or verifies that the template difference reduces to exact zero in canonical normal form (numerical ED agreement never authorizes a symbolic rewrite); rejected proposals are discarded cleanly with zero side effects. A `schedule.submit` action is handed to the Pass Manager, which executes the plan and runs the bound oracle (free-fermion, ED, or Lean 4).

```rust
// crates/weyl-mcp/src/lib.rs — Sandboxed action envelope and session budget
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct SessionBudget {
    pub cpu_hours: f64,      // Default: 1.0
    pub wall_minutes: u64,   // Default: 15
    pub max_mem_gb: u32,     // Default: 16
    pub max_actions: u32,    // Default: 64
    pub max_disk_gb: u32,    // Default: 64 (caches and spilled chunks)
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, JsonSchema)]
pub struct ActionEnvelope {
    pub targets: Vec<String>,
    pub schema: String,          // Must be "weyl.action/v1"
    pub kind: ActionKind,        // schedule.submit | rewrite.propose | lean.tool
    pub graph: String,           // Target DeriveGraph id and hash
    pub plan: Vec<PlannedStep>,  // Scheduled pass nodes and parameters
    pub rationale: Option<String>, // Logged for human audit only; never parsed by compiler
    pub budget: ActionBudget,    // Per-action sub-budget
}
```

### Example `weyl.action` Schedule Proposal

Replace `graph` with the identifier from `weyl.graph.inspect`. With only `targets` specified, dependencies use the source defaults.

```json
{
  "schema": "weyl.action/v1",
  "kind": "schedule.submit",
  "graph": "toric_boundary@a1b2c3",
  "targets": ["oracle.free_fermion"],
  "budget": { "cpu_hours": 0.5, "wall_minutes": 10 }
}
```

### Symbolic Rewrite Proposals (`rewrite.propose`) & Exact Verification

When the LLM suggests simplifying SIR templates via a local unitary transformation or algebraic identity, it submits `kind: "rewrite.propose"` alongside a candidate `SirModel`. The compiler ignores the prose rationale and invokes `weyl-egraph` / `weyl-canonical` to verify exact zero difference in canonical normal form:

```json
{
  "schema": "weyl.action/v1",
  "kind": "rewrite.propose",
  "graph": "toric_boundary@a1b2c3",
  "plan": [],
  "rationale": "combine symmetry-equivalent boundary plaquettes before cluster enumeration",
  "budget": { "wall_minutes": 2 }
}
```

If the check passes, the rewrite is adopted; if it fails, the proposal is rejected and the templates are unchanged. The rejection carries a structured `counterexample`: the exact normal-form word whose coefficients differ, the type invariant that broke, or the unknown rule (see [E-Graph Rewriting](./egraph-rewriting)). A rejected proposal still counts as an executed action: it is logged and counted against the quota.

## Deterministic Telemetry & Diagnostics (`weyl.telemetry`)

Whenever a pass or oracle fails, the compiler emits a structured `weyl.telemetry` record. All `hints` are generated strictly by **deterministic compiler rules** (e.g. first appearance of a cluster length, first activation of a $T_n$ channel, or memory spill thresholds)—never by an LLM:

```json
{
  "schema": "weyl.telemetry/v1",
  "run_id": "r-000173",
  "node": "cluster.eval",
  "status": "oracle_failed",
  "ir": { "layer": "KIR", "terms_peak": 48211033, "bytes_peak": 21474836480, "spill_bytes": 0, "clusters": 13 },
  "timing_ms": { "wall": 412000, "normalize": 155000 },
  "err": { "trunc": { "kind": "Box", "x": 13 }, "epi": null },
  "oracle": {
    "kind": "ed",
    "verdict": "fail",
    "observable": "gap",
    "sectors": { "vacuum": { "momentum": "0", "wilson_top": 1 }, "excitation": { "momentum": "pi", "wilson_top": -1 } },
    "residual_slope": 8.9,
    "expected_slope": 13.0,
    "precision": "double-double",
    "size_L": 16,
    "first_bad_order": 8,
    "counterexample": {
      "kind": "ray_residual",
      "observable": "gap",
      "ray": ["x"],
      "size_l": 16,
      "height_w": 4,
      "fit_window": [0.05, 0.2],
      "fitted_slope": 8.9,
      "expected_slope": 13.0,
      "first_bad_order": 8,
      "worst_point": { "t": 0.2, "residual": 3.1e-9, "numerical_error": 4.0e-15 }
    }
  },
  "hints": ["terms at order 8 involve clusters of length 9 for the first time"]
}
```

When an oracle rejects a derivation, `oracle.counterexample` holds a concrete witness in terms of the original problem (`OracleCounterexample`, tagged by `kind`). Like `hints`, it comes from the oracle and not from an LLM:

| `kind` | Oracle | Witness |
| --- | --- | --- |
| `coefficient_mismatch` | closed-form reference (e.g. free fermions) | observable, order, optional hopping distance $\delta$, exact `got`, `expected` and `difference` |
| `ray_residual` | ED | observable, ray, $L$, $W$, fit window, fitted and expected slope, first bad order, worst sample point $t$ with residual and numerical error |
| `sw_block_violation` | Schrieffer–Wolff, mod $p$ | violated condition, offending monomial and order, block dimension, Fock state bits, prime |
| `sw_trace_mismatch` | Schrieffer–Wolff, mod $p$ | weight word, power $k$, order, block dimension, ray, prime, and both traces $\mathrm{Tr}(w H^k)$, $\mathrm{Tr}(w H_{\mathrm{eff}}^k) \bmod p$ |

## Hash-Chained Logs & Bit-Exact Replay (`weylc replay`)

Scientific derivations must remain reproducible even after LLM model weights change or hosted APIs disappear. To guarantee this, `weyl-mcp/src/replay.rs` writes an append-only JSONL replay log (`weyl.replay`) for every MCP session. The first line is a `ReplayHeader` embedding the full source text, `source_sha256`, and `SessionBudget`. Each accepted action appends a chained `ReplayEntry` recording its sequence number `seq`, an audit timestamp `unix_ms` (never an input to computation), the action envelope, any optional SIR candidate, and an input digest chaining all prior state:

$$\text{input\_sha256}_k = \operatorname{SHA256}\!\left(\text{source\_sha256} \,\|\, \text{result\_sha256}_{k-1} \,\|\, \text{action}_k\right)$$

Running `weylc replay run.jsonl` then re-executes the entire session offline without any LLM, verifying every `result_sha256` against the recorded digest and failing immediately on a single-byte divergence.

Run `weylc replay run.jsonl --evidence evidence.json` to export `weyl.evidence`. It reports the log's result format: format `v2` includes projected spin models, exchange coefficients, numerical and symbolic observables, and spectral errors in `result_sha256`, whereas older logs replay with their original `legacy` coverage. A passing comparison resolves only the obligations of that comparison node. Inspect `claims` for declarations and diagnostics, `runs` for run status, oracle verdicts, and proof results, and `obligations.pending` / `obligations.resolved` for outstanding and discharged obligations.

```rust
// crates/weyl-mcp/src/replay.rs — Append-only hash-chained replay log entry
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ReplayEntry {
    pub seq: u64,
    pub unix_ms: u64,                             // Audit timestamp (never a compute input)
    pub input_sha256: String,                     // Chains source + prev_result + action
    pub action: ActionEnvelope,
    pub candidate: Option<serde_json::Value>,     // Candidate SIR for rewrite.propose
    pub run_id: String,
    pub result_sha256: String,                    // SHA-256 of canonical result document
}
```

```bash
# 1. Run a budget-bounded MCP sandbox session with append-only logging
$ weylc mcp examples/toric_boundary.weyl \
    --log run.jsonl --cpu-hours 1 --wall-minutes 15 --max-actions 64

# 2. Replay the entire run offline without an LLM and verify every digest
$ weylc replay run.jsonl --evidence evidence.json
```

::: tip Zero-LLM Baseline Scheduler
Weyl never requires an LLM to run. `weylc` ships a deterministic built-in heuristic scheduler (advancing order by order and halting on failure) that completes Stage A standalone. In CI, heuristic, random, and LLM schedulers are benchmarked side by side: wall time and retry counts may vary, but published outputs must match bit for bit.
:::

### Three-Way Scheduler Benchmarks & Regression

Nightly CI runs the same derivation under three distinct schedulers and treats digest equality as a hard regression test that the LLM never changes results:

| Scheduler Mode | Decision Source | Permitted Variations | Mandatory Invariant |
| --- | --- | --- | --- |
| Built-in Heuristic | Fixed rule (order-by-order) | Wall time, peak RAM | Completes Stage A standalone |
| Random Scheduler | Seeded random valid actions | Oracle failure count, step count | Published output **bit-identical** to baseline |
| LLM MCP Scheduler | External model via `weylc mcp` | Wall time, sharding efficiency | Published output **bit-identical**; replays offline |

Any 1-byte divergence from the golden digest—or any unverified `rewrite.propose` leaking into `DeriveGraph`—blocks the build immediately.

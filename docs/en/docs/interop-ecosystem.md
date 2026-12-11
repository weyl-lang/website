---
title: External Interop & Ecosystem Integration
description: What Weyl builds and what it reuses, the order in which it reaches external code, the `weyl-ffi` boundary (C ABI, Python, Eigen, LAPACK, ARPACK, ITensor, HDF5), SDP and quantum backends, and the `External` source tag.
group: Compilers & AI Scheduling
subgroup: Ecosystem Interop
order: 22
---

Weyl implements only what no existing tool provides: the physics type system, error tags, the pCUT and cluster-expansion engine, and the independent oracles with the MCP sandbox. Everything else comes from established engines. Their numerical output enters as an estimate with an `External` source; their symbolic output enters as a candidate that Weyl verifies exactly before it can be `Exact`.

## Build or Reuse

| Component | Existing tools | What Weyl does |
| --- | --- | --- |
| Term streams (`weyl-cas`) | FORM, Symbolica | Its own sort-merge with external spill ([Symbolic CAS](./symbolic-cas)) |
| Modular lift (`weyl-num`) | FiniteFlow, FireFly | CRT and Wang reconstruction under an a priori bound |
| Pauli/Clifford (`weyl-canonical`) | Stim, QuantumClifford.jl | Its own symplectic tableau; test vectors generated with Stim |
| Exact diagonalization (`weyl-oracle`) | QuSpin, XDiag, HΦ | Its own stabilizer reduction; the reduced model is exported for a second solver |
| Finite groups (`weyl-topo`) | GAP, SageMath | Groups, character tables, $H^2(G,U(1))$ and $D(G)$ computed in Rust |
| Gröbner bases over $\mathbb{F}_p$ (`weyl-num`) | msolve | Built-in Buchberger, or `msolve` when `WEYL_MSOLVE` is set |
| Universal theorems | Lean 4, Mathlib | Goals are translated and checked by an external `lean` process |
| E-graphs, big integers | `egg`, `num-bigint` | Used directly as Rust dependencies |

External code is reached in this order, and a lower tier is used only when the higher one cannot do the job:

1. **Data or scripts, run out of process**: FORM, GAP, msolve, QuSpin, TeNPy, ITensors.jl, CSDP, Lean.
2. **C ABI** (`weyl-ffi`): LAPACK, ARPACK, Julia `ccall`, any C caller.
3. **Python extension** (PyO3): NumPy, SciPy, TeNPy.
4. **C++ through `cxx`**: Eigen, ITensor v3. C++ exceptions arrive in Rust as `Err`.

GPL engines such as FORM and GAP are only run as separate processes and never linked into `weylc`. The repository is MIT-licensed.

## Symbolic Tools

**msolve.** In the modular route of `solve`, the reduced Gröbner basis over $\mathbb{F}_p$ comes either from the built-in Buchberger implementation or, with `WEYL_MSOLVE` set to the program, from `msolve` run on an input file (characteristic below $2^{31}$, killed after its wall-time limit). An engine that cannot be run or prints something unreadable is an error, not a silent fallback. Reconstruction across embeddings of $\mathbb{Q}(\zeta_n)$ and across primes, and the exact check, stay in `weyl-num`, so msolve never decides what is `Exact`.

**GAP.** `weyl-topo` computes groups, character tables (Burnside–Dixon), $H^2(G, U(1))$ and quantum-double data itself. The script `tools/gen_group_tables.g` is meant to generate tables offline; no GAP table is shipped. Any table, computed or imported, must pass exact identities over $\mathbb{Q}(\zeta_n)$:

$$S^\dagger S = I, \qquad (ST)^3 = S^2 = C, \qquad N_{ab}^c = \sum_d \frac{S_{ad} S_{bd} S_{cd}^*}{S_{0d}} \in \mathbb{Z}_{\ge 0}$$

**Lean 4.** `weyl-lean` writes theorem goals as Lean source and lets Lean's kernel decide ([Lean proving](./lean-proving)).

There is no exporter to Mathematica, SymPy or FORM.

## Exact Diagonalization Models (`weylc export-ed`)

The stabilizer reduction in `weyl-oracle` leaves an ordinary sparse eigenproblem. `weylc export-ed` writes it as `ed_model.json` (schema `weyl.ed-model`: translation symmetry, momentum blocks, named Wilson loops, reference states) with two runners, `solve_ed.py` (NumPy/SciPy) and `solve_ed_quspin.py` (QuSpin `user_basis`). The QuSpin runner writes `weyl.ed-energies` with a posteriori error bounds and reference-state overlaps; `weyl_oracle::check_ed_external` validates them against the exported model before the ray-sweep residual test.

```bash
$ weylc export-ed examples/toric_boundary.weyl --size-l 12 --height-w 2 --at J=1,x=1/10 --out ed_out
$ python3 ed_out/solve_ed.py ed_out/ed_model.json
[solve_ed] vacuum (k=0):       weyl=-24.1829310400  scipy=-24.1829310400  diff=1.1e-14  OK
[solve_ed] one-particle (k=π): weyl=-22.3910482200  scipy=-22.3910482200  diff=1.8e-14  OK
$ python3 ed_out/solve_ed_quspin.py ed_out/ed_model.json
```

```json
{
  "schema": "weyl.ed-model",
  "n_eff": 24,
  "constant": "-48/1",
  "z_terms": [{ "mask": "0x3", "coeff": "-1/1" }, { "mask": "0x6", "coeff": "-1/1" }],
  "x_terms": [{ "mask": "0x1", "coeff": "-1/10" }, { "mask": "0x5", "coeff": "-1/20" }],
  "sectors": [
    { "name": "vacuum", "momentum": "0", "dimension": 352, "expected": { "0": -24.18293104 } },
    { "name": "one-particle", "momentum": "pi", "dimension": 348, "expected": { "pi": -22.39104822 } }
  ]
}
```

## `weyl-ffi`

`weyl-ffi` builds as an `rlib` and a `cdylib`. No core crate depends on it, and every number that crosses it is an `f64`: foreign code is a numerical backend or a second implementation for checks, never a source of exact values. Kernels that ask for double-double precision are refused (`WEYL_E_PRECISION`).

**Outbound.** The C ABI (`include/weyl.h`) exposes the kernels of `weylc dump-ir --emit tir-json` behind one opaque handle. Functions return `0` or a negative `WEYL_E_*` code, strings are released with `weyl_string_free`, and no panic unwinds into the caller. The `python` feature builds the `weyl` module (`Kernels`, `NativeKernels`, `NeuralRuntime`). Vectors are exchanged as NumPy arrays without copying, and an output that overlaps its input is rejected.

```c
char *error = NULL;
weyl_kernels *ks = weyl_kernels_from_json(json, &error);   /* NULL and a message on failure */
size_t n = weyl_kernel_size(ks, 1);
int rc = weyl_kernel_apply(ks, 1, input, output, n);        /* 0, or WEYL_E_LENGTH, … */
weyl_kernels_free(ks);
```

```julia
ks = ccall((:weyl_kernels_from_json, "libweyl_ffi"), Ptr{Cvoid}, (Cstring, Ptr{Ptr{UInt8}}), json, C_NULL)
rc = ccall((:weyl_kernel_apply, "libweyl_ffi"), Cint,
           (Ptr{Cvoid}, Csize_t, Ptr{Float64}, Ptr{Float64}, Csize_t), ks, 1, x, y, length(x))
```

**Inbound.** Each foreign library is a Cargo feature:

| Feature | Library | Use |
| --- | --- | --- |
| `eigen` | Eigen `SelfAdjointEigenSolver` via `cxx` | Dense eigenvalues, cross-checked against the Rust Jacobi reference |
| `lapack` | LAPACK via `lax::Lapack::eigh` | Same |
| `arpack` | ARPACK `dsaupd`/`dseupd` | Lowest eigenpairs of a large matvec kernel by reverse communication; one process-wide lock, since ARPACK keeps state in `SAVE` variables |
| `itensor` | ITensor v3 via `cxx` | DMRG ground state of a Pauli Hamiltonian, returning energy, variance $\langle H^2\rangle - \langle H\rangle^2$ and largest bond dimension; runs are serialized and reseeded, so a seed fixes the result |
| `hdf5` | `hdf5-metno` | `Kernels::write_hdf5`: one group per kernel with its kind, description and error grade as variable-length UTF-8 attributes, its numbers as datasets, and its full TIR JSON as `tir_json`, the only place exact values are kept; a null dataspace reads as an error |

Without any feature, `Kernels::tenpy_script` and `Kernels::itensor_script` turn a full-basis matvec kernel into a runnable TeNPy or ITensors.jl DMRG script whose Pauli strings are merged exactly; the script prints `{"energy": …}`. On the four-site transverse-field Ising kernel of the tests, the Jacobi, Eigen and LAPACK solvers agree to $10^{-10}$.

The default build links BLAS and LAPACK. Set `WEYL_LAPACK_LIB_DIR` for nonstandard library locations. The `hdf5` feature uses `hdf5-metno` to discover the HDF5 development libraries. Other features require Eigen headers (`WEYL_EIGEN_INCLUDE`), ARPACK (`WEYL_ARPACK_LIB_DIR`), a built ITensor tree (`WEYL_ITENSOR_DIR`) or Python development files.

## SDP Solving (`weylc sdp`)

`weylc sdp problem.json -o blocks.json` exports an affine SDP (named variables, objective sense, exact rational upper-triangle entries per block) as one kernel holding the objective followed by row-major PSD blocks. `--solve solution.json` also solves it:

- Clarabel solves the SDP by default. Weyl recomputes the feasibility residuals and relative gap from the returned solution.
- `--csdp csdp` instead writes an SDPA sparse file and runs CSDP.

The solution records objective, dual bound, relative gap, primal and dual infeasibility, the variables, and each block's slack, slack spectrum and dual matrix. Its status is `optimal`, `inaccurate`, `primal_infeasible` (the dual matrices are then a Farkas certificate), `unbounded` (the variables are then an improving ray), `iteration_limit` or `stalled`; the exit status is 0 only for `optimal`. When no variable enters any block, the blocks are constant and the problem is decided exactly: optimal if every block is PSD, otherwise primal infeasible with a rank-one Farkas certificate. In Python, `Kernels.solve_sdp(index)` returns the same record. The numbers carry the source's error tag and never become exact.

```console
$ weylc sdp examples/spectral_sdp.json -o blocks.json --solve solution.json
```

## Quantum Circuits (`weylc quantum`)

A full-basis Hermitian matvec kernel can be run as a time evolution:

```console
$ weylc quantum kernels.json --hamiltonian 0 --observable 1 --initial 5 \
    --time 1.0 --steps 40 --order 2 --shots 10000 --qasm circuit.qasm --job job.json
```

The Hamiltonian's Pauli terms become a first- or second-order product formula for $e^{-iHt}$, written as OpenQASM 3 over `qubit[n] q` (qubit $i$ is bit $i$ of the basis index; the identity part is a `gphase`). The job file records the Hamiltonian, observable, sector, initial basis state, Trotter settings, shots, seed and noise model, with a rigorous commutator bound on the product formula's state error. The built-in statevector backend runs the program as read back from the OpenQASM text, optionally with depolarizing noise after each gate (`--single`, `--two`, `--trajectories`), and samples each observable term `--shots` times (0 reads the statevector exactly). The result gives the estimate, its standard error, a Hoeffding half-width at confidence $1 - 10^{-3}$, and the Trotter bound on the expectation. Its error tag lists the backend, the Trotter bound, the samples and the noise; it is never `Exact`.

## The `External` Source Tag

A quantity that comes from outside the compiler is declared with its uncertainty and source:

```weyl
given  E_b : energy ± σ from sdpb
```

Its error tag gets the epistemic source `EpiSource::External("sdpb")`, shown as `Epi{sdpb}`. The name is a free string; versions and precision are not part of the tag. Values from foreign solvers (QuSpin, SciPy, ITensor, CSDP, the quantum backend) may serve only as oracle comparisons, extrapolation inputs or numerical bounds. Symbolic candidates (msolve bases, imported group tables) become `Exact` only after Weyl's own exact verification.

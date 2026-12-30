import type { Bilingual } from '../composables/useLocale'

export interface WeylExample {
  id: string
  filename: string
  badge: Bilingual
  title: Bilingual
  tagline: Bilingual
  physicsSummary: Bilingual
  hamiltonianTex?: string
  highlights: Bilingual<string[]>
  source: string
  outputs: Record<string, string>
}

export const weylExamples: WeylExample[] = [
  {
    id: 'toric-boundary',
    filename: 'examples/toric_boundary.weyl',
    badge: { zh: 'Phase 1 端到端靶点', en: 'Phase 1 End-to-End Target' },
    title: {
      zh: 'Z₂ Toric Code 粗糙–光滑柱面边界相变',
      en: 'Z₂ Toric Code Rough–Smooth Cylinder Boundary Transition',
    },
    tagline: {
      zh: '从 e 凝聚连续插值到 m 凝聚的高阶 pCUT 级数、自由费米子闭式裁判与 ED 残差验证。',
      en: 'High-order pCUT expansion from e-condensation to m-condensation with exact free-fermion and ED residual oracles.',
    },
    physicsSummary: {
      zh: '粗糙–光滑柱面上的 Z₂ Toric Code 边界微扰模型：无纵场时展开至 14 阶并与自由费米子精确比对，有限体能隙时用 ED 与 dlog-Padé 外推临界点。',
      en: 'Z₂ Toric Code on a rough–smooth cylinder: 14th-order pCUT checked against exact free fermions at κ₁=κ₂=0, and finite-J corrections verified with ED and dlog-Padé.',
    },
    hamiltonianTex:
      'H = -J \\sum_v A_v - J \\sum_{p \\in \\mathrm{bulk}} B_p - \\sum_i P_i - x \\sum_i \\sigma^x_{d_i} - \\kappa_1 \\sum_i \\sigma^z_{d_i} - \\kappa_2 \\sum_i \\sigma^z_{h_i}',
    highlights: {
      zh: [
        '静态验证 [A_v, B_p] = 0、[P_i, σˣ_{d_i}]₊ = 0 与固定点凝聚 ∂Λ condenses {1, e}',
        '自动检查 pCUT 等间距谱前置条件（J : positive integer）',
        '误差标签自动传播：exact → + O(x¹⁵) → Epi{PadeSpread(dlog-Padé)}',
      ],
      en: [
        'Statically verifies [A_v, B_p] = 0, [P_i, σˣ_{d_i}]₊ = 0, and ∂Λ condenses {1, e}',
        'Enforces pCUT equidistant spectrum precondition (J : positive integer)',
        'Propagates error tags automatically: exact → + O(x¹⁵) → Epi{PadeSpread(dlog-Padé)}',
      ],
    },
    source: `model  Z₂ toric code with a rough boundary

given  Λ  : square lattice on a cylinder (circumference L, height W)
given  ∂Λ : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W -- 几何与截断星按 2.1 定义
given  σ  : qubit on edges(Λ)
given  J  : positive integer                  -- 假设 A3：整数 J 保证 H₀ 谱等间距
given  x, κ₁, κ₂ : small parameter                 -- 展开变量

define A_v ≔ ∏_{l ∋ v} σˣ_l                    for v ∈ vertices(Λ)
define B_p ≔ ∏_{l ∈ ∂p} σᶻ_l                   for p ∈ plaquettes(Λ)
define P_i ≔ σᶻ_{d_i} σᶻ_{h_i} σᶻ_{d_{i+1}}      for i ∈ cells(∂Λ)

given  𝒞 : topological order D(ℤ₂)
           with  e ↔ A_v = −1,   m ↔ B_p = −1 or P_i = −1

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define V  ≔ − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
define H  ≔ H₀ + V

claim  H : Hermitian, local
claim  [A_v, B_p] = 0   and   [P_i, σˣ_{d_i}]₊ = 0
claim  ∂Λ condenses {1, e}   at x = 0, κ₁ = 0, κ₂ = 0
claim  ∂top condenses {1, m} at x = 0, κ₁ = 0, κ₂ = 0

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1

define E_bulk ≔ −J (2W + 1) L
define e₀   ≔ (⟨vac| H_eff |vac⟩ − E_bulk) / L
define ω(k) ≔ one-particle dispersion of H_eff
define Δ    ≔ ω(0)
estimate (x_c, zν) from Δ by dlog-Padé in x

compare H_eff with free fermions at κ₁ = κ₂ = 0
compare H_eff through total order 10 with exact diagonalization on L = 12, W = 2
        by vacuum sector (k = 0, W_e^top = +1)
        and one-particle sector (k, W_e^top = −1)
        using double-double arithmetic, residual protocol of section 6.7`,
    outputs: {
      explain: `$ weylc explain examples/toric_boundary.weyl
J      : positive integer, exact
x      : real number, exact
κ₁     : real number, exact
κ₂     : real number, exact
A      : Hermitian operator, support {h@(-1,0), d, h, u}, exact
B      : Hermitian operator, support {h, u, h@(0,1), u@(1,0)}, exact
P      : Hermitian operator, support {d, h, d@(1,0)}, exact
H₀     : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, exact
V      : Hermitian operator, support {d, h}, exact
H      : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, exact
H_eff  : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, + O(x^15)
E_bulk : real number, exact
e₀     : power series in (x) + O(x^15)
ω      : power series in (x) + O(x^15)
Δ      : power series in (x) + O(x^15)
x_c    : real number ± σ (extrapolated: Epi{PadeSpread(dlog-Padé)})
zν     : real number ± σ (extrapolated: Epi{PadeSpread(dlog-Padé)})

-- core theories
theory SurfaceModel: 3 object(s), 7 generator(s), 0 rule(s), 0 derive(s)

-- sources of error
H_eff, e₀, ω, Δ:
  truncation O(x^15) (form of the remainder only)
x_c, zν:
  extrapolation dlog-Padé (form of the remainder only)`,
      check: `$ weylc check examples/toric_boundary.weyl
ok: \`examples/toric_boundary.weyl\` passed all static checks`,
      'dump-ir --emit sir': `$ weylc dump-ir --emit sir examples/toric_boundary.weyl
SirModel: Z₂ toric code with a rough boundary
  geometry: Λ (square lattice on a cylinder (circumference L, height W))
    boundary ∂Λ [rough]: boundary of Λ at y = 0 with dangling edges d_i
    boundary ∂top [smooth]: smooth termination of Λ at y = W
  topo: D(ℤ₂) (group=ℤ₂, lagrangians=[{1, e}, {1, m}])
  systems (1):
    pauli_lattice (8 term template(s))
  term_templates (8):
    [H0] A: coeff=(-J) orbit=vertices(Λ) herm=Hermitian local=[X@(-1,0)[h] · X@(0,-1)[u] · X@(0,0)[h] · X@(0,0)[u]]
    [H0] A: coeff=(-J) orbit=∂Λ herm=Hermitian local=[X@(-1,0)[h] · X@(0,0)[d] · X@(0,0)[h] · X@(0,0)[u]]
    [H0] A: coeff=(-J) orbit=∂top herm=Hermitian local=[X@(-1,0)[h] · X@(0,-1)[u] · X@(0,0)[h]]
    [H0] B: coeff=(-J) orbit=bulk_plaquettes(Λ) herm=Hermitian local=[Z@(0,0)[h] · Z@(0,0)[u] · Z@(0,1)[h] · Z@(1,0)[u]]
    [H0] P: coeff=(-1) orbit=∂Λ herm=Hermitian local=[Z@(0,0)[d] · Z@(0,0)[h] · Z@(1,0)[d]]
    [V] σ^X_{d_i}: coeff=(-x) orbit=∂Λ herm=Hermitian ΔQ∈{-2, 2, 0} local=[X@(0,0)[d]]
    [V] σ^Z_{d_i}: coeff=(-κ₁) orbit=∂Λ herm=Hermitian ΔQ∈{-J, J} local=[Z@(0,0)[d]]
    [V] σ^Z_{h_i}: coeff=(-κ₂) orbit=∂Λ herm=Hermitian ΔQ∈{-2·J, 2·J, 0} local=[Z@(0,0)[h]]
DeriveGraph (6 nodes, 8 edges):
  [#0] pass=hir.lower_sir label=model state=Done err=exact params={"n_systems":1,"n_templates":8}
  [#1] pass=pcut.coeffs label=H_eff_coeffs state=Pending err=exact params={"method":"pCUT","trunc":"O(x^15)"}
  [#2] pass=cluster.eval label=H_eff state=Pending err=O(x^15) params={"alt_trunc":"O((x, κ₁, κ₂)^11)",…}
  [#3] pass=series.dlog_pade label=x_c,zν state=Pending err=Epi{PadeSpread(dlog-Padé)} params={"method":"dlog-Padé","source":"Δ","targets":["x_c","zν"],"var":"x"}
  [#4] pass=oracle.free_fermion label=compare_H_eff state=Pending err=exact params={"reference":"free fermions at κ₁ = κ₂ = 0",…}
  [#5] pass=oracle.ed label=compare_H_eff state=Pending err=exact params={"height_w":2,"order":10,"precision":"double-double","size_l":12,…}`,
    },
  },
  {
    id: 'toric-combinators',
    filename: 'examples/toric_gauge_combinators.weyl',
    badge: { zh: '高层组合子', en: 'First-Class Combinators' },
    title: {
      zh: '用 gauge / condense / dual 一行构造拓扑理论',
      en: 'Construct Topological Theories in One Line with gauge / condense / dual',
    },
    tagline: {
      zh: '展示“自由与优雅”哲学：用高层组合子定义模型，并由内核按正规形自动验证与逐项手写版完全等价。',
      en: 'Demonstrates the Freedom & Elegance philosophy: define models via high-level combinators and prove normal-form equivalence to explicit Hamiltonians.',
    },
    physicsSummary: {
      zh: '用 gauge、condense、dual 构造同一边界模型，并在正规形下验证与逐项手写版等价。',
      en: 'Constructs the same boundary model with gauge, condense, and dual, and checks normal-form equivalence against the explicit Hamiltonian.',
    },
    hamiltonianTex:
      '\\mathcal{D} \\coloneqq \\mathrm{condense}\\;\\{1, e_1 e_2\\}\\;\\mathrm{in}\\; D(\\mathbb{Z}_2) \\boxtimes D(\\mathbb{Z}_2) = D(\\mathbb{Z}_2)',
    highlights: {
      zh: [
        '通过 `claim H = H_explicit` 由内核按正规形证明高层写法与微观手写版完全一致',
        '类型器直接推出 `𝒟` 的任意子集合 `{1, e₂, m₁m₂, m₁f₂}` 并核验 `𝒟 = D(ℤ₂)`',
        '支持在任意边界上断言 Kramers–Wannier 对偶 `dual of (R + x S) under KW(∂Λ) = S + x R`',
      ],
      en: [
        'Kernel proves `claim H = H_explicit` via canonical normal forms',
        'Type checker derives anyons `{1, e₂, m₁m₂, m₁f₂}` for `𝒟` and verifies `𝒟 = D(ℤ₂)`',
        'Checks boundary Kramers–Wannier duality `dual of (R + x S) under KW(∂Λ) = S + x R`',
      ],
    },
    source: `model  ℤ₂ gauge theory with a boundary between its two condensates

given  Λ  : square lattice on a cylinder (circumference L, height W)
given  ∂Λ : boundary of Λ at y = 0 with dangling edges d_i
given  ∂top : smooth termination of Λ at y = W
given  J  : positive integer
given  x, κ₁, κ₂ : small parameter

define bulk ≔ gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J
define R    ≔ boundary terms of bulk at ∂Λ condensing {1, e}
define S    ≔ boundary terms of bulk at ∂Λ condensing {1, m}

define H₀ ≔ bulk − R
define H  ≔ H₀ − x S − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}

claim  H : Hermitian, local
claim  dual of (R + x S) under KW(∂Λ) = S + x R      -- 边界链在 x = 1 自对偶

-- 同一个算符的逐项手写版本，由内核按正规形确认两种写法相同
define H_explicit ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
claim  H = H_explicit

-- 一行一个理论：拓扑序层面的组合由类型器直接算出
define 𝒟 ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)
claim  𝒟 = D(ℤ₂)

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
       in the sector where every conserved A_v, B_p equals +1`,
    outputs: {
      explain: `$ weylc explain examples/toric_gauge_combinators.weyl
J          : positive integer, exact
x          : real number, exact
κ₁         : real number, exact
κ₂         : real number, exact
A          : Hermitian operator, support {h@(-1,0), d, h, u}, exact
B          : Hermitian operator, support {h, u, h@(0,1), u@(1,0)}, exact
bulk       : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), exact
P          : Hermitian operator, support {d, h, d@(1,0)}, exact
R          : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), ∂Λ condenses {1, e}, exact
Hfix1      : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, exact
S          : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), ∂Λ condenses {1, m}, exact
Hfix2      : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), u@(1,0)}, exact
H₀         : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), ∂Λ condenses {1, e}, exact
H          : model on Λ, topological order D(ℤ₂) at x = 0, κ₁ = 0, κ₂ = 0, ∂Λ condenses {1, e}, exact
H_explicit : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, exact
H_eff      : Hermitian operator, support {h@(-1,0), d, h, u, h@(0,1), d@(1,0), u@(1,0)}, + O(x^15)
𝒟 : topological order condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂) with anyons {1, e₂, m₁m₂, m₁f₂}

-- core theories
theory SurfaceModel: 3 object(s), 7 generator(s), 0 rule(s), 0 derive(s)

-- sources of error
H_eff:
  truncation O(x^15) (form of the remainder only)`,
      check: `$ weylc check examples/toric_gauge_combinators.weyl
ok: \`examples/toric_gauge_combinators.weyl\` passed all static checks`,
    },
  },
  {
    id: 'quantum-double',
    filename: 'examples/quantum_double_boundary.weyl',
    badge: { zh: '非阿贝尔 D(G) & Lean 4', en: 'Non-Abelian D(G) & Lean 4' },
    title: {
      zh: '有限群量子双模型 D(G) 与子群 K 型有能隙边界',
      en: 'Quantum Double D(G) with a Subgroup-K Gapped Boundary',
    },
    tagline: {
      zh: '对任意有限群 G 与子群 K 书写量子双哈密顿量：有限实例交内核精确核验，一般命题交 Lean 4 证明。',
      en: 'Write group-generic quantum double Hamiltonians: verify finite instances in the exact kernel and prove general theorems in Lean 4.',
    },
    physicsSummary: {
      zh: '半平面 ℂ[G] 上的量子双模型与子群 K 型边界：在 S₃ 上精确核验，并将一般群的对易命题交给 Lean 4。',
      en: 'Quantum double D(G) on a half-plane with subgroup-K boundary: checked exactly on S₃, with the general commutation theorem sent to Lean 4.',
    },
    hamiltonianTex:
      'H = -\\sum_{v \\notin \\partial\\Lambda} A_v - \\sum_p B_p - \\sum_{v \\in \\partial\\Lambda} A_v^K - \\sum_{l \\in \\partial\\Lambda} T_l^K',
    highlights: {
      zh: [
        '群泛型建模：直接写 `given G : finite group` 与 `|g⟩ : basis of ℂ[G]`',
        '支持声明群表示、投影算符、Lagrangian 代数凝聚与柱面基态简并度公式',
        '实例验证（`check`）与形式证明（`theorem ... falsify on`）自然衔接',
      ],
      en: [
        'Group-generic modeling with `given G : finite group` and `|g⟩ : basis of ℂ[G]`',
        'Expresses representations, projectors, Lagrangian algebras, and cylinder GSD',
        'Bridges finite exact checks (`check`) and formal proofs (`theorem ... falsify on`)',
      ],
    },
    source: `model  quantum double D(G) with a gapped boundary of type K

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

check  all claims for G = S₃, K ∈ subgroups(S₃)        -- 有限实例，内核精确计算
theorem for all G, K :  [A_v^K, T_l^K] = 0
        falsify on G ∈ {ℤ₂, S₃, D₄}                    -- 一般命题，交 Lean 后端`,
    outputs: {
      explain: `$ weylc explain examples/quantum_double_boundary.weyl
Unverified model data from Rust. Run \`weylc run\` for Lean checks.
claim 1: A_v^g : unitary
  for every G: not established here; a general statement needs a theorem
  computed exactly on: S₃
claim 2: g ↦ A_v^g : representation of G
  for every G: not established here; a general statement needs a theorem
  computed exactly on: S₃
claim 3: A_v : projector
  for every G: the average of the unitary representation \`A_v^g\` over \`G\` is a Hermitian projector (given claim 2, claim 1)
  computed exactly on: S₃
claim 4: B_p : projector
  for every G: a projector onto a set of configurations, by construction
  computed exactly on: S₃
claim 5: A_v^K : projector
  for every G: the average of the unitary representation \`A_v^g\` over \`K\` is a Hermitian projector (given claim 2, claim 1)
  computed exactly on: S₃ (all 6 choices of the subgroup)
claim 6: T_l^K : projector
  for every G: a sum of the orthogonal projectors \`T^h\` over distinct elements
  computed exactly on: S₃ (all 6 choices of the subgroup)
claim 7: all terms of H commute
  for every G: not established here; a general statement needs a theorem
  computed exactly on: S₃ (all 6 choices of the subgroup)
claim 8: ∂Λ condenses 𝒜(K) : Lagrangian algebra of 𝒞
  for every G: not established here; a general statement needs a theorem
  computed exactly on: S₃ (all 6 choices of the subgroup)
claim 9: dim ground space on a cylinder with boundaries K, K′ = Σ_{a} n_a(K) n_a(K′)
  for every G: not established here; a general statement needs a theorem
  computed exactly on: S₃ (all 6 choices of the subgroup)`,
      check: `$ weylc check examples/quantum_double_boundary.weyl
ok: \`examples/quantum_double_boundary.weyl\` passed all static checks`,
    },
  },
  {
    id: 'ribbon-composition',
    filename: 'examples/ribbon_composition.weyl',
    badge: {
      zh: '带状算符',
      en: 'Ribbon operators',
    },
    title: {
      zh: 'S₃ 上的固定通量与端点复合',
      en: 'Fixed flux and endpoint composition on S₃',
    },
    tagline: {
      zh: '同一个子群投影子，为什么会给出不同的带状算符系数？',
      en: 'Why does one subgroup projector give two different sets of ribbon coefficients?',
    },
    physicsSummary: {
      zh: '对二阶子群，p 和 q 的系数不同，投影到环面基态空间后却相同。',
      en: 'For an order-two subgroup, p and q differ in the ribbon basis and agree after projection onto the torus ground space.',
    },
    hamiltonianTex: "p \\ne q, \\qquad \\mathrm{ground}[p] = \\mathrm{ground}[q]",
    highlights: {
      zh: [
        '在 run 输出中找到两处 K = [0, 1]，对照各自的 representative 行。',
        'p 中的 [1,2] 系数为 1，q 中该系数为 0。端点复合会按第二个标签共轭变换通量。',
      ],
      en: [
        'Find both entries for K = [0, 1] in the run output and compare their representative lines.',
        'The coefficient at [1,2] is 1 in p and 0 in q. Endpoint composition conjugates the flux by the second label.',
      ],
    },
    source: `model  ribbon transport on a torus

given  G : finite group
given  K : subgroup of G
given  p : unknown coefficients of Ribbon(G, fixed)
given  q : unknown coefficients of Ribbon(G, endpoint)

solve for p such that  p = (Σ_{x,y ∈ G} F[x,y]) A[K]  for G = S₃
solve for q such that  q = (Σ_{x,y ∈ G} F[x,y]) A[K],  ground[q] = ground[Σ_{x ∈ K,y ∈ G} F[x,y]]  for G = S₃`,
    outputs: {
      run: `$ weylc run examples/ribbon_composition.weyl
solve for p on G = S₃, K = [0]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for p on G = S₃, K = [0, 1]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,0]=1 [1,1]=1 [1,2]=1 [1,3]=1 [1,4]=1 [1,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for p on G = S₃, K = [0, 1, 2, 3, 4, 5]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,0]=1 [1,1]=1 [1,2]=1 [1,3]=1 [1,4]=1 [1,5]=1 [2,0]=1 [2,1]=1 [2,2]=1 [2,3]=1 [2,4]=1 [2,5]=1 [3,0]=1 [3,1]=1 [3,2]=1 [3,3]=1 [3,4]=1 [3,5]=1 [4,0]=1 [4,1]=1 [4,2]=1 [4,3]=1 [4,4]=1 [4,5]=1 [5,0]=1 [5,1]=1 [5,2]=1 [5,3]=1 [5,4]=1 [5,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for p on G = S₃, K = [0, 2]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [2,0]=1 [2,1]=1 [2,2]=1 [2,3]=1 [2,4]=1 [2,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for p on G = S₃, K = [0, 3, 4]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [3,0]=1 [3,1]=1 [3,2]=1 [3,3]=1 [3,4]=1 [3,5]=1 [4,0]=1 [4,1]=1 [4,2]=1 [4,3]=1 [4,4]=1 [4,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for p on G = S₃, K = [0, 5]: Ribbon(G, fixed), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: p [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [5,0]=1 [5,1]=1 [5,2]=1 [5,3]=1 [5,4]=1 [5,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0, 1]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,0]=1 [1,1]=1 [2,4]=1 [2,5]=1 [5,2]=1 [5,3]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0, 1, 2, 3, 4, 5]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,0]=1 [1,1]=1 [1,2]=1 [1,3]=1 [1,4]=1 [1,5]=1 [2,0]=1 [2,1]=1 [2,2]=1 [2,3]=1 [2,4]=1 [2,5]=1 [3,0]=1 [3,1]=1 [3,2]=1 [3,3]=1 [3,4]=1 [3,5]=1 [4,0]=1 [4,1]=1 [4,2]=1 [4,3]=1 [4,4]=1 [4,5]=1 [5,0]=1 [5,1]=1 [5,2]=1 [5,3]=1 [5,4]=1 [5,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0, 2]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,3]=1 [1,5]=1 [2,0]=1 [2,2]=1 [5,1]=1 [5,4]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0, 3, 4]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [3,0]=1 [3,1]=1 [3,2]=1 [3,3]=1 [3,4]=1 [3,5]=1 [4,0]=1 [4,1]=1 [4,2]=1 [4,3]=1 [4,4]=1 [4,5]=1
  note: 1 Gröbner basis by exact arithmetic
solve for q on G = S₃, K = [0, 5]: Ribbon(G, endpoint), 36 unknowns, 0 after linear elimination
  1 solution(s) in 1 orbit(s); complete for the stated equations
    orbit of 1: no matching boundary identified
      representative: q [0,0]=1 [0,1]=1 [0,2]=1 [0,3]=1 [0,4]=1 [0,5]=1 [1,2]=1 [1,4]=1 [2,1]=1 [2,3]=1 [5,0]=1 [5,5]=1
  note: 1 Gröbner basis by exact arithmetic`,
      check: `$ weylc check examples/ribbon_composition.weyl
ok: \`examples/ribbon_composition.weyl\` passed all static checks`,
    },
  },
  {
    id: 'ribbon-boundary',
    filename: 'examples/ribbon_boundary.weyl',
    badge: { zh: '一致性反解 & 定理证明', en: 'Solve & Automated Proof' },
    title: {
      zh: '从一致性条件反解 Ribbon(G) 边界代数',
      en: 'Solve Ribbon(G) Boundary Algebras from Consistency Conditions',
    },
    tagline: {
      zh: '用 `unknown` 与 `solve` 求解幂等性与模不变条件，并用 `theorem` 在 Lean 4 中自动证明 SSB 边界族。',
      en: 'Use `unknown` and `solve` to find idempotent S/T-invariant boundary solutions, then prove the general SSB family in Lean 4.',
    },
    physicsSummary: {
      zh: '在 Ribbon(G) 基上反解幂等与模不变边界代数，并将子群边界族 ssb_boundary 交由 Lean 4 自动证明。',
      en: 'Solves for idempotent, S/T-invariant boundary algebras in Ribbon(G) and proves the general subgroup family ssb_boundary in Lean 4.',
    },
    hamiltonianTex:
      'a^2 = a, \\qquad a\\,\\Omega = \\Omega, \\qquad S[a] = a, \\qquad T[a] = a',
    highlights: {
      zh: [
        '使用 `given a : unknown` 与 `solve for a such that ...` 声明代数反解目标',
        '内置 `weylc theorem` 命令自动在 {S₃, D₄, Q₈, A₄} 上做反例预检并搜索 Lean 4 证明',
        '所有证明脚本与策略步数写入可重放 JSONL 日志，最终由 Lean 4 内核独立判决',
      ],
      en: [
        'Declares algebraic inverse problems with `given a : unknown` and `solve for a such that ...`',
        'Built-in `weylc theorem` falsifies on {S₃, D₄, Q₈, A₄} before searching Lean 4 proofs',
        'Proof search logs to replayable JSONL and is ultimately decided by the Lean 4 kernel',
      ],
    },
    source: `model  boundaries of the quantum double D(G) from the consistency conditions

given  G : finite group
given  a : unknown coefficients of Ribbon(G)

solve for a such that  a a = a,  a Ω = Ω,  S[a] = a,  T[a] = a   modulo G   for G ∈ {ℤ₂, S₃}

theorem ssb_boundary:
  for all G : finite group,  H : subgroup of G
  define A ≔ 1/|H| Σ_{h₁, h₂ ∈ H} F[h₁, h₂]        -- F[g, h] is the basis of Ribbon(G)
  define Ω ≔ 1/|G| Σ_{h ∈ G} F[1, h]
  claim  A A = A
  claim  A Ω = Ω
  claim  S[A] = A   and   T[A] = A
  prove automatically within 2 h
  falsify on G ∈ {S₃, D₄, Q₈, A₄}`,
    outputs: {
      theorem: `$ weylc theorem
theorem modular_relations:
  for all G : finite group
  claim  for all g, h ∈ G:  S[S[S[S[F[g, h]]]]] = F[g, h]
  falsify on G ∈ {Z₂, S₃, D₄, Q₈}

theorem ssb_boundary:
  for all G : finite group,  H : subgroup of G
  claim  A[H] A[H] = A[H]
  claim  A[H] Ω = Ω
  claim  S[A[H]] = A[H]
  claim  T[A[H]] = A[H]
  prove automatically within 120 min
  falsify on G ∈ {S₃, D₄, Q₈, A₄}`,
      check: `$ weylc check examples/ribbon_boundary.weyl
ok: \`examples/ribbon_boundary.weyl\` passed all static checks`,
    },
  },
  {
    id: 'hubbard-sw',
    filename: 'examples/hubbard_dimer_sw.weyl',
    badge: { zh: 'Schrieffer–Wolff & 对称约化', en: 'Schrieffer–Wolff & Symmetry Reduction' },
    title: {
      zh: 'Hubbard 二聚体的超交换：对称约化 Schrieffer–Wolff 展开',
      en: 'Superexchange in the Hubbard Dimer: Symmetry-Reduced Schrieffer–Wolff',
    },
    tagline: {
      zh: '按有限群 𝒢 与自旋转动 𝒮 自动约化有效哈密顿量，并由不共享代码的 Fock 空间裁判核对。',
      en: 'Reduces the effective Hamiltonian under finite symmetry 𝒢 and SU(2) spin rotations 𝒮, checked by an independent Fock-space oracle.',
    },
    physicsSummary: {
      zh: '两格点 Hubbard 模型在 U 为单位下对跃迁 t 展开：展开仅存储 𝒢 轨道代表元，输出 7 个不变算符基及 P₀ 多重态计数，四阶重现精确单重态能量。',
      en: 'Two-site Hubbard model expanded in t with U = 1: stores only 𝒢 orbit representatives, reports 7 invariant operators and P₀ spin multiplets, and reproduces the exact singlet energy through t⁴.',
    },
    hamiltonianTex:
      'H = U \\sum_i n_{i\\uparrow} n_{i\\downarrow} - t \\sum_{\\sigma} \\left( c^\\dagger_{1\\sigma} c_{2\\sigma} + \\mathrm{h.c.} \\right), \\qquad H_{\\mathrm{eff}} = e^{S} H e^{-S}',
    highlights: {
      zh: [
        '费米子表达式的厄米性、对称不变性与对易声明由精确 CAR 正规序与有限群闭包判定',
        '按 𝒢（8 阶）与自旋转动 𝒮 自动约化有效算符，并给出基态空间 P₀ 的多重态分解',
        '`compare … with exact spectrum` 在模算术下逐流形核对块对角性、加权迹与劈裂矩',
      ],
      en: [
        'Hermiticity, symmetry invariance, and commutators are decided by exact CAR normal ordering and finite-group closure',
        'Reduces H_eff over 𝒢 (order 8) and SU(2) spin rotations 𝒮, counting couplings on P₀',
        '`compare … with exact spectrum` checks block diagonality, weighted traces, and splitting moments in modular arithmetic',
      ],
    },
    source: `model  Hubbard dimer: superexchange by a Schrieffer-Wolff expansion

units  U = 1
given  Λ : open chain of 2 sites
given  c↑, c↓ : fermion on vertices(Λ)
given  U : energy
given  t : small parameter
given  𝒢 : symmetry generated by P, S
       with P : (c↑_i, c↓_i) ↦ (c↑_{3−i}, c↓_{3−i}),
            S : (c↑_i, c↓_i) ↦ (c↓_i, − c↑_i)
given  𝒮 : spin rotations of (c↑, c↓)

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_i (c↑†_i c↑_{i+1} + c↑†_{i+1} c↑_i + c↓†_i c↓_{i+1} + c↓†_{i+1} c↓_i)
define H  ≔ H₀ + V

claim  H : Hermitian
claim  H : invariant under 𝒢
claim  H : invariant under 𝒮
claim  [c↑†_i c↑_i c↓†_i c↓_i, c↑†_i c↑_i] = 0

expand H_eff ≔ SW of H around H₀ to O(t⁵)

compare H_eff with exact spectrum`,
    outputs: {
      explain: `$ weylc explain examples/hubbard_dimer_sw.weyl
U     : real number, exact
t     : real number, exact
H₀    : Hermitian operator, support {i}, exact
V     : Hermitian operator, support {i, i@(1,0)}, exact
H     : Hermitian operator, support {i, i@(1,0)}, exact
H_eff : Hermitian operator, support {i, i@(1,0)}, + O(t^5)

-- core theories
theory SurfaceModel: 2 object(s), 5 generator(s), 0 rule(s), 0 derive(s)

-- sources of error
H_eff:
  truncation O(t^5) (form of the remainder only)`,
      check: `$ weylc check examples/hubbard_dimer_sw.weyl
ok: \`examples/hubbard_dimer_sw.weyl\` passed all static checks`,
      run: `$ weylc run examples/hubbard_dimer_sw.weyl
model: Hubbard dimer: superexchange by a Schrieffer-Wolff expansion
sir: 0 term template(s), 3 derive node(s)
cluster [H_eff]: 4 fermion mode(s), 0 boson mode(s), 0 spin(s), perturbation in (t)
H_eff = H₀ + … through total order 4:
  t · [−c↑†_1 c↑_2 − c↑†_1 c↓†_1 c↑_1 c↓_2 + …]
  t² · [−2 c↑†_1 c↓†_1 c↑_1 c↓_1 − 2 c↑†_1 c↓†_1 c↑_2 c↓_2 + 2 c↑†_1 c↓†_2 c↑_1 c↓_2 − …]
  t⁴ · [8 c↑†_1 c↓†_1 c↑_1 c↓_1 + 8 c↑†_1 c↓†_1 c↑_2 c↓_2 − 8 c↑†_1 c↓†_2 c↑_1 c↓_2 + …]
  reduced by 𝒢 (order 8), 7 invariant operators:
  expanded on orbit representatives of 𝒢 (largest operator stored: 8 terms)
    O1 = c↑†_1 c↑_2 + c↓†_1 c↓_2 + c↑†_2 c↑_1 + c↓†_2 c↓_1
    …
    O7 = c↑†_1 c↓†_2 c↓_1 c↑_2 + c↓†_1 c↑†_2 c↑_1 c↓_2
  on P₀ (9 states = 2·0 ⊕ 2·½ ⊕ 1 under 𝒮) the symmetry allows 7 independent couplings; H_eff uses 3
  t · [−O1 − O2 − 2 O3]
  t² · [−2 O4 − 2 O5 + 2 O6 − 2 O7]
  t⁴ · [8 O4 + 8 O5 − 8 O6 + 8 O7]
SW checks cover modular trace identities and splitting moments on the sampled parameter rays and H₀ manifolds.
verdict [oracle.sw_spectrum]: Pass
error budget of H_eff:
  truncation O(t^5) (form of the remainder only)
  no bound on the total`,
    },
  },
  {
    id: 'spin-symbolic-sw',
    filename: 'examples/spin_symbolic_sw.weyl',
    badge: { zh: '符号 H₀ & SU(2) 流形', en: 'Symbolic H₀ & SU(2) Manifold' },
    title: {
      zh: '符号分母 SW 与低能 SU(2) 自旋流形提取',
      en: 'Symbolic-Denominator SW & Low-Energy SU(2) Spin Manifold',
    },
    tagline: {
      zh: '不代入数值 U，在分母中保留精确符号，由 `spin_manifold` 投影并验证 J₂ = 4/U 与 J₄ = −16/U³。',
      en: 'Keep U symbolic in SW denominators, project onto the N = 2 SU(2) manifold with `spin_manifold`, and verify J₂ = 4/U and J₄ = −16/U³.',
    },
    physicsSummary: {
      zh: '在排斥区（参考点 U = 3）投影出 4 维低能自旋流形（单重态 + 三重态），自动记录定义域 U > 0、U ≠ 0 并精确核验二阶与四阶 S₁·S₂ 耦合与迹矩。',
      en: 'Selects the 4-state repulsive ground manifold (singlet + triplet) at reference U = 3, tracks the domain U > 0, U ≠ 0, and verifies exact rational-function S₁·S₂ couplings and trace moments.',
    },
    hamiltonianTex:
      'J_2(U) = \\frac{4}{U}, \\qquad J_4(U) = -\\frac{16}{U^3}, \\qquad \\operatorname{Tr}(M^2)_{t^4} = J_2^2',
    highlights: {
      zh: [
        '在 `H₀` 中保留符号 `U`，无需先设 `units U = 1`',
        '`spin_manifold(H_eff, 2, U, 3)` 给出精确有理函数系数与形式有效域（`U > 0`、`U ≠ 0`）',
        '`spin_dot` 与 `spin_moment` 支持直接写精确等式 `claim J2 = 4/U`、`claim T4 = J2²`',
      ],
      en: [
        'Keeps `U` symbolic in `H₀` without setting `units U = 1`',
        '`spin_manifold(H_eff, 2, U, 3)` extracts exact rational-function blocks and records domain conditions (`U > 0`, `U ≠ 0`)',
        '`spin_dot` and `spin_moment` support executable exact claims such as `claim J2 = 4/U` and `claim T4 = J2²`',
      ],
    },
    source: `model  Half-filled Hubbard dimer in the repulsive regime

given  Λ : open chain of 2 sites
given  c↑, c↓ : fermion on vertices(Λ)
given  U : real
given  t : small parameter
given  𝒮 : spin rotations of (c↑, c↓)

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_i (c↑†_i c↑_{i+1} + c↑†_{i+1} c↑_i + c↓†_i c↓_{i+1} + c↓†_{i+1} c↓_i)
define H  ≔ H₀ + V
claim  H : invariant under 𝒮
expand H_eff ≔ SW of H around H₀ to O(t⁵)
define M ≔ spin_manifold(H_eff, 2, U, 3)
define J2 ≔ spin_dot(M, 1, 2)
define J4 ≔ spin_dot(M, 1, 4)
define T4 ≔ spin_moment(M, 2, 4)
claim  J2 = 4/U
claim  J4 = −16/U³
claim  T4 = J2²
compare H_eff with exact spectrum`,
    outputs: {
      run: `$ weylc run --hide-effective examples/spin_symbolic_sw.weyl
model: Half-filled Hubbard dimer in the repulsive regime
sir: 0 term template(s), 4 derive node(s)
cluster [H_eff]: 4 fermion mode(s), 0 boson mode(s), 0 spin(s), perturbation in (t)
M from H_eff at N=2, order 4: 4 states, 2 SU(2) matrix units
  2S=0: 1 copies, metric diag(1/2)
  2S=2: 1 copies, metric diag(1)
  reference U = 3
  requires U ≠ 0
  requires U > 0
  powers in (t)
  powers [0], coefficients of (S₁·S₂)^k: [0, 0]
  powers [1], coefficients of (S₁·S₂)^k: [0, 0]
  powers [2], coefficients of (S₁·S₂)^k: [-1/U, 4/U]
  powers [4], coefficients of (S₁·S₂)^k: [4/U^3, -16/U^3]
J2 = 4/U (exact coefficient)
J4 = -16/U^3 (exact coefficient)
T4 = 16/U^2 (exact coefficient)
SW checks cover modular trace identities and splitting moments on the sampled parameter rays and H₀ manifolds.
verdict [oracle.sw_spectrum]: Pass
verdict [3 exchange coefficient claims]: Pass
error budget of H_eff:
  truncation O(t^5) (form of the remainder only)
  no bound on the total`,
      explain: `$ weylc explain examples/spin_symbolic_sw.weyl
U     : real number, exact
t     : real number, exact
H₀    : Hermitian operator, support {i}, exact
V     : Hermitian operator, support {i, i@(1,0)}, exact
H     : Hermitian operator, support {i, i@(1,0)}, exact
H_eff : Hermitian operator, support {i, i@(1,0)}, + O(t^5)
M     : Hermitian operator, support {i, i@(1,0)}, + O(t^5)
J2    : real number, exact
J4    : real number, exact
T4    : real number, exact

-- core theories
theory SurfaceModel: 2 object(s), 9 generator(s), 0 rule(s), 0 derive(s)

-- sources of error
H_eff, M:
  truncation O(t^5) (form of the remainder only)`,
      check: `$ weylc check examples/spin_symbolic_sw.weyl
ok: \`examples/spin_symbolic_sw.weyl\` passed all static checks`,
    },
  },
  {
    id: 'la2cuo4-spin-wave',
    filename: 'examples/la2cuo4_spin_wave.weyl',
    badge: { zh: '晶格 SW & 实验反演', en: 'Lattice SW & Data Inference' },
    title: {
      zh: 'La₂CuO₄ 自旋波：四阶 Hubbard 展开、最小二乘反演与 AIC 模型比对',
      en: 'La₂CuO₄ Spin Waves: 4th-Order Lattice SW, Least-Squares Fit & AIC Comparison',
    },
    tagline: {
      zh: '从半满正方 Hubbard 晶格自动推导四阶自旋交换与环交换，拟合 10 K / 295 K 中子散射数据并与二阶最近邻模型作 AIC 比对。',
      en: 'Derives 4th-order square-lattice Hubbard exchange and ring exchange, fits 10 K and 295 K neutron data, and compares against 2nd-order exchange by ΔAIC.',
    },
    physicsSummary: {
      zh: '在周期正方晶格上以连通团簇 SW 算至 t⁴/U³，通过 spin_wave_dispersion 拟合 Coldea 等人的非弹性中子散射数据，在 10 K 给出 (t, U) = (0.306, 2.294) eV 且 ΔAIC = 31.84 支持四阶模型。',
      en: 'Runs linked-cluster SW on the periodic square lattice through t⁴/U³, fits Coldea et al. inelastic neutron data via spin_wave_dispersion, obtaining (t, U) = (0.306, 2.294) eV at 10 K with ΔAIC = 31.84 favoring 4th order.',
    },
    hamiltonianTex:
      '(t, U)_{10\\,\\mathrm{K}} = (0.306,\\, 2.294)\\,\\mathrm{eV}, \\qquad \\Delta\\mathrm{AIC} = 31.84',
    highlights: {
      zh: [
        '平移不变正方晶格上的连通团簇 SW（20 个对称等价团簇，最大 5 格点）并由独立有限片裁判核验',
        '支持带物理单位的数据表（`rlu`、`meV` 与 `units U = 1 eV`）及最小二乘参数区间估计',
        '`compare ω against ω_nn` 同时给出纯实验误差与含理论截断诊断两种口径的 ΔAIC 判定',
      ],
      en: [
        'Linked-cluster SW on the periodic square lattice (20 symmetry-inequivalent clusters up to 5 sites), verified by the independent finite-patch oracle',
        'Supports unit-bearing datasets (`rlu`, `meV` with `units U = 1 eV`) and profile-χ² least-squares intervals',
        '`compare ω against ω_nn` reports ΔAIC both with data uncertainty alone and with theory truncation diagnostics',
      ],
    },
    source: `model  La₂CuO₄ spin waves from the half-filled square Hubbard model

units  U = 1 eV
given  Λ : square lattice on a torus (L by M)
given  c↑, c↓ : fermion on vertices(Λ)
given  U : energy
given  t : small parameter
given  𝒮 : spin rotations of (c↑, c↓)

define H₀ ≔ U Σ_i c↑†_i c↑_i c↓†_i c↓_i
define V  ≔ − t Σ_⟨i,j⟩ (c↑†_i c↑_j + c↑†_j c↑_i + c↓†_i c↓_j + c↓†_j c↓_i)
define H  ≔ H₀ + V

claim  H : Hermitian

expand H_eff ≔ SW of H around H₀ to O(t⁵)

expand H_nn ≔ SW of H around H₀ to O(t³)
compare H_eff with exact spectrum

define ω ≔ spin_wave_dispersion(H_eff, 118/100)
define ω_nn ≔ spin_wave_dispersion(H_nn, 118/100)

given LCO_K10 : data from "la2cuo4_spin_wave_10k.dat" with columns kx in rlu, ky in rlu, E ± sigma in meV
given LCO_K295 : data from "la2cuo4_spin_wave_295k.dat" with columns kx in rlu, ky in rlu, E ± sigma in meV

estimate (t, U) from ω with E of LCO_K10 by least squares
estimate (t, U) from ω with E of LCO_K295 by least squares
compare ω against ω_nn with E of LCO_K10 at U = 22/10
compare ω with E of LCO_K10 at t = 3/10, U = 22/10 within 2σ`,
    outputs: {
      run: `$ weylc run --hide-effective examples/la2cuo4_spin_wave.weyl
model: La₂CuO₄ spin waves from the half-filled square Hubbard model
sir: 0 term template(s), 9 derive node(s)
lattice [H_eff]: 2 fermion mode(s), 0 boson mode(s), 0 spin(s) per site, perturbation in (t); linked clusters on a periodic box of 6×6 cells
lattice [H_nn]: 2 fermion mode(s), 0 boson mode(s), 0 spin(s) per site, perturbation in (t); linked clusters on a periodic box of 4×4 cells
SW checks cover modular trace identities and splitting moments on the sampled parameter rays and H₀ manifolds.
verdict [oracle.sw_spectrum]: Pass
verdict [infer.least_squares]: Pass
verdict [infer.least_squares]: Pass
verdict [compare.models]: Pass
verdict [compare.data]: Pass
data: ω against E of LCO_K10 (5 row(s) of la2cuo4_spin_wave_10k.dat, sha256 e410c8962dc2): χ² = 4.531 with the uncertainty of the data (p = 4.757e-1), 0.022 with the theory diagnostic added (p = 1.000e0); consistent at 2σ
models: ω against ω_nn with E of LCO_K10 (5 row(s) of la2cuo4_spin_wave_10k.dat, sha256 e410c8962dc2): ΔAIC is 31.844 with the uncertainty of the data and 12.441 with the theory diagnostics added; AIC prefers ω (threshold ΔAIC ≥ 4)
estimate: t = 0.306194 in [0.289605, 0.342411] at 2σ; U = 2.294253 in [1.933477, 3.077268] at 2σ from ω against E of LCO_K10: χ² = 3.155 over 3 degree(s) of freedom; consistent at 2σ
estimate: t = 0.333925 in [0.292168, 0.512855] at 2σ; U = 2.983945 in [2.105954, 7.733672] at 2σ from ω against E of LCO_K295: χ² = 0.495 over 3 degree(s) of freedom; consistent at 2σ`,
      explain: `$ weylc explain examples/la2cuo4_spin_wave.weyl
U                 : real number, exact
t                 : real number, exact
H₀                : Hermitian operator, support {i}, exact
V                 : Hermitian operator, support {i, j}, exact
H                 : Hermitian operator, support {i, j}, exact
H_eff             : Hermitian operator, support {i, j}, + O(t^5)
H_nn              : Hermitian operator, support {i, j}, + O(t^3)
ω                 : real number + O(t^5)
ω_nn              : real number + O(t^3)
t @ E of LCO_K10  : real number ± σ (extrapolated: Epi{TruncationAt(t^5), least squares against E of LCO_K10})
U @ E of LCO_K10  : real number ± σ (extrapolated: Epi{TruncationAt(t^5), least squares against E of LCO_K10})
t @ E of LCO_K295 : real number ± σ (extrapolated: Epi{TruncationAt(t^5), least squares against E of LCO_K295})
U @ E of LCO_K295 : real number ± σ (extrapolated: Epi{TruncationAt(t^5), least squares against E of LCO_K295})`,
      check: `$ weylc check examples/la2cuo4_spin_wave.weyl
ok: \`examples/la2cuo4_spin_wave.weyl\` passed all static checks`,
    },
  },
  {
    id: 'altermagnet-selection',
    filename: 'altermagnet_minimal.weyl',
    badge: { zh: '自旋群 & 选择定则', en: 'Spin Groups & Selection Rules' },
    title: {
      zh: 'd 波交错磁体：不可约表示、节线与响应张量的选择定则',
      en: 'd-Wave Altermagnet: Irreps, Nodal Lines and Selection Rules for Response Tensors',
    },
    tagline: {
      zh: '自旋群写作 [R_spin ‖ R_space]，每条对称性声明都由表示论精确判定。',
      en: 'Spin groups are written [R_spin ‖ R_space], and every symmetry claim is decided exactly by representation theory.',
    },
    physicsSummary: {
      zh: '方格上的 d 波交错磁体：劈裂函数属于 4/mmm 的 B₁g，净磁矩与反常霍尔电导为零，而 d 波自旋电导被允许。',
      en: 'A d-wave altermagnet on the square lattice: the splitting is B₁g of 4/mmm, the net moment and the anomalous Hall conductivity vanish, and the d-wave spin conductivity is allowed.',
    },
    hamiltonianTex:
      '\\Delta(\\mathbf{k}) = 4 t_J \\left( \\cos k_x a - \\cos k_y a \\right), \\qquad \\mathcal{G} = \\langle [E \\,\\|\\, mmm],\\ [C_{2\\perp} \\,\\|\\, C_{4z}],\\ [\\mathcal{T}_s C_{2\\perp} \\,\\|\\, \\mathcal{T}_r] \\rangle',
    highlights: {
      zh: [
        '`claim Δ : B₁g of 4/mmm` 由特征标投影算出，写错表示会报 E0520',
        '节线声明通过把函数精确限制到该线上判定',
        '张量分量为零或允许由群平均的不变子空间判定；换成铁磁体的群，结论随之翻转',
      ],
      en: [
        '`claim Δ : B₁g of 4/mmm` is computed by character projection; a wrong irrep reports E0520',
        'A nodal-line claim is decided by restricting the function to the line exactly',
        'Vanishing or allowed tensor components come from the group-averaged invariant subspace; with a ferromagnetic group the verdicts flip',
      ],
    },
    source: `model  d-wave altermagnet on the square lattice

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
claim  σˢ_xx − σˢ_yy : allowed`,
    outputs: {
      explain: `$ weylc explain altermagnet_minimal.weyl
t   : real number, exact
t_J : real number, exact
ε   : real number, exact
J   : real number, exact
Δ   : real number, exact`,
      check: `$ weylc check altermagnet_minimal.weyl
ok: \`altermagnet_minimal.weyl\` passed all static checks`,
    },
  },
  {
    id: 'mode-algebras',
    filename: 'examples/holstein_majorana_algebra.weyl',
    badge: { zh: '费米子 · 玻色子 · Majorana', en: 'Fermions · Bosons · Majoranas' },
    title: {
      zh: 'Holstein 耦合与 Majorana 链：CAR ⊗ CCR 正规形',
      en: 'Holstein Coupling and a Majorana Chain: the CAR ⊗ CCR Normal Form',
    },
    tagline: {
      zh: '三种场共用一个精确正规形，厄米性与每条（反）对易声明都是算出来的。',
      en: 'Three kinds of fields share one exact normal form; Hermiticity and every (anti)commutator claim are computed.',
    },
    physicsSummary: {
      zh: '声子、电声耦合与 Majorana 链写在同一个模型里，编译器在分次张量积中做正规序。',
      en: 'Phonons, electron–phonon coupling and a Majorana chain in one model, normal-ordered by the compiler in the graded tensor product.',
    },
    hamiltonianTex:
      'H = \\omega \\sum_i a_i^\\dagger a_i + g \\sum_i n_i \\left( a_i + a_i^\\dagger \\right) + i t \\sum_i \\eta_i \\gamma_{i+1}',
    highlights: {
      zh: [
        '`[a_i, a†_i] = 1`、`[γ_i, γ_i]₊ = 2` 等声明按正则对易关系精确判定',
        '去掉 `i t η γ` 中的 i 或把 `a + a†` 换成 `a`，`claim H : Hermitian` 以 E0301 失败',
        '符号耦合常数作为对易不定元保留，不需要代入数值',
      ],
      en: [
        'Claims such as `[a_i, a†_i] = 1` and `[γ_i, γ_i]₊ = 2` are decided exactly from the canonical relations',
        'Dropping the i in `i t η γ`, or replacing `a + a†` by `a`, fails `claim H : Hermitian` with E0301',
        'Symbolic couplings are kept as commuting indeterminates; no numbers need to be substituted',
      ],
    },
    source: `model  Holstein coupling and a Majorana chain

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
claim  [i γ_i η_i, i η_j γ_j] = 0`,
    outputs: {
      explain: `$ weylc explain examples/holstein_majorana_algebra.weyl
ω    : real number, exact
g    : real number, exact
t    : real number, exact
H_ph : Hermitian operator, support {i}, exact
H_g  : Hermitian operator, support {i}, exact
H_K  : Hermitian operator, support {i, i@(1,0)}, exact
H    : Hermitian operator, support {i, i@(1,0)}, exact

-- core theories
theory SurfaceModel: 2 object(s), 5 generator(s), 0 rule(s), 0 derive(s)`,
      check: `$ weylc check examples/holstein_majorana_algebra.weyl
ok: \`examples/holstein_majorana_algebra.weyl\` passed all static checks`,
    },
  },
]

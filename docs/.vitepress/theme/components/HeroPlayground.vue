<script setup lang="ts">
import { ref, computed } from 'vue'
import WeylCodeBlock from './WeylCodeBlock.vue'
import { useLocale } from '../composables/useLocale'

const { pick } = useLocale()

type ModeId = 'toric' | 'combinators' | 'diagnostic'
const mode = ref<ModeId>('toric')

const views: Record<
  ModeId,
  {
    filename: string
    source: string
    output: string
  }
> = {
  toric: {
    filename: 'examples/toric_boundary.weyl',
    source: `model  Z₂ toric code with a rough boundary

given  Λ  : square lattice on a cylinder (circumference L, height W)
given  ∂Λ : boundary of Λ at y = 0 with dangling edges d_i
given  σ  : qubit on edges(Λ)
given  J  : positive integer
given  x, κ₁, κ₂ : small parameter

define A_v ≔ ∏_{l ∋ v} σˣ_l                    for v ∈ vertices(Λ)
define B_p ≔ ∏_{l ∈ ∂p} σᶻ_l                   for p ∈ plaquettes(Λ)
define P_i ≔ σᶻ_{d_i} σᶻ_{h_i} σᶻ_{d_{i+1}}      for i ∈ cells(∂Λ)

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define V  ≔ − x Σ_i σˣ_{d_i} − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}
define H  ≔ H₀ + V

claim  H : Hermitian, local
claim  ∂Λ condenses {1, e}   at x = 0, κ₁ = 0, κ₂ = 0

expand H_eff ≔ pCUT of H around H₀
       to O(x¹⁵) at κ₁ = κ₂ = 0,  to total order 10 in (x, κ₁, κ₂) otherwise
estimate (x_c, zν) from Δ by dlog-Padé in x`,
    output: `$ weylc explain examples/toric_boundary.weyl

J      : positive integer, exact
A      : Hermitian operator, support {h@(-1,0), d, h, u}, exact
B      : Hermitian operator, support {h, u, h@(0,1), u@(1,0)}, exact
P      : Hermitian operator, support {d, h, d@(1,0)}, exact
H₀     : Hermitian operator, support {h@(-1,0), d, h, u, ...}, exact
H      : Hermitian operator, support {h@(-1,0), d, h, u, ...}, exact
H_eff  : Hermitian operator, support {h@(-1,0), d, h, u, ...}, + O(x^15)
e₀     : power series in (x) + O(x^15)
ω      : power series in (x) + O(x^15)
Δ      : power series in (x) + O(x^15)
x_c    : real number ± σ (extrapolated: Epi{PadeSpread(dlog-Padé)})
zν     : real number ± σ (extrapolated: Epi{PadeSpread(dlog-Padé)})`,
  },
  combinators: {
    filename: 'examples/toric_gauge_combinators.weyl',
    source: `model  ℤ₂ gauge theory with a boundary between its two condensates

define bulk ≔ gauge ℤ₂ in (J · paramagnet on vertices(Λ)) with flux energy J
define R    ≔ boundary terms of bulk at ∂Λ condensing {1, e}
define S    ≔ boundary terms of bulk at ∂Λ condensing {1, m}

define H₀ ≔ bulk − R
define H  ≔ H₀ − x S − κ₁ Σ_i σᶻ_{d_i} − κ₂ Σ_i σᶻ_{h_i}

claim  dual of (R + x S) under KW(∂Λ) = S + x R
claim  H = H_explicit

define 𝒟 ≔ condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂)
claim  𝒟 = D(ℤ₂)`,
    output: `$ weylc explain examples/toric_gauge_combinators.weyl

bulk : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), exact
R    : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), ∂Λ condenses {1, e}, exact
S    : model on Λ, topological order D(ℤ₂), symmetry ℤ₂^(1), ∂Λ condenses {1, m}, exact
H    : model on Λ, topological order D(ℤ₂) at x = 0, κ₁ = 0, κ₂ = 0, ∂Λ condenses {1, e}, exact
𝒟    : topological order condense {1, e₁e₂} in D(ℤ₂) ⊠ D(ℤ₂) with anyons {1, e₂, m₁m₂, m₁f₂}`,
  },
  diagnostic: {
    filename: 'toric_continuous_J.weyl',
    source: `given  Λ  : square lattice on a cylinder (circumference L, height W)
given  σ  : qubit on edges(Λ)
given  J  : real number        -- non-integer J breaks equidistant H₀ spectrum
given  x  : small parameter

define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
define H  ≔ H₀ − x Σ_i σˣ_{d_i}

expand H_eff ≔ pCUT of H around H₀ to O(x¹⁵)`,
    output: `$ weylc check toric_continuous_J.weyl

error[E0412]: pCUT requires a provably equidistant unperturbed spectrum
  --> toric_continuous_J.weyl:6:15
   |
 6 | define H₀ ≔ − J Σ_v A_v − J Σ_p B_p − Σ_i P_i
   |               ^^^^^^^^^ term \`A\` has coupling \`J (continuous real)\` without a certified integer weight
   = help: declare the coupling as \`positive integer\` (assumption A3),
           or use SW with numeric level spacings`,
  },
}

const current = computed(() => views[mode.value])
</script>

<template>
  <div class="space-y-3">
    <!-- Mode switcher -->
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="px-3 py-1.5 rounded-md text-xs font-mono-code transition-colors cursor-pointer border"
        :style="
          mode === 'toric'
            ? 'background-color: var(--bg-card); border-color: var(--accent); color: var(--accent); font-weight: 600;'
            : 'background-color: transparent; border-color: var(--border-subtle); color: var(--text-muted);'
        "
        @click="mode = 'toric'"
      >
        {{ pick({ zh: 'Toric Code 边界展开', en: 'Toric Code pCUT' }) }}
      </button>

      <button
        type="button"
        class="px-3 py-1.5 rounded-md text-xs font-mono-code transition-colors cursor-pointer border"
        :style="
          mode === 'combinators'
            ? 'background-color: var(--bg-card); border-color: var(--accent); color: var(--accent); font-weight: 600;'
            : 'background-color: transparent; border-color: var(--border-subtle); color: var(--text-muted);'
        "
        @click="mode = 'combinators'"
      >
        gauge / condense
      </button>

      <button
        type="button"
        class="px-3 py-1.5 rounded-md text-xs font-mono-code transition-colors cursor-pointer border"
        :style="
          mode === 'diagnostic'
            ? 'background-color: var(--bg-card); border-color: var(--err); color: var(--err); font-weight: 600;'
            : 'background-color: transparent; border-color: var(--border-subtle); color: var(--text-muted);'
        "
        @click="mode = 'diagnostic'"
      >
        {{ pick({ zh: '编译期物理报错', en: 'Compile-time error' }) }}
      </button>
    </div>

    <!-- Dual pane -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div class="lg:col-span-7 flex flex-col">
        <WeylCodeBlock
          :code="current.source"
          language="weyl"
          :filename="current.filename"
          compact
          class="h-full"
        />
      </div>

      <div class="lg:col-span-5 flex flex-col">
        <WeylCodeBlock
          :code="current.output"
          language="terminal"
          filename="weylc"
          :show-line-numbers="false"
          compact
          class="h-full"
        />
      </div>
    </div>
  </div>
</template>

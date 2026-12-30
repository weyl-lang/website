<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    code: string
    language?: 'weyl' | 'terminal' | 'rust' | 'json' | 'bash'
    filename?: string
    showLineNumbers?: boolean
    compact?: boolean
  }>(),
  {
    language: 'weyl',
    showLineNumbers: true,
    compact: false,
  },
)

const copied = ref(false)

async function copyCode() {
  try {
    await navigator.clipboard.writeText(props.code)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    // ignore clipboard errors in restricted contexts
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

const WEYL_KEYWORDS = new Set([
  'model',
  'units',
  'given',
  'define',
  'claim',
  'check',
  'require',
  'expand',
  'solve',
  'estimate',
  'compare',
  'theorem',
  'theory',
  'rule',
  'transform',
  'derive',
  'realize',
  'for',
  'all',
  'with',
  'at',
  'in',
  'of',
  'around',
  'to',
  'from',
  'by',
  'and',
  'or',
  'where',
  'otherwise',
  'using',
  'through',
  'prove',
  'automatically',
  'within',
  'falsify',
  'such',
  'that',
  'modulo',
  'on',
  'as',
  'every',
  'conserved',
  'equals',
  'total',
  'order',
  'sector',
  'the',
  'starting',
  'against',
  'plus',
  'offset',
  'omitted',
  'interaction',
  'assumption',
  'backend',
  'seed',
  'samples',
  'under',
  'least',
  'squares',
  'data',
  'columns',
])

const WEYL_COMBINATORS = new Set([
  'gauge',
  'condense',
  'condenses',
  'conserves',
  'dual',
  'stack',
  'couple',
  'pCUT',
  'SW',
  'dlog-Padé',
  'fourier',
  'inverse_fourier',
  'doubleCylinder',
  'boundaryFields',
  'boundaryDensity',
  'spin_manifold',
  'spin_wave_dispersion',
  'spin_exchange',
  'spin_orbital',
  'spin_chirality',
  'ring_exchange',
  'spin_dot',
  'spin_moment',
  'spin_dimension',
  'spin_invariant_dimension',
  'spin_multiplicity',
  'spin_entry',
  'spin_entry_im',
  'triplet_constant',
  'triplet_bilinear',
  'triplet_biquadratic',
  'static_structure_factor',
  'Hermitian',
  'Hamiltonian',
  'local',
  'unitary',
  'projector',
  'representation',
  'commute',
  'subgroups',
  'Lagrangian',
  'algebra',
  'topological',
  'boundary',
  'paramagnet',
  'qubit',
  'fermion',
  'boson',
  'Majorana',
  'positive',
  'integer',
  'small',
  'parameter',
  'finite',
  'group',
  'subgroup',
  'unknown',
])

const RUST_KEYWORDS = new Set([
  'pub',
  'struct',
  'enum',
  'trait',
  'fn',
  'type',
  'where',
  'impl',
  'let',
  'const',
  'use',
  'Option',
  'Vec',
  'Copy',
  'Clone',
  'Eq',
  'Hash',
])

function highlightWeylLine(line: string): string {
  // Split comment starting with `--`
  const commentIdx = line.indexOf('--')
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''

  const escaped = escapeHtml(codePart)
  // Tokenize words, numbers, and mathematical Unicode symbols
  const highlighted = escaped.replace(
    /([≔∏Σ∂Λ⊠∈∋∉⟨⟩†₊₋⁻¹²³⁴⁵⁶⁷⁸⁹⁰ˣᶻ↦↔]|dlog-Padé|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g,
    (match) => {
      if (WEYL_KEYWORDS.has(match)) {
        return `<span class="tok-kw">${match}</span>`
      }
      if (WEYL_COMBINATORS.has(match)) {
        return `<span class="tok-comb">${match}</span>`
      }
      if (/^[≔∏Σ∂Λ⊠∈∋∉⟨⟩†₊₋⁻¹²³⁴⁵⁶⁷⁸⁹⁰ˣᶻ↦↔]$/.test(match)) {
        return `<span class="tok-sym">${match}</span>`
      }
      if (/^\d/.test(match)) {
        return `<span class="tok-num">${match}</span>`
      }
      return match
    },
  )

  if (commentPart) {
    return `${highlighted}<span class="tok-comment">${escapeHtml(commentPart)}</span>`
  }
  return highlighted
}

function highlightTerminalLine(line: string): string {
  const escaped = escapeHtml(line)
  if (/^\s*error\[E\d+\]/.test(line)) {
    return `<span class="tok-err">${escaped}</span>`
  }
  if (/^\s*ok:/.test(line)) {
    return `<span class="tok-type font-medium">${escaped}</span>`
  }
  if (/^\s*=\s*(help|note):/.test(line)) {
    return `<span class="tok-kw">${escaped}</span>`
  }
  if (/^\s*(--&gt;|\|)/.test(escaped)) {
    return `<span class="tok-comment">${escaped}</span>`
  }
  return escaped
    .replace(/(exact|Hermitian operator|topological order [^\n,]+|power series[^\n]*)/g, '<span class="tok-type">$1</span>')
    .replace(/(\+\s*O\([^)]+\)|Epi\{[^}]+\})/g, '<span class="tok-sym">$1</span>')
    .replace(/^(\s*\$ )(.*)$/, '<span class="tok-comment">$1</span><span class="tok-kw">$2</span>')
}

function highlightRustLine(line: string): string {
  const commentIdx = line.indexOf('//')
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''
  const highlighted = escapeHtml(codePart).replace(
    /(\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+\b)/g,
    (m) => {
      if (RUST_KEYWORDS.has(m)) return `<span class="tok-kw">${m}</span>`
      if (/^[A-Z]/.test(m)) return `<span class="tok-type">${m}</span>`
      if (/^\d+$/.test(m)) return `<span class="tok-num">${m}</span>`
      return m
    },
  )
  return commentPart
    ? `${highlighted}<span class="tok-comment">${escapeHtml(commentPart)}</span>`
    : highlighted
}

function highlightJsonLine(line: string): string {
  return escapeHtml(line)
    .replace(/(&quot;[^&]+&quot;)(?=\s*:)/g, '<span class="tok-kw">$1</span>')
    .replace(/:\s*(&quot;[^&]*&quot;)/g, ': <span class="tok-str">$1</span>')
    .replace(/:\s*(\d+(?:\.\d+)?|true|false|null)/g, ': <span class="tok-num">$1</span>')
}

const highlightedLines = computed(() => {
  const lines = props.code.replace(/\n$/, '').split('\n')
  return lines.map((line) => {
    switch (props.language) {
      case 'weyl':
        return highlightWeylLine(line)
      case 'terminal':
      case 'bash':
        return highlightTerminalLine(line)
      case 'rust':
        return highlightRustLine(line)
      case 'json':
        return highlightJsonLine(line)
      default:
        return escapeHtml(line)
    }
  })
})
</script>

<template>
  <div
    class="rounded-lg border overflow-hidden"
    style="background-color: var(--bg-code); border-color: var(--border-subtle);"
  >
    <div
      v-if="filename"
      class="flex items-center justify-between px-3.5 py-2 border-b text-xs"
      style="background-color: var(--bg-code-header); border-color: var(--border-subtle); color: var(--text-muted);"
    >
      <span class="font-mono-code font-medium" style="color: var(--text-secondary);">
        {{ filename }}
      </span>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded transition-colors cursor-pointer hover:opacity-80"
        style="color: var(--text-muted);"
        @click="copyCode"
      >
        <Check v-if="copied" class="w-3.5 h-3.5" style="color: var(--ok);" />
        <Copy v-else class="w-3.5 h-3.5" />
        <span>{{ copied ? 'Copied' : 'Copy' }}</span>
      </button>
    </div>

    <div class="relative">
      <button
        v-if="!filename"
        type="button"
        class="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded text-xs border transition-colors cursor-pointer z-10"
        style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
        @click="copyCode"
      >
        <Check v-if="copied" class="w-3.5 h-3.5" style="color: var(--ok);" />
        <Copy v-else class="w-3.5 h-3.5" />
      </button>

      <pre
        class="font-mono-code m-0 leading-relaxed whitespace-pre-wrap break-words"
        :class="compact ? 'text-[12.5px] py-3 px-3.5' : 'text-[13px] py-3.5 px-4'"
      ><code><div
          v-for="(line, idx) in highlightedLines"
          :key="idx"
          class="flex items-start"
        ><span
            v-if="showLineNumbers"
            class="select-none pr-3.5 text-right shrink-0 w-8"
            style="color: var(--text-muted); opacity: 0.55;"
          >{{ idx + 1 }}</span><span class="min-w-0 flex-1 whitespace-pre-wrap break-words" v-html="line || ' '" /></div></code></pre>
    </div>
  </div>
</template>

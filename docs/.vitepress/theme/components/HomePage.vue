<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import HeroPlayground from './HeroPlayground.vue'
import { useLocale } from '../composables/useLocale'

const { locale, pick, withBaseLocale } = useLocale()

const principles = [
  {
    title: { zh: '编译期物理检查', en: 'Compile-time physics checks' },
    desc: {
      zh: '谱不等间距、边界凝聚不自洽、厄米性破坏，在 weylc check 阶段直接报错。',
      en: 'Non-equidistant spectra, inconsistent boundary condensations, and broken Hermiticity fail in weylc check.',
    },
  },
  {
    title: { zh: '误差标签', en: 'Error tags' },
    desc: {
      zh: '精确值、截断级数（+ O(I)）与外推估计（± σ）在类型层分开，不会把微扰结果当成解析解继续代入。',
      en: 'Exact values, truncated series (+ O(I)), and extrapolations (± σ) stay distinct in the type system.',
    },
  },
  {
    title: { zh: '确定性代数内核', en: 'Deterministic algebra kernel' },
    desc: {
      zh: '系数与展开全部由 Rust 内核计算；LLM 只通过 MCP 提交调度计划和重写提案，所有运行均可离线重放。',
      en: 'Coefficients and expansions come solely from the Rust kernel; LLMs only submit schedules and rewrites over MCP with offline replay.',
    },
  },
  {
    title: { zh: '组合子与微观等价', en: 'Combinator equivalence' },
    desc: {
      zh: '一行 gauge ℤ₂ 和逐项手写星算符、格面算符同样合法，内核在正规形下验证两者相等。',
      en: 'A one-line gauge ℤ₂ model and an explicit microscopic Hamiltonian are both valid and checked equal in normal form.',
    },
  },
]
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="border-b" style="border-color: var(--border-subtle);">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 sm:pt-18 sm:pb-18">
        <div class="max-w-3xl mb-10">
          <h1
            class="font-serif-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.12] m-0 mb-5"
            style="color: var(--text-primary);"
          >
            <template v-if="locale === 'zh'">
              面向理论物理的编程语言。
            </template>
            <template v-else>
              A programming language for <em class="font-normal">theoretical physics</em>.
            </template>
          </h1>

          <p
            class="text-base sm:text-[17px] leading-relaxed max-w-2xl m-0 mb-7"
            style="color: var(--text-secondary);"
          >
            {{
              pick({
                zh: '用论文里的记号写格点模型、对称性与微扰展开，算错物理或漏掉余项时在编译期报错。',
                en: 'Write lattice models, symmetries, and perturbation series in paper notation, with physics and remainder checks at compile time.',
              })
            }}
          </p>

          <div class="flex flex-wrap items-center gap-3">
            <a
              :href="withBaseLocale('/docs/topological-order')"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium no-underline transition-opacity hover:opacity-90"
              style="background-color: var(--accent); color: #faf9f6;"
            >
              <span>{{ pick({ zh: '阅读文档', en: 'Read the Docs' }) }}</span>
              <ArrowRight class="w-4 h-4" />
            </a>

            <a
              :href="withBaseLocale('/examples')"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border text-sm font-medium no-underline transition-colors"
              style="background-color: var(--bg-card); border-color: var(--border-strong); color: var(--text-primary);"
            >
              <span>{{ pick({ zh: '浏览 4 个示例', en: 'Browse Examples' }) }}</span>
            </a>
          </div>
        </div>

        <HeroPlayground />
      </div>
    </section>

    <!-- Principles -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
      <div class="divide-y border-y" style="border-color: var(--border-subtle);">
        <div
          v-for="item in principles"
          :key="item.title.en"
          class="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-8 items-baseline"
          style="border-color: var(--border-subtle);"
        >
          <h2
            class="md:col-span-4 font-serif-display text-lg font-medium m-0"
            style="color: var(--text-primary);"
          >
            {{ pick(item.title) }}
          </h2>
          <p class="md:col-span-8 text-sm leading-relaxed m-0" style="color: var(--text-secondary);">
            {{ pick(item.desc) }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Check, Copy, ArrowRight } from 'lucide-vue-next'
import { useLocale } from '../composables/useLocale'

const { pick, withBaseLocale } = useLocale()

const version = '0.1.0'

const platforms = [
  {
    id: 'unix',
    label: { zh: 'macOS / Linux', en: 'macOS / Linux' },
    code: 'curl -fsSL https://www.weyl-lang.org/install.sh | sh',
    note: {
      zh: '安装到 ~/.weyl（weylc、示例与 Lean 工程），并把 ~/.weyl/bin 加入 PATH。GNU/Linux 版需要 glibc、BLAS 和 LAPACK。Debian 或 Ubuntu 用户请先运行 sudo apt install libblas3 liblapack3。',
      en: 'Installs weylc, examples and the Lean project into ~/.weyl and adds ~/.weyl/bin to PATH. GNU/Linux builds require glibc, BLAS and LAPACK. On Debian or Ubuntu, run sudo apt install libblas3 liblapack3 first.',
    },
  },
  {
    id: 'windows',
    label: { zh: 'Windows', en: 'Windows' },
    code: 'irm https://www.weyl-lang.org/install.ps1 | iex',
    note: {
      zh: '在 PowerShell 中运行。安装到 %USERPROFILE%\\.weyl，并把其中的 bin 加入用户 PATH。',
      en: 'Run in PowerShell. Installs to %USERPROFILE%\\.weyl and adds its bin folder to the user PATH.',
    },
  },
] as const

const platform = ref<'unix' | 'windows'>('unix')
onMounted(() => {
  if (/Win/.test(navigator.userAgent)) platform.value = 'windows'
})

const tryCode = 'weylc check ~/.weyl/examples/toric_boundary.weyl\nweylc run ~/.weyl/examples/hubbard_dimer_sw.weyl'

const steps = [
  {
    title: { zh: '安装 Rust 工具链', en: 'Install the Rust toolchain' },
    desc: {
      zh: 'Weyl 使用 Rust 2024 edition，需要 Rust 1.85 或更新版本。',
      en: 'Weyl uses the Rust 2024 edition and needs Rust 1.85 or newer.',
    },
    code: "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh\nrustup update stable",
  },
  {
    title: { zh: '获取源码', en: 'Get the source' },
    desc: {
      zh: '克隆编译器仓库。',
      en: 'Clone the compiler repository.',
    },
    code: 'git clone https://github.com/weyl-lang/weyl.git\ncd weyl',
  },
  {
    title: { zh: '构建并安装 weylc', en: 'Build and install weylc' },
    desc: {
      zh: '源码构建需要 BLAS 和 LAPACK。Debian 或 Ubuntu 用户请先安装 libblas-dev 和 liblapack-dev。macOS 默认使用 Accelerate。以下命令将 weylc 安装到 ~/.cargo/bin。',
      en: 'Source builds require BLAS and LAPACK. On Debian or Ubuntu, install libblas-dev and liblapack-dev first. macOS uses Accelerate by default. This command installs weylc into ~/.cargo/bin.',
    },
    code: 'cargo install --path crates/weylc --locked',
  },
  {
    title: { zh: '验证安装', en: 'Verify the install' },
    desc: {
      zh: '检查版本，并对自带示例运行一次物理类型检查。',
      en: 'Check the version and run the physical type checker on a bundled example.',
    },
    code: 'weylc --version\nweylc check examples/toric_boundary.weyl',
  },
]

const optional = [
  {
    title: { zh: 'Lean 4 定理证明后端', en: 'Lean 4 theorem-proving backend' },
    desc: {
      zh: '用于 theorem 的证明搜索与反例预检。通过 elan 安装 Lean，工具链版本由 lean/lean-toolchain 固定（v4.36.0，Mathlib 同步固定）。安装脚本把 Lean 工程放在 ~/.weyl/lean；从源码构建时用仓库里的 lean/。',
      en: 'Powers proof search and counterexample pre-checks for theorems. Install Lean via elan; the toolchain is pinned by lean/lean-toolchain (v4.36.0, with Mathlib pinned to match). The install script puts the Lean project in ~/.weyl/lean; in a source checkout, use lean/.',
    },
    code: 'curl https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh -sSf | sh\ncd ~/.weyl/lean && lake exe cache get && lake build',
  },
  {
    title: { zh: 'MCP 服务（LLM 调度）', en: 'MCP server (LLM scheduling)' },
    desc: {
      zh: '可选。weylc 在没有 LLM 时使用内置启发式调度器完整运行；需要时可通过 stdin/stdout 为单个程序启动 MCP 服务。',
      en: 'Optional. weylc runs fully without an LLM using its built-in heuristic scheduler; when wanted, serve MCP for one program over stdin/stdout.',
    },
    code: 'weylc mcp --help',
  },
]

const copied = ref<string | null>(null)
async function copy(code: string) {
  try {
    await navigator.clipboard.writeText(code)
    copied.value = code
    setTimeout(() => {
      if (copied.value === code) copied.value = null
    }, 1600)
  } catch {
    /* clipboard unavailable */
  }
}
</script>

<template>
  <div>
    <!-- Header -->
    <section class="border-b" style="border-color: var(--border-subtle);">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 sm:pt-16 sm:pb-12">
        <div class="font-mono-code text-xs uppercase tracking-wider mb-3" style="color: var(--accent);">
          weylc v{{ version }} · {{ pick({ zh: '预览版', en: 'Preview' }) }}
        </div>
        <h1
          class="font-serif-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.12] m-0 mb-4"
          style="color: var(--text-primary);"
        >
          {{ pick({ zh: '下载 Weyl', en: 'Download Weyl' }) }}
        </h1>
        <p class="text-base sm:text-[17px] leading-relaxed max-w-2xl m-0" style="color: var(--text-secondary);">
          {{
            pick({
              zh: '一条命令安装预编译的 weylc。无需 Rust 工具链。',
              en: 'Install a prebuilt weylc with one command. No Rust toolchain needed.',
            })
          }}
        </p>
      </div>
    </section>

    <!-- Quick install -->
    <section class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14">
      <h2 class="font-serif-display text-2xl font-semibold m-0 mb-6" style="color: var(--text-primary);">
        {{ pick({ zh: '安装', en: 'Install' }) }}
      </h2>
      <div class="flex gap-1 mb-3" role="tablist">
        <button
          v-for="p in platforms"
          :key="p.id"
          type="button"
          role="tab"
          :aria-selected="platform === p.id"
          class="px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer border transition-colors"
          :style="platform === p.id
            ? 'background-color: var(--bg-card); border-color: var(--border-strong); color: var(--text-primary);'
            : 'background-color: transparent; border-color: transparent; color: var(--text-muted);'"
          @click="platform = p.id"
        >
          {{ pick(p.label) }}
        </button>
      </div>
      <template v-for="p in platforms" :key="p.id">
        <div v-if="platform === p.id">
          <div
            class="relative rounded-lg border"
            style="background-color: var(--bg-code); border-color: var(--border-subtle);"
          >
            <pre class="m-0 p-4 pr-12 overflow-x-auto font-mono-code text-[13px] leading-relaxed" style="color: var(--text-primary);"><code>{{ p.code }}</code></pre>
            <button
              type="button"
              class="absolute top-2.5 right-2.5 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors"
              style="color: var(--text-muted);"
              :aria-label="pick({ zh: '复制', en: 'Copy' })"
              @click="copy(p.code)"
            >
              <Check v-if="copied === p.code" class="w-3.5 h-3.5" style="color: var(--ok);" />
              <Copy v-else class="w-3.5 h-3.5" />
            </button>
          </div>
          <p class="text-sm leading-relaxed m-0 mt-3" style="color: var(--text-secondary);">
            {{ pick(p.note) }}
          </p>
        </div>
      </template>

      <h3 class="text-base font-semibold m-0 mt-8 mb-3" style="color: var(--text-primary);">
        {{ pick({ zh: '试一下', en: 'Try it' }) }}
      </h3>
      <div
        class="relative rounded-lg border"
        style="background-color: var(--bg-code); border-color: var(--border-subtle);"
      >
        <pre class="m-0 p-4 pr-12 overflow-x-auto font-mono-code text-[13px] leading-relaxed" style="color: var(--text-primary);"><code>{{ tryCode }}</code></pre>
        <button
          type="button"
          class="absolute top-2.5 right-2.5 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors"
          style="color: var(--text-muted);"
          :aria-label="pick({ zh: '复制', en: 'Copy' })"
          @click="copy(tryCode)"
        >
          <Check v-if="copied === tryCode" class="w-3.5 h-3.5" style="color: var(--ok);" />
          <Copy v-else class="w-3.5 h-3.5" />
        </button>
      </div>
    </section>

    <!-- Build from source -->
    <section class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
      <h2 class="font-serif-display text-2xl font-semibold m-0 mb-8" style="color: var(--text-primary);">
        {{ pick({ zh: '从源码构建', en: 'Build from source' }) }}
      </h2>
      <p class="text-sm leading-relaxed m-0 -mt-5 mb-8" style="color: var(--text-secondary);">
        {{
          pick({
            zh: '适用于没有预编译包的平台，或需要跟踪 main 分支时。',
            en: 'For platforms without a prebuilt archive, or to follow the main branch.',
          })
        }}
      </p>

      <ol class="list-none p-0 m-0 space-y-9">
        <li v-for="(step, i) in steps" :key="step.title.en" class="grid grid-cols-[2rem_1fr] gap-x-4">
          <span
            class="w-7 h-7 rounded-full border flex items-center justify-center font-mono-code text-xs"
            style="border-color: var(--border-strong); color: var(--text-secondary);"
          >
            {{ i + 1 }}
          </span>
          <div class="min-w-0">
            <h3 class="text-base font-semibold m-0 mb-1 mt-0.5" style="color: var(--text-primary);">
              {{ pick(step.title) }}
            </h3>
            <p class="text-sm leading-relaxed m-0 mb-3" style="color: var(--text-secondary);">
              {{ pick(step.desc) }}
            </p>
            <div
              class="relative rounded-lg border"
              style="background-color: var(--bg-code); border-color: var(--border-subtle);"
            >
              <pre class="m-0 p-4 pr-12 overflow-x-auto font-mono-code text-[13px] leading-relaxed" style="color: var(--text-primary);"><code>{{ step.code }}</code></pre>
              <button
                type="button"
                class="absolute top-2.5 right-2.5 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors"
                style="color: var(--text-muted);"
                :aria-label="pick({ zh: '复制', en: 'Copy' })"
                @click="copy(step.code)"
              >
                <Check v-if="copied === step.code" class="w-3.5 h-3.5" style="color: var(--ok);" />
                <Copy v-else class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </li>
      </ol>
    </section>

    <!-- Optional components -->
    <section
      class="border-t py-12 sm:py-14"
      style="border-color: var(--border-subtle); background-color: var(--bg-subtle);"
    >
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 class="font-serif-display text-2xl font-semibold m-0 mb-8" style="color: var(--text-primary);">
          {{ pick({ zh: '可选组件', en: 'Optional components' }) }}
        </h2>
        <div class="space-y-9">
          <div v-for="item in optional" :key="item.title.en">
            <h3 class="text-base font-semibold m-0 mb-1" style="color: var(--text-primary);">
              {{ pick(item.title) }}
            </h3>
            <p class="text-sm leading-relaxed m-0 mb-3" style="color: var(--text-secondary);">
              {{ pick(item.desc) }}
            </p>
            <div
              class="relative rounded-lg border"
              style="background-color: var(--bg-code); border-color: var(--border-subtle);"
            >
              <pre class="m-0 p-4 pr-12 overflow-x-auto font-mono-code text-[13px] leading-relaxed" style="color: var(--text-primary);"><code>{{ item.code }}</code></pre>
              <button
                type="button"
                class="absolute top-2.5 right-2.5 w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors"
                style="color: var(--text-muted);"
                :aria-label="pick({ zh: '复制', en: 'Copy' })"
                @click="copy(item.code)"
              >
                <Check v-if="copied === item.code" class="w-3.5 h-3.5" style="color: var(--ok);" />
                <Copy v-else class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div class="mt-12 flex flex-wrap gap-3">
          <a
            :href="withBaseLocale('/docs/topological-order')"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium no-underline transition-opacity hover:opacity-90"
            style="background-color: var(--accent); color: #faf9f6;"
          >
            <span>{{ pick({ zh: '下一步：阅读文档', en: 'Next: read the docs' }) }}</span>
            <ArrowRight class="w-4 h-4" />
          </a>
          <a
            :href="withBaseLocale('/examples')"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border text-sm font-medium no-underline"
            style="background-color: var(--bg-card); border-color: var(--border-strong); color: var(--text-primary);"
          >
            {{ pick({ zh: '浏览示例', en: 'Browse examples' }) }}
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

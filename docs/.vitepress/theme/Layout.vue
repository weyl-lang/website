<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'

const { Layout } = DefaultTheme
const { frontmatter, lang } = useData()
</script>

<template>
  <Layout>
    <template #doc-before>
      <header
        v-if="frontmatter.title && frontmatter.group"
        class="mb-7 pb-5 border-b"
        style="border-color: var(--border-subtle);"
      >
        <div
          class="font-mono-code text-xs uppercase tracking-wider mb-2"
          style="color: var(--accent);"
        >
          {{ frontmatter.group }}
          <span v-if="frontmatter.subgroup"> · {{ frontmatter.subgroup }}</span>
          <span v-if="frontmatter.status === 'draft'" class="draft-badge">
            {{ lang.startsWith('zh') ? '设计稿' : 'Draft' }}
          </span>
        </div>
        <h1
          class="font-serif-display text-3xl sm:text-[2.15rem] font-semibold tracking-tight leading-tight m-0 mb-2.5"
          style="color: var(--text-primary);"
        >
          {{ frontmatter.title }}
        </h1>
        <p
          v-if="frontmatter.description"
          class="text-[0.98rem] leading-relaxed m-0"
          style="color: var(--text-secondary);"
        >
          {{ frontmatter.description }}
        </p>
      </header>
    </template>
  </Layout>
</template>

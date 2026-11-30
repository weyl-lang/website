<script setup lang="ts">
import { computed } from 'vue'
import katex from 'katex'

const props = withDefaults(
  defineProps<{
    tex: string
    display?: boolean
  }>(),
  {
    display: false,
  },
)

const rendered = computed(() => {
  try {
    return katex.renderToString(props.tex, {
      displayMode: props.display,
      throwOnError: false,
      strict: false,
    })
  } catch {
    return props.tex
  }
})
</script>

<template>
  <component
    :is="display ? 'div' : 'span'"
    :class="display ? 'overflow-x-auto py-1' : 'inline-block align-baseline'"
    v-html="rendered"
  />
</template>

import { computed } from 'vue'
import { useData } from 'vitepress'

export type Locale = 'zh' | 'en'

export interface Bilingual<T = string> {
  zh: T
  en: T
}

export function useLocale() {
  const { lang } = useData()

  const locale = computed<Locale>(() =>
    lang.value.toLowerCase().startsWith('en') ? 'en' : 'zh',
  )

  const isZh = computed(() => locale.value === 'zh')
  const prefix = computed(() => `/${locale.value}`)

  function pick<T>(pair: Bilingual<T>): T {
    return pair[locale.value]
  }

  function withBaseLocale(path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`
    return `${prefix.value}${normalized}`
  }

  return {
    locale,
    isZh,
    prefix,
    pick,
    withBaseLocale,
  }
}

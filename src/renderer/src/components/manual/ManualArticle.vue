<script setup lang="ts">
import type { ManualPage } from '../../manual/catalog'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
defineProps<{ page: ManualPage }>()
const t = useMessages()
</script>
<template>
  <article :lang="page.language">
    <h1>{{ page.title }}</h1>
    <p v-if="page.fallback" class="fallback" :lang="currentLanguage()">{{ t.manual.fallback }}</p>
    <div>{{ page.markdown }}</div>
  </article>
</template>
<style scoped>
article {
  max-width: 780px;
  padding: 24px 36px;
  margin: auto;
  overflow-wrap: anywhere;
}
h1 {
  margin-top: 0;
}
.fallback {
  color: var(--muted);
}
article div {
  white-space: pre-wrap;
}
</style>

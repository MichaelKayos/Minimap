<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { HistoryPage, HistoryQuery } from '../../../../shared/sessions/provider-history'
defineProps<{ list: Extract<HistoryPage, { kind: 'list' }> | undefined; busy: boolean; archived: boolean }>()
const emit = defineEmits<{ load: [query: HistoryQuery] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.discovery)
</script>
<template>
  <div>
    <div class="bar">
      <button
        v-for="choice in [false, true]"
        :key="String(choice)"
        class="button"
        type="button"
        :aria-pressed="choice === archived"
        :disabled="busy"
        @click="emit('load', { kind: 'list', archived: choice })"
      >
        {{ choice ? t.archive : t.active }}
      </button>
    </div>
    <button
      v-for="entry in list?.items"
      :key="entry.key"
      type="button"
      class="button entry"
      :disabled="busy"
      @click="emit('load', { kind: 'page', key: entry.key })"
    >
      {{ entry.title || t.fallback }}
    </button>
  </div>
</template>
<style scoped>
.bar {
  display: flex;
  gap: 8px;
  margin-block: 12px;
  flex-wrap: wrap;
}
.button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
.entry {
  display: block;
  width: 100%;
  text-align: left;
  margin-bottom: 6px;
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>

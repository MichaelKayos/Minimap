<script setup lang="ts">
/**
 * Kein Treffer für die Filter, im Session-Baum (app-rahmen/72) und auf der Seite Sessions
 * (app-rahmen/74, Entscheidung 10): Ist nur der Status gesetzt, heißt der Satz „Keine
 * Sessions mit diesem Status.“, sonst „Keine Session passt zu den Filtern.“; darunter
 * „Filter löschen“. Wohin der Fokus danach geht, entscheidet der Ort (`cleared`).
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { identityFiltered } from '../../sessions/session-filter-menu'
import { useSessionFilters } from '../../stores/session-filters'

const emit = defineEmits<{ cleared: [] }>()
const filters = useSessionFilters()
const t = useMessages()
const sentence = computed(() =>
  identityFiltered(filters.selection)
    ? t.value.sessionFilters.noMatches
    : t.value.environment.view.sessionsLayout.noMatches
)
const button = useTemplateRef('button')

async function clearFilters(): Promise<void> {
  filters.clear()
  await nextTick()
  emit('cleared')
}

defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <div class="filter-no-match" role="status">
    <p>{{ sentence }}</p>
    <button ref="button" type="button" class="button" @click="clearFilters">
      {{ t.sessionFilters.clear }}
    </button>
  </div>
</template>

<style scoped>
.filter-no-match {
  display: grid;
  justify-items: start;
  gap: 10px;
  color: var(--muted);
}

.filter-no-match p {
  margin: 0;
}
</style>

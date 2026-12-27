<script setup lang="ts">
/**
 * Die Import-Vorschau der Austauschfassung (M15, Ticket 68; Clickdummy 08): Zustand als Wort, je Teil Basis,
 * lokale Fassung und Datei. Konflikte stehen alle zugleich da; „Import bestätigen“ bleibt gesperrt, bis jeder
 * entschieden ist, und wirkt nur auf den lokalen Stand.
 */
import { computed } from 'vue'
import type { ImportPreview } from '../../../../shared/work-contexts/exchange-import'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextExchangeReconcileStore } from '../../stores/work-context-exchange-reconcile'
import { importStateText, openCount } from '../../work-contexts/exchange-decisions'
import WorkContextExchangeDecisions from './WorkContextExchangeDecisions.vue'

const props = defineProps<{ preview: ImportPreview }>()

const t = useMessages()
const words = computed(() => t.value.workContextExchange.reconcile)
const store = useWorkContextExchangeReconcileStore()
const open = computed(() => openCount(props.preview.items, store.decisions.import, 'import'))
const ready = computed(() => props.preview.state === 'changes' && open.value === 0)
</script>

<template>
  <div class="exchange-import">
    <p class="state" role="status">{{ importStateText(preview, words) }}</p>
    <p v-if="preview.ignored" class="muted">{{ words.ignored(preview.ignored) }}</p>
    <WorkContextExchangeDecisions :items="preview.items" direction="import" />
    <div v-if="preview.state === 'changes'" class="actions">
      <span class="muted" role="status">{{ open ? words.open(open) : words.decided }}</span>
      <button type="button" class="button small" @click="store.cancel()">{{ t.workContextExchange.cancel }}</button>
      <button type="button" class="button small primary" :disabled="!ready || store.busy" @click="store.apply()">
        {{ words.importConfirm }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.exchange-import {
  display: grid;
  gap: 8px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
p {
  margin: 0;
}
</style>

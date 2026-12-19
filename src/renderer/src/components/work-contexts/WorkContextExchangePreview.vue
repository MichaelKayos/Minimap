<script setup lang="ts">
/**
 * Die Vorschau der Austauschfassung (M15, Ticket 67): Zustand als Wort, was ausgeschlossen bleibt, die
 * Wahl der Abschnitte und Ableitungen und je Teil die Änderung gegenüber der Datei
 * (`WorkContextExchangeRows.vue`). Schreiben geht nur, wenn die Vorschau weder geschützt noch unverändert ist.
 * Ist die Datei außerhalb geändert (Ticket 68), steht je Änderung der Datei eine Entscheidung an; inzwischen
 * zurückgehaltene Abschnitte entfernt der Export erst nach gesonderter Bestätigung, ohne ihren Inhalt zu zeigen.
 */
import { computed } from 'vue'
import type { ExchangePreview } from '../../../../shared/work-contexts/exchange'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDerivationsStore } from '../../stores/work-context-derivations'
import { useWorkContextExchangeStore } from '../../stores/work-context-exchange'
import { useWorkContextExchangeReconcileStore } from '../../stores/work-context-exchange-reconcile'
import { exportReady, previewState } from '../../work-contexts/exchange'
import { openCount } from '../../work-contexts/exchange-decisions'
import WorkContextExchangeDecisions from './WorkContextExchangeDecisions.vue'
import WorkContextExchangeRows from './WorkContextExchangeRows.vue'

const props = defineProps<{ preview: ExchangePreview }>()

const t = useMessages()
const words = computed(() => t.value.workContextExchange)
const store = useWorkContextExchangeStore()
const derivations = useWorkContextDerivationsStore()
const withheld = computed(() => props.preview.withheld.private + props.preview.withheld.notExported)
/** Einträge mit Zugangsdaten oder internen Pfaden (Ticket 67.2), nur gezählt. */
const masked = computed(
  () => [props.preview.withheld.credential ?? 0, props.preview.withheld.internalPath ?? 0] as const
)
const reconcile = useWorkContextExchangeReconcileStore()
const open = computed(() => openCount(props.preview.reconcile ?? [], reconcile.decisions.export, 'export'))
const ready = computed(() => exportReady(props.preview, open.value, store.withdraw))
const chosen = (part: 'sections' | 'derivations', key: string) => store.selection?.[part].includes(key) ?? false
</script>

<template>
  <div class="exchange-preview">
    <p class="state" role="status">{{ previewState(preview, words) }}</p>
    <p v-if="withheld" class="muted">{{ words.withheld(preview.withheld.private, preview.withheld.notExported) }}</p>
    <p v-if="masked[0] + masked[1]" class="muted" data-masked>{{ words.masked(...masked) }}</p>
    <fieldset class="plain choices">
      <legend>{{ words.sections }}</legend>
      <label v-for="choice in preview.choices" :key="choice.section">
        <input
          type="checkbox"
          :checked="chosen('sections', choice.section)"
          @change="store.toggle('sections', choice.section)"
        />
        {{ choice.name }}
      </label>
    </fieldset>
    <fieldset class="plain choices">
      <legend>{{ words.derivations }}</legend>
      <label v-for="item in derivations.items" :key="item.id">
        <input
          type="checkbox"
          :checked="chosen('derivations', item.id)"
          @change="store.toggle('derivations', item.id)"
        />
        {{ t.workContextDerivations.kinds[item.kind] }}
      </label>
    </fieldset>
    <p v-if="preview.refused.length" class="muted">{{ words.refused(preview.refused.length) }}</p>
    <WorkContextExchangeDecisions v-if="preview.reconcile" :items="preview.reconcile" direction="export" />
    <WorkContextExchangeRows :rows="preview.rows" />
    <label v-if="preview.withdrawn" class="withdraw">
      <input v-model="store.withdraw" type="checkbox" />
      {{ words.reconcile.withdraw(preview.withdrawn) }}
    </label>
    <div class="actions">
      <span v-if="preview.state === 'reconcile'" class="muted" role="status">
        {{ open ? words.reconcile.open(open) : words.reconcile.decided }}
      </span>
      <button type="button" class="button small" @click="store.cancel()">{{ words.cancel }}</button>
      <button type="button" class="button small primary" :disabled="!ready || store.busy" @click="store.write()">
        {{ words.write }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.exchange-preview {
  display: grid;
  gap: 8px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
p {
  margin: 0;
}
</style>

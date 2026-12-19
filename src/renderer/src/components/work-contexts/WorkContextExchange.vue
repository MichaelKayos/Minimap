<script setup lang="ts">
/**
 * Der Reiter „Markdown“ eines Arbeitsstands (M15, Ticket 67; Clickdummy Weg 08): Arbeitskopie aus den
 * Zuordnungen wählen, „Export prüfen“ zeigt die Unterschiede zur Datei (`WorkContextExchangePreview.vue`),
 * „Datei schreiben“ schreibt genau diese Vorschau. Kein Commit, kein Push: Die Datei liegt danach nur in
 * der Arbeitskopie. „Import prüfen“ (Ticket 68) vergleicht Basis, lokale Fassung und Datei
 * (`WorkContextExchangeImport.vue`) und übernimmt erst nach Bestätigung in den lokalen Stand. Beim
 * Öffnen des Stands und bei jedem Fokus des Fensters prüft die Ansicht still, ob die Datei Änderungen von
 * außen hat, und bietet dann „Änderungen übernehmen“ an (S-41); ohne Watcher, ohne Übernahme.
 */
import { computed, onMounted, watch } from 'vue'
import { EXCHANGE_FOLDER, exchangeFileName } from '../../../../shared/work-contexts/exchange-format'
import { useCheckoutNames } from '../../composables/use-checkout-names'
import { useDomEvent } from '../../composables/use-dom-event'
import { useMessages } from '../../composables/use-i18n'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
import { useWorkContextAssignmentsStore } from '../../stores/work-context-assignments'
import { useWorkContextDerivationsStore } from '../../stores/work-context-derivations'
import { useWorkContextExchangeStore } from '../../stores/work-context-exchange'
import { useWorkContextExchangeReconcileStore } from '../../stores/work-context-exchange-reconcile'
import { defaultTarget, exportTargets, outcomeText } from '../../work-contexts/exchange'
import { importOutcomeText } from '../../work-contexts/exchange-decisions'
import WorkContextExchangeImport from './WorkContextExchangeImport.vue'
import WorkContextExchangePreview from './WorkContextExchangePreview.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextExchange)
const store = useWorkContextExchangeStore()
const reconcile = useWorkContextExchangeReconcileStore()
const assignments = useWorkContextAssignmentsStore()
const derivations = useWorkContextDerivationsStore()
const selection = useCheckoutSelectionStore()
const { nameOf } = useCheckoutNames()

const path = computed(() => [...EXCHANGE_FOLDER, exchangeFileName(props.id)].join('/'))
const targets = computed(() => exportTargets(assignments.of(props.id)))
const problem = computed(() => {
  const found = store.problem ?? reconcile.problem
  return found && t.value.workContexts.problems[found.reason]
})
const stale = computed(() => store.stale || reconcile.stale)

/** Ohne gewähltes Ziel die aktuelle Arbeitskopie vorbelegen, sobald die Zuordnungen da sind. */
function start(): void {
  const kept = store.id === props.id ? store.checkoutId : undefined
  store.open(props.id, kept ?? defaultTarget(targets.value, selection.isCurrent))
  reconcile.open(props.id, store.checkoutId)
  void reconcile.probe()
}
function choose(checkoutId: string): void {
  store.open(props.id, checkoutId)
  reconcile.open(props.id, checkoutId)
  void reconcile.probe()
}
useDomEvent('window', 'focus', () => void reconcile.probe())
onMounted(() => {
  void assignments.load()
  void derivations.load(props.id)
  start()
})
watch([() => props.id, targets], start)
</script>

<template>
  <section class="work-context-exchange" :aria-label="words.tab">
    <header>
      <h3>{{ words.heading }}</h3>
      <code>{{ path }}</code>
    </header>
    <p v-if="!targets.length" class="muted" role="status">{{ words.noTarget }}</p>
    <fieldset v-else class="plain choices">
      <legend>{{ words.target }}</legend>
      <label v-for="row in targets" :key="row.checkoutId">
        <input
          type="radio"
          name="exchange-target"
          :checked="store.checkoutId === row.checkoutId"
          @change="choose(row.checkoutId)"
        />
        {{ nameOf(row.path) }}
      </label>
    </fieldset>
    <div class="actions">
      <button type="button" class="button small" :disabled="!store.checkoutId || store.busy" @click="store.check()">
        {{ words.check }}
      </button>
      <button
        type="button"
        class="button small"
        :disabled="!store.checkoutId || reconcile.busy"
        @click="reconcile.check()"
      >
        {{ words.reconcile.importCheck }}
      </button>
    </div>
    <p v-if="reconcile.offer && !reconcile.preview" class="notice offer" role="status">
      <span>{{ words.reconcile.states.changes }}</span>
      <button type="button" class="button small" :disabled="reconcile.busy" @click="reconcile.check()">
        {{ words.reconcile.offer }}
      </button>
    </p>
    <p v-if="stale" class="notice" role="status">{{ words.reconcile.stale }}</p>
    <WorkContextExchangePreview v-if="store.preview" :preview="store.preview" />
    <WorkContextExchangeImport v-if="reconcile.preview" :preview="reconcile.preview" />
    <p v-if="store.outcome" role="status">{{ outcomeText(store.outcome, words, path) }}</p>
    <p v-if="reconcile.outcome" role="status">{{ importOutcomeText(reconcile.outcome, words.reconcile) }}</p>
    <p v-if="problem" class="notice" role="alert">{{ problem }}</p>
  </section>
</template>

<style scoped>
.work-context-exchange {
  display: grid;
  gap: 8px;
}
header,
.actions,
.offer {
  display: flex;
  align-items: center;
  gap: 8px;
}
h3 {
  margin: 0;
  font-size: var(--text-base);
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.muted,
code {
  color: var(--muted);
  font-size: var(--text-s);
}
p {
  margin: 0;
}
</style>

<script setup lang="ts">
/**
 * „Preise konfigurieren“ (kosten/08), geöffnet über `{ kind: 'cost-prices', model? }`: je
 * Modell die Preise je Million Tokens, eingebaut und eigene, mit Stand und Quelle der
 * eingebauten Tabelle; dazu jedes Modell der Kosten ohne Preis als „Preis unbekannt“. Mit `model` (aus „Preis eintragen“) ist diese Zeile hervorgehoben
 * und ihr erstes Feld fokussiert; ein Modell ohne Zeile kommt als neue dazu.
 * „Übernehmen“ schreibt nur Geändertes (`price-form.ts`), gesperrt, solange eine Meldung steht.
 */
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { modelKey } from '../../../../shared/costs/estimate'
import { TOKEN_PRICE_KINDS, type TokenPriceKind } from '../../../../shared/costs/price-edit'
import { PRICES_AS_OF } from '../../../../shared/costs/prices'
import { useMessages } from '../../composables/use-i18n'
import { formatDay } from '../../costs/format'
import { unpricedModels } from '../../costs/money'
import {
  builtInDraft,
  checkPrices,
  draftOf,
  hasChanges,
  priceRows,
  type PriceDraft,
  type PriceRow
} from '../../costs/price-form'
import { useCostPricesStore, type PriceApplyFailure } from '../../stores/cost-prices'
import { useCostsStore } from '../../stores/costs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import CostPriceRow from './CostPriceRow.vue'

const props = defineProps<{ model?: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const store = useCostPricesStore()
const costs = useCostsStore()

const rows = shallowRef<PriceRow[]>([])
const draft = ref<PriceDraft>({})
const loaded = ref(false)
const pending = ref(false)
const failure = ref<PriceApplyFailure>()
const table = useTemplateRef('table')
const highlighted = computed(() => (props.model === undefined ? '' : modelKey(props.model)))
const asOf = computed(() => formatDay(store.prices?.builtInAsOf ?? PRICES_AS_OF, 'long'))

const check = computed(() => checkPrices(rows.value, draft.value))
const message = computed(() => {
  const { wrongNumbers, partial } = check.value
  if (wrongNumbers > 0) return t.value.costPrices.wrongNumbers(wrongNumbers)
  return partial.length > 0 ? t.value.costPrices.partial(partial.join(', ')) : ''
})
const ready = computed(() => loaded.value && !pending.value && !message.value)

onMounted(async () => {
  await store.load()
  const unpriced = costs.data ? unpricedModels(costs.data) : []
  rows.value = priceRows(store.prices?.own ?? [], props.model, unpriced)
  draft.value = draftOf(rows.value)
  loaded.value = true
  await nextTick()
  const first =
    table.value?.querySelector<HTMLInputElement>('tr.highlighted input') ?? table.value?.querySelector('input')
  first?.focus()
})

function change(model: string, kind: TokenPriceKind, text: string): void {
  const fields = draft.value[model]
  if (fields) fields[kind] = text
}

function reset(row: PriceRow): void {
  draft.value[row.model] = builtInDraft(row)
  failure.value = undefined
}

async function submit(): Promise<void> {
  if (!ready.value) return
  const { edit } = check.value
  if (!hasChanges(edit)) return emit('close')
  pending.value = true
  failure.value = undefined
  const written = await store.apply(edit)
  pending.value = false
  if (written.ok) emit('close')
  else failure.value = written.failure
}

function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog cost-prices-dialog"
    aria-labelledby="cost-prices-title"
    aria-describedby="cost-prices-intro"
    :busy="pending"
    @close="cancel"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="cost-prices-title">{{ t.costPrices.title }}</h1>
        <p id="cost-prices-intro" class="subtitle">{{ t.costPrices.intro }}</p>
      </div>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.costPrices.close"
        :disabled="pending"
        @click="cancel"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="body">
        <p class="source">
          {{ t.costPrices.builtIn(asOf) }}
          <button type="button" class="text-button link" @click="store.openSource()">{{ t.costPrices.source }}</button>
        </p>
        <p v-if="store.prices?.invalid" class="notice">{{ t.costPrices.invalidFile }}</p>
        <p v-if="!loaded" class="notice">{{ t.costPrices.loading }}</p>
        <table v-else ref="table" class="prices">
          <thead>
            <tr>
              <th scope="col">{{ t.costPrices.columns.model }}</th>
              <th v-for="kind in TOKEN_PRICE_KINDS" :key="kind" scope="col" class="number">
                {{ t.costPrices.columns[kind] }}
              </th>
              <th scope="col"><span class="visually-hidden">{{ t.costPrices.columns.actions }}</span></th>
            </tr>
          </thead>
          <tbody>
            <CostPriceRow
              v-for="row in rows"
              :key="row.model"
              :row="row"
              :fields="draft[row.model] ?? builtInDraft(row)"
              :invalid="check.invalid"
              :highlighted="row.model === highlighted"
              :disabled="pending"
              message-id="cost-prices-message"
              @change="(kind, text) => change(row.model, kind, text)"
              @reset="reset(row)"
            />
          </tbody>
        </table>
        <p class="legend">{{ t.costPrices.legend }}</p>
      </div>
      <p v-if="message" id="cost-prices-message" class="message" role="alert">{{ message }}</p>
      <p v-else-if="failure" class="message" role="alert">{{ t.costPrices.failed[failure] }}</p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ t.costPrices.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!ready">
          {{ pending ? t.costPrices.applying : t.costPrices.apply }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css. Kopf und Fuß stehen, nur die Tabelle rollt. */
.cost-prices-dialog {
  width: min(900px, calc(100vw - 24px));
}

.cost-prices-dialog[open],
form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

form {
  flex: 1 1 auto;
}

.body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 12px 16px;
  overflow: auto;
  overscroll-behavior: contain;
}

.source,
.notice,
.legend {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: var(--text-s);
}

.legend {
  margin: 10px 0 0;
}

.link {
  color: var(--accent);
  text-decoration: underline;
}

.prices {
  border-collapse: collapse;
}

.prices thead th {
  padding: 5px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 500;
  text-align: left;
  vertical-align: bottom;
}

/* Die Köpfe der Preise stehen rechts, bündig mit den Zahlen in den Feldern. */
.prices thead th.number {
  text-align: right;
}

.message {
  margin: 0;
  padding: 8px 16px 0;
  color: var(--red);
}
</style>

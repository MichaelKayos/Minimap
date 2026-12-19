<script setup lang="ts">
/**
 * Der Reiter „Reviews“ eines Arbeitsstands (M15, Ticket 76; D49, Clickdummy `reviewOverview`): die
 * zugeordneten Tickets aus derselben Prüfliste wie im Feature Backlog, mit deren Zeilen. Offene
 * Prüftickets, entschiedene, nicht zugeordnete und ein fehlender Prüfstand stehen getrennt. Hier
 * fällt kein Urteil: Eine Zeile öffnet die vorhandene Prüfseite mit Rückweg hierher.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextReviews } from '../../composables/use-work-context-reviews'
import { useReviewReturnStore } from '../../stores/work-context-review-return'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useReviewSeriesStore } from '../../stores/review-series'
import ReviewRow from '../workflow/ReviewRow.vue'
import WorkContextSeriesSetup from './WorkContextSeriesSetup.vue'
import WorkContextRowButton from './WorkContextRowButton.vue'
import WorkContextReviewsHeader from './WorkContextReviewsHeader.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextReviews)
const model = useWorkContextReviews(() => props.id)
const board = useWorkflowStateStore()
const lifecycle = useWorkContextLifecycleStore()
const returning = useReviewReturnStore()
const root = useTemplateRef<HTMLElement>('root')
const titles = computed(() => new Map(board.features.map((item) => [item.id, item.title])))
const featureTitle = (feature: string) => titles.value.get(feature) || feature
const since = (path: string) => board.snapshot?.reviewSince?.[path]
/** Warum keine offenen Reviews dastehen, als Satz; ohne offene Reviews sonst nichts. */
const notice = computed(() => {
  const { state, open } = model.value
  if (state !== 'linked') return words.value[state]
  return open.length ? undefined : words.value.nothing
})
/** Verknüpft ohne Prüfstand: andere Tickets, fehlende und unklare Verweise in einer stillen Liste. */
const quiet = computed(() => [
  ...model.value.other.map(({ path, number, title }) => ({
    key: path,
    number: `#${number}`,
    title,
    label: words.value.other
  })),
  ...model.value.missing.map((ref) => ({ key: 'missing:' + ref, number: '', title: ref, label: words.value.missing })),
  ...model.value.unclear.map((ref) => ({ key: 'unclear:' + ref, number: '', title: ref, label: words.value.unclear }))
])
const scroller = () => root.value?.closest<HTMLElement>('.body')

function open(path: string): void {
  returning.open(props.id, path, scroller()?.scrollTop ?? 0)
}
// Eine Serie beginnt nur über die ausdrückliche Auswahl; eine laufende wird fortgesetzt, nie ersetzt (Ticket 77).
const series = useReviewSeriesStore()
const selecting = ref(false)
function startSeries(tickets: Ticket[]): void {
  selecting.value = false
  const first = tickets[0]
  if (first && returning.arm(props.id, first.path, scroller()?.scrollTop ?? 0)) series.start(tickets)
}
function resumeSeries(): void {
  const head = series.current
  if (head && returning.arm(props.id, head.path, scroller()?.scrollTop ?? 0)) series.resume()
}
const assign = (path: string) => void lifecycle.link(props.id, { kind: 'ticket', ref: path })

// Zurück von der Prüfseite: dieselbe Zeile mit sichtbarem Fokus und dieselbe Scrollposition.
watch(
  [() => model.value.open.length + model.value.decided.length, () => returning.restore] as const,
  async ([rows, wanted]) => {
    if (!rows || wanted?.contextId !== props.id) return
    const restore = returning.take(props.id)
    await nextTick()
    const box = scroller()
    if (box && restore) box.scrollTop = restore.scroll
    const rowsShown = root.value?.querySelectorAll<HTMLElement>('[data-review-path]') ?? []
    const target = [...rowsShown].find((row) => row.dataset['reviewPath'] === restore?.focus)
    target
      ?.querySelector<HTMLElement>('button')
      ?.focus({ preventScroll: true, focusVisible: true } as Parameters<HTMLElement['focus']>[0])
  },
  { immediate: true, flush: 'post' }
)
</script>

<template>
  <section ref="root" class="work-context-reviews" :aria-label="words.tab">
    <WorkContextReviewsHeader :open="model.open.length" @start="selecting = true" @resume="resumeSeries" />
    <WorkContextSeriesSetup v-if="selecting" :tickets="model.open" @close="selecting = false" @start="startSeries" />
    <p v-if="notice" class="none" role="status">{{ notice }}</p>
    <ul v-if="model.open.length" class="review-list">
      <li v-for="ticket in model.open" :key="ticket.path" :data-review-path="ticket.path">
        <ReviewRow
          :ticket="ticket"
          :feature="featureTitle(ticket.feature)"
          :since="since(ticket.path)"
          @open="open(ticket.path)"
        />
      </li>
    </ul>
    <template v-if="model.decided.length">
      <h4>{{ words.decided }}</h4>
      <ul>
        <li v-for="item in model.decided" :key="item.ticket.path" :data-review-path="item.ticket.path">
          <WorkContextRowButton class="row" @click="open(item.ticket.path)">
            <span class="text">
              <b class="truncate"><span class="number">#{{ item.ticket.number }}</span> {{ item.ticket.title }}</b>
              <small class="truncate"
                >{{ featureTitle(item.ticket.feature) }} · {{ words.outcomes[item.outcome] }}</small
              >
            </span>
          </WorkContextRowButton>
        </li>
      </ul>
    </template>
    <ul v-if="quiet.length" class="quiet-list">
      <li v-for="item in quiet" :key="item.key">
        <span class="text">
          <span class="truncate" :class="{ mono: !item.number }"
            ><span class="number">{{ item.number }}</span> {{ item.title }}</span
          >
          <small>{{ item.label }}</small>
        </span>
      </li>
    </ul>
    <template v-if="model.candidates.length">
      <h4>{{ words.candidates }}</h4>
      <ul class="quiet-list">
        <li v-for="ticket in model.candidates" :key="ticket.path">
          <span class="text truncate"><span class="number">#{{ ticket.number }}</span> {{ ticket.title }}</span>
          <button
            type="button"
            class="button small"
            :aria-label="words.assignTicket(ticket.title)"
            @click="assign(ticket.path)"
          >
            {{ words.assign }}
          </button>
        </li>
      </ul>
    </template>
    <div>
      <button type="button" class="button small quiet" @click="returning.backlog()">{{ words.backlog }}</button>
    </div>
  </section>
</template>

<style scoped>
.work-context-reviews {
  display: grid;
  gap: 8px;
}

h4 {
  margin: 8px 0 0;
  font-size: var(--text-base);
  font-weight: 600;
}

.number,
small,
.none {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.none {
  margin: 0;
}

ul {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.review-list {
  gap: 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.review-list li + li {
  border-top: 1px solid var(--line);
}

li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.quiet-list li {
  padding: 4px 8px;
}

.text {
  display: grid;
  flex: 1;
  min-width: 0;
}

.mono {
  font-family: var(--font-mono);
  font-size: var(--text-s);
}
</style>

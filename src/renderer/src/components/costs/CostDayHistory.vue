<script setup lang="ts">
/**
 * Der Verlauf je Tag (kosten/06, 07): ein neutraler Balken je Tag, nach Betrag oder Tokens.
 * Ein Tabstopp; Pfeile, Pos1 und Ende wählen einen Tag, Esc hebt die Wahl auf. Jeder Balken
 * nennt Tag, Betrag und Tokens. Ohne Tokens im Zeitraum steht `CostEmptyRange` da.
 */
import { computed, ref, useTemplateRef } from 'vue'
import {
  axisIndices,
  barName,
  barRatios,
  dayKeyMove,
  hasTokens,
  historyLabel,
  historyReading,
  type CostDay,
  type DayMeasure
} from '../../costs/day-history'
import { formatDay } from '../../costs/format'
import type { CostRange } from '../../costs/range'
import CostEmptyRange from './CostEmptyRange.vue'

const props = withDefaults(
  defineProps<{
    /** Die Tage des Zeitraums, ältester zuerst, auch die ohne Tokens (`fillDays`). */
    days: readonly CostDay[]
    range: CostRange
    measure?: DayMeasure
    /** Für den leeren Zeitraum: der letzte Tag mit Tokens. */
    lastActiveDay?: string | undefined
  }>(),
  { measure: 'amount', lastActiveDay: undefined }
)
/** Der gewählte Tag (`JJJJ-MM-TT`), sonst `null`. */
const selected = defineModel<string | null>('selected', { default: null })
const emit = defineEmits<{ showAll: [] }>()

const bars = useTemplateRef<HTMLElement>('bars')
/** Der Tag unter der Maus oder im Fokus; nur für die Zeile über den Balken. */
const pointed = ref<number>()

const filled = computed(() => hasTokens(props.days))
const ratios = computed(() => barRatios(props.days, props.measure))
const label = computed(() => historyLabel(props.measure, props.range))
const selectedIndex = computed(() => {
  const index = props.days.findIndex((day) => day.day === selected.value)
  return index < 0 ? undefined : index
})
/** Der Tabstopp: der gewählte Tag, sonst der jüngste. */
const stop = computed(() => selectedIndex.value ?? props.days.length - 1)
const reading = computed(() => historyReading(props.days, props.measure, pointed.value ?? selectedIndex.value))
const axis = computed(() =>
  axisIndices(props.days.length).map((index) => ({
    index,
    text: formatDay(props.days[index]?.day ?? '', 'short'),
    at: (index + 0.5) / props.days.length
  }))
)

function choose(index: number) {
  selected.value = props.days[index]?.day ?? null
}

function keydown(event: KeyboardEvent, index: number) {
  const next = dayKeyMove(event.key, index, props.days.length, selected.value !== null)
  if (next === undefined) return
  event.preventDefault()
  if (next === null) {
    selected.value = null
    return
  }
  choose(next)
  // Die Reihenfolge eines Ref-Arrays in `v-for` ist nicht zugesagt, die im DOM schon.
  bars.value?.querySelectorAll<HTMLButtonElement>('.day')[next]?.focus()
}

function leave(index: number) {
  if (pointed.value === index) pointed.value = undefined
}
</script>

<template>
  <CostEmptyRange v-if="!filled" :range="range" :last-active-day="lastActiveDay" @show-all="emit('showAll')" />
  <div v-else class="cost-history" role="group" :aria-label="label">
    <p class="reading" aria-hidden="true">{{ reading }}</p>
    <div ref="bars" class="bars">
      <button
        v-for="(day, index) in days"
        :key="day.day"
        type="button"
        class="day"
        :tabindex="index === stop ? 0 : -1"
        :aria-label="barName(day)"
        :aria-pressed="day.day === selected"
        @click="choose(index)"
        @keydown="keydown($event, index)"
        @focus="pointed = index"
        @blur="leave(index)"
        @mouseenter="pointed = index"
        @mouseleave="leave(index)"
      >
        <span class="fill" :style="{ '--ratio': ratios[index] }" />
      </button>
    </div>
    <div class="axis" aria-hidden="true">
      <span v-for="tick in axis" :key="tick.index" :style="{ '--at': tick.at }">{{ tick.text }}</span>
    </div>
  </div>
</template>

<style scoped>
.cost-history {
  padding: 12px 16px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.reading {
  min-height: 20px;
  margin: 0 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.bars {
  display: flex;
  align-items: stretch;
  gap: 3px;
  height: 110px;
  border-bottom: 1px solid var(--line);
}

.day {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.day:focus-visible {
  outline-offset: 0;
}

.fill {
  width: min(100%, 36px);
  height: calc(var(--ratio) * 100%);
  background: var(--muted);
  border-radius: 2px 2px 0 0;
}

.day:is(:hover, :focus-visible, [aria-pressed='true']) .fill {
  background: var(--accent);
}

.axis {
  position: relative;
  height: 18px;
  margin-top: 4px;
  color: var(--hidden);
  font-size: var(--text-s);
}

.axis span {
  position: absolute;
  left: calc(var(--at) * 100%);
  white-space: nowrap;
  transform: translateX(-50%);
}
</style>

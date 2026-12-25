<script setup lang="ts">
// Balken je Woche, neutral. Klein in der Zeile (`small`, nur Bild), groß mit Werten, Datum und Pfeiltasten.
import { computed, ref, useTemplateRef } from 'vue'
import { weekName, weekStart, type Cell } from './zeilen'

const props = defineProps<{ cells: Cell[]; weeks: { from: string }[]; label: string; small?: boolean }>()
const bars = useTemplateRef<HTMLElement>('bars')
const chosen = ref<number>()
const pointed = ref<number>()
const last = computed(() => props.cells.length - 1)
const top = computed(() => Math.max(...props.cells.map(({ amount }) => amount ?? 0), 0) || 1)
const ratio = (cell: Cell) => (cell.amount ?? 0) / top.value
const name = (index: number) => {
  const cell = props.cells[index]
  const week = props.weeks[index]
  if (!cell || !week) return ''
  return [`${weekName(week)}${index === last.value ? ' (läuft)' : ''}: ${cell.value}`, cell.detail].filter(Boolean).join(' · ')
}
const reading = computed(() => name(pointed.value ?? chosen.value ?? Math.max(0, last.value - 1)))
const dense = computed(() => props.cells.length > 12)

function keydown(event: KeyboardEvent, index: number) {
  const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last.value }[event.key]
  if (next === undefined || next < 0 || next > last.value) return
  event.preventDefault()
  chosen.value = next
  bars.value?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
}
</script>

<template>
  <span v-if="small" class="spark" aria-hidden="true">
    <i v-for="(cell, index) in cells" :key="index" :class="{ now: index === last && cell.amount }" :style="{ '--ratio': ratio(cell) }" />
  </span>
  <div v-else class="history" role="group" :aria-label="label">
    <p class="reading" aria-hidden="true">{{ reading }}</p>
    <div ref="bars" class="bars">
      <button
        v-for="(cell, index) in cells"
        :key="index"
        type="button"
        class="week"
        :tabindex="index === (chosen ?? last) ? 0 : -1"
        :aria-label="name(index)"
        :aria-pressed="index === chosen"
        @click="chosen = index"
        @keydown="keydown($event, index)"
        @focus="pointed = index"
        @blur="pointed = undefined"
        @mouseenter="pointed = index"
        @mouseleave="pointed = undefined"
      >
        <span v-if="!dense" class="value">{{ cell.value }}</span>
        <span class="plot"><span class="fill" :class="{ now: index === last }" :style="{ '--ratio': ratio(cell) }" /></span>
        <span class="date">{{ dense && index % 4 !== last % 4 ? '' : index === last ? 'läuft' : weekStart(weeks[index]!) }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.spark {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  width: 132px;
  height: 22px;
  border-bottom: 1px solid var(--line);
}

.spark i {
  flex: 1 1 0;
  height: calc(var(--ratio) * 100%);
  background: var(--muted);
  border-radius: 1px 1px 0 0;
}

.reading {
  min-height: 20px;
  margin: 0 0 8px;
  color: var(--text);
  font-size: var(--text-s);
}

.bars {
  display: flex;
  gap: 2px;
}

.week {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  padding: 0;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.value,
.date {
  min-height: 18px;
  white-space: nowrap;
}

.plot {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: 96px;
  border-bottom: 1px solid var(--line);
}

.fill {
  width: min(70%, 28px);
  height: calc(var(--ratio) * 100%);
  background: var(--muted);
  border-radius: 4px 4px 0 0;
}

.week:is(:hover, :focus-visible, [aria-pressed='true']) .fill {
  background: var(--accent);
}

/* Die laufende Woche ist unvollständig: nur umrandet, dazu das Wort „läuft“. */
.now {
  background: transparent !important;
  border: 1px solid var(--muted);
  border-bottom: 0;
}
</style>

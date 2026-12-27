<script setup lang="ts">
/**
 * Das Blatt „Plan“ (agent-driven-interactions/43): Aufgaben mit Dauer zum An- und Abwählen; gewählte stehen vorn
 * in der Reihenfolge des Nutzers, mit zwei Knöpfen zum Verschieben (Alt+Pfeil hoch/runter mit dem Fokus in der
 * Zeile). Verplante Zeit und Rest stehen als Wort darüber, ein Zuviel ebenso. Jede Änderung ist nur lokale
 * Auswahl (`pick`); nach dem Verschieben behält derselbe Knopf am verschobenen Eintrag den Fokus.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { moveOfKey } from '../../interactions/block-keys'
import { movedOrder } from '../../interactions/compose-view'
import { chosenOf, leftWord, planRowsOf, planTimeOf, toggledTask, type PlanLeaf } from '../../interactions/plan-view'

const props = defineProps<{ leaf: PlanLeaf; values: ComposeValues | undefined; label?: string; disabled?: boolean }>()
const emit = defineEmits<{ pick: [order: string[]] }>()

const t = useMessages()
const words = computed(() => t.value.interactions)
const list = useTemplateRef<HTMLElement>('list')
const chosen = computed(() => chosenOf(props.leaf, props.values))
const rows = computed(() => planRowsOf(props.leaf, props.values))
const time = computed(() => planTimeOf(props.leaf, props.values))
const over = computed(() => time.value.limit !== undefined && time.value.used > time.value.limit)
const itemOf = (id: string) => props.leaf.items.find((item) => item.id === id)

/** Der verschobene Eintrag behält den Fokus, auch wenn die neue Reihenfolge erst später ankommt. */
let moved: { id: string; side: 'up' | 'down' } | undefined
function refocus(): void {
  const row = moved && list.value?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(moved.id)}"]`)
  const button = row?.querySelector<HTMLButtonElement>(`[data-move="${moved?.side}"]:not(:disabled)`)
  ;(button ?? row?.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus()
}
// Nur einmal nach dem Verschieben: Ein späteres An- oder Abwählen holt den Fokus nicht zurück.
watch(
  rows,
  () => {
    refocus()
    moved = undefined
  },
  { flush: 'post' }
)

async function move(index: number, delta: -1 | 1, side: 'up' | 'down'): Promise<void> {
  const next = movedOrder(chosen.value, index, delta)
  if (!next || props.disabled) return
  moved = { id: chosen.value[index] ?? '', side }
  emit('pick', next)
  await nextTick()
  refocus()
}

function key(event: KeyboardEvent, index: number): void {
  const delta = moveOfKey(event)
  if (!delta || index >= chosen.value.length) return
  event.preventDefault()
  void move(index, delta, delta < 0 ? 'up' : 'down')
}

const toggle = (id: string) => props.disabled || emit('pick', toggledTask(chosen.value, id))
</script>

<template>
  <fieldset class="plan-field" :disabled="disabled" data-test="leaf-plan">
    <legend dir="auto">
      {{ label ?? leaf.label }}<span v-if="leaf.optional" class="quiet"> · {{ words.compose.optional }}</span>
    </legend>
    <p v-if="time.limit !== undefined" class="time" role="status" data-test="plan-time">
      <strong>{{ words.plan.used(time.used, time.limit) }}</strong>
      <span :class="over ? 'over' : 'quiet'">{{ leftWord(leaf, values, words) }}</span>
    </p>
    <ol ref="list" class="entries">
      <li
        v-for="(id, index) in rows"
        :key="id"
        class="entry"
        :class="{ chosen: index < chosen.length }"
        :data-entry="id"
        @keydown="key($event, index)"
      >
        <label class="task">
          <input type="checkbox" :checked="index < chosen.length" @change="toggle(id)" />
          <span class="label" dir="auto">{{ itemOf(id)?.label ?? id }}</span>
          <span class="quiet">{{ words.plan.minutes(itemOf(id)?.minutes ?? 0) }}</span>
        </label>
        <template v-if="index < chosen.length">
          <span class="quiet place">{{ words.compose.place(index + 1) }}</span>
          <button
            type="button"
            class="button quiet small"
            data-move="up"
            :aria-label="words.compose.up(itemOf(id)?.label ?? id)"
            :disabled="index === 0"
            @click="move(index, -1, 'up')"
          >
            <span aria-hidden="true">↑</span>
          </button>
          <button
            type="button"
            class="button quiet small"
            data-move="down"
            :aria-label="words.compose.down(itemOf(id)?.label ?? id)"
            :disabled="index === chosen.length - 1"
            @click="move(index, 1, 'down')"
          >
            <span aria-hidden="true">↓</span>
          </button>
        </template>
      </li>
    </ol>
  </fieldset>
</template>

<style scoped>
.plan-field {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.time {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.over {
  color: var(--red);
}

.entries {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 2px 4px 2px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.entry.chosen {
  border-color: var(--line-accent);
  background: var(--selected);
}

.task {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  min-width: 0;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.quiet {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>

<script setup lang="ts">
/**
 * Das Blatt „Ranking“ im Compose-Baum (agent-driven-interactions/11): die Einträge in einer Reihenfolge, je Eintrag
 * Platz als Wort und zwei Knöpfe zum Verschieben; Alt+Pfeil hoch/runter verschiebt den Eintrag mit dem Fokus. Die
 * Reihenfolge des Agenten ist keine Antwort: Erst ein Verschieben oder „Reihenfolge übernehmen“ setzt sie. Nach
 * dem Verschieben behält derselbe Knopf am verschobenen Eintrag den Fokus.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { ComposeLeaf, ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { moveOfKey } from '../../interactions/block-keys'
import { movedOrder, orderOf } from '../../interactions/compose-view'

const props = defineProps<{
  leaf: ComposeLeaf & { kind: 'ranking' }
  values: ComposeValues | undefined
  disabled?: boolean
}>()
const emit = defineEmits<{ pick: [order: string[]] }>()

const t = useMessages()
const list = useTemplateRef<HTMLElement>('list')
const order = computed(() => orderOf(props.leaf, props.values))
const chosen = computed(() => props.values?.[props.leaf.id] !== undefined)
const labelOf = (id: string) => props.leaf.items.find((entry) => entry.id === id)?.label ?? id

/** Der verschobene Eintrag behält den Fokus, auch wenn die neue Reihenfolge erst später ankommt. */
let moved: { id: string; side: 'up' | 'down' } | undefined
function refocus(): void {
  const row = moved && list.value?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(moved.id)}"]`)
  const button = row?.querySelector<HTMLButtonElement>(`[data-move="${moved?.side}"]:not(:disabled)`)
  ;(button ?? row?.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus()
}
// Nur einmal nach dem Verschieben: Ein späterer Wert eines anderen Blatts holt den Fokus nicht zurück.
watch(
  order,
  () => {
    refocus()
    moved = undefined
  },
  { flush: 'post' }
)

async function move(index: number, delta: -1 | 1, side: 'up' | 'down'): Promise<void> {
  const next = movedOrder(order.value, index, delta)
  if (!next || props.disabled) return
  moved = { id: order.value[index] ?? '', side }
  emit('pick', next)
  await nextTick()
  refocus()
}

function key(event: KeyboardEvent, index: number): void {
  const delta = moveOfKey(event)
  if (!delta) return
  event.preventDefault()
  void move(index, delta, delta < 0 ? 'up' : 'down')
}
</script>

<template>
  <fieldset class="ranking-field" :disabled="disabled" data-test="leaf-ranking">
    <legend dir="auto">
      {{ leaf.label }}<span v-if="leaf.optional" class="quiet"> · {{ t.interactions.compose.optional }}</span>
    </legend>
    <ol ref="list" class="entries">
      <li v-for="(id, index) in order" :key="id" class="entry" :data-entry="id" @keydown="key($event, index)">
        <span class="place">{{ t.interactions.compose.place(index + 1) }}</span>
        <span class="label" dir="auto">{{ labelOf(id) }}</span>
        <button
          type="button"
          class="button quiet small"
          data-move="up"
          :aria-label="t.interactions.compose.up(labelOf(id))"
          :disabled="index === 0"
          @click="move(index, -1, 'up')"
        >
          <span aria-hidden="true">↑</span>
        </button>
        <button
          type="button"
          class="button quiet small"
          data-move="down"
          :aria-label="t.interactions.compose.down(labelOf(id))"
          :disabled="index === order.length - 1"
          @click="move(index, 1, 'down')"
        >
          <span aria-hidden="true">↓</span>
        </button>
      </li>
    </ol>
    <p v-if="!chosen" class="open">
      <span class="quiet" role="status">{{ t.interactions.compose.orderOpen }}</span>
      <button type="button" class="button small" data-test="keep-order" @click="emit('pick', order)">
        {{ t.interactions.compose.keepOrder }}
      </button>
    </p>
  </fieldset>
</template>

<style scoped>
.ranking-field {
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

.entries {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.place,
.quiet {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.label {
  overflow-wrap: anywhere;
}

.open {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
}
</style>

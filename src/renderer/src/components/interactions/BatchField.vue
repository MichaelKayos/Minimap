<script setup lang="ts">
/**
 * Das Sammelreview im App-Rahmen (agent-driven-interactions/44): je Vorschlag eine Gruppe nativer Optionsfelder
 * „Übernehmen“, „Zurückstellen“, „Verwerfen“, ohne Vorauswahl; offen bleibt ein Vorschlag als Wort sichtbar. Die
 * Anzeige-Reihenfolge (wie vorgeschlagen oder offene zuerst, beim Umschalten festgehalten) ist nur Ansicht: Jede Wahl geht über die ID des
 * Vorschlags an den Hauptprozess. Kein Eintrag schreibt Dateien.
 */
import { computed, ref, useId } from 'vue'
import { BATCH_ACTIONS, withAction, type BatchAction } from '../../../../shared/interactions/quick/compose-batch'
import type { ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import {
  BATCH_ORDERS,
  batchProgressWord,
  batchRowsOf,
  rowsIn,
  type BatchLeaf,
  type BatchOrder
} from '../../interactions/batch-view'

const props = defineProps<{ leaf: BatchLeaf; values: ComposeValues | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [value: string[]] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.review.batch)
const group = useId()
/** Die beim Umschalten festgehaltene Reihenfolge; ohne sie wie vorgeschlagen. Eine Wahl verschiebt keine Zeile. */
const held = ref<string[]>()
const order = computed<BatchOrder>(() => (held.value ? 'open-first' : 'given'))
const rows = computed(() => rowsIn(batchRowsOf(props.leaf, props.values, 'given'), held.value))
const progress = computed(() => batchProgressWord(props.leaf, props.values, t.value.interactions))
const orderWord = (item: BatchOrder) => (item === 'given' ? words.value.given : words.value.openFirst)

function arrange(item: BatchOrder): void {
  held.value = item === 'given' ? undefined : batchRowsOf(props.leaf, props.values, item).map((row) => row.id)
}

function choose(itemId: string, action: BatchAction): void {
  const next = props.disabled ? undefined : withAction(props.leaf, props.values?.[props.leaf.id], itemId, action)
  if (next) emit('pick', next)
}
</script>

<template>
  <div class="batch-field" data-test="block-batch">
    <div class="control-row">
      <strong class="progress" data-test="batch-progress">{{ progress }}</strong>
      <div class="segmented" role="group" :aria-label="words.order">
        <button
          v-for="item in BATCH_ORDERS"
          :key="item"
          type="button"
          :data-order="item"
          :aria-pressed="order === item"
          @click="arrange(item)"
        >
          {{ orderWord(item) }}
        </button>
      </div>
    </div>
    <ul class="compact-list" :aria-label="words.suggestions">
      <li v-for="row in rows" :key="row.id" :data-entry="row.id">
        <fieldset class="row" :disabled="disabled">
          <legend dir="auto">{{ row.label }}</legend>
          <label
            v-for="action in BATCH_ACTIONS"
            :key="action"
            class="action"
            :class="{ chosen: row.action === action }"
          >
            <input
              type="radio"
              :name="`${group}-${row.id}`"
              :value="action"
              :checked="row.action === action"
              @change="choose(row.id, action)"
            />
            {{ words.action[action] }}
          </label>
          <span v-if="row.action === 'open'" class="open">{{ words.action.open }}</span>
        </fieldset>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.batch-field {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.progress {
  flex: 1;
  min-width: 0;
  font-weight: normal;
}

ul {
  gap: 6px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

legend {
  float: left;
  flex: 1 1 16ch;
  min-width: 0;
  padding: 0;
  overflow-wrap: anywhere;
}

.action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.action.chosen {
  color: var(--accent);
}

.row:disabled .action {
  cursor: default;
}

.open {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

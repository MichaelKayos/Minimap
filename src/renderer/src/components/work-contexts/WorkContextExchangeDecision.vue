<script setup lang="ts">
/**
 * Ein Teil im Abgleich der Austauschfassung (M15, Ticket 68; Clickdummy 08, D44): Name, was die Datei tat,
 * Basis und beide Fassungen gleich gewichtet nebeneinander, im schmalen Feld untereinander. Braucht der Teil
 * eine Entscheidung, stehen lokale Fassung, Kombination und Dateifassung als gleichrangige Knöpfe ohne
 * Vorauswahl da; das Kombinationsfeld erscheint erst nach der Wahl. Die technische Kennung ist eingeklappt.
 */
import { computed } from 'vue'
import { needsDecision, type Direction } from '../../../../shared/work-contexts/exchange-compare'
import type { CompareRow } from '../../../../shared/work-contexts/exchange-import'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextExchangeReconcileStore } from '../../stores/work-context-exchange-reconcile'
import { choiceOf, type Choice } from '../../work-contexts/exchange-decisions'

const props = defineProps<{ item: CompareRow; direction: Direction }>()

const t = useMessages()
const words = computed(() => t.value.workContextExchange.reconcile)
const store = useWorkContextExchangeReconcileStore()
const name = computed(() => (props.item.part === 'title' ? t.value.workContextExchange.title : props.item.name))
const asks = computed(() => needsDecision(props.item, props.direction))
const choice = computed(() => choiceOf(store.decisions[props.direction], props.item))
const text = computed(() => store.decisions[props.direction].texts[props.item.key] ?? '')
const choices: Choice[] = ['local', 'combined', 'file']
const label = (option: Choice) => (option === 'combined' ? words.value.combine : words.value[option])
const shown = (value: string | null | undefined) =>
  value === undefined ? words.value.baseUnknown : value === null ? words.value.absent : value
</script>

<template>
  <li class="exchange-decision" :data-change="item.change">
    <div class="head">
      <b>{{ name }}</b>
      <span class="muted">{{ words.changes[item.change] }}</span>
    </div>
    <details v-if="item.part === 'entry'">
      <summary>{{ t.workContextExchange.technicalId }}</summary>
      <code>{{ item.key }}</code>
    </details>
    <div class="versions">
      <div v-if="asks">
        <small>{{ words.base }}</small>
        <pre class="box">{{ shown(item.base) }}</pre>
      </div>
      <div>
        <small>{{ words.local }}</small>
        <pre class="box">{{ shown(item.local) }}</pre>
      </div>
      <div>
        <small>{{ words.file }}</small>
        <pre class="box">{{ shown(item.file) }}</pre>
      </div>
    </div>
    <div v-if="asks" class="choices" role="group" :aria-label="words.choices(name)">
      <button
        v-for="option in choices"
        :key="option"
        type="button"
        class="button small"
        :aria-pressed="choice === option"
        @click="store.decide(direction, item, option)"
      >
        {{ label(option) }}
      </button>
    </div>
    <label v-if="asks && choice === 'combined'" class="combined">
      {{ words.combined }}
      <textarea
        rows="4"
        :value="text"
        @input="store.combine(direction, item.key, ($event.target as HTMLTextAreaElement).value)"
      />
    </label>
  </li>
</template>

<style scoped>
.exchange-decision {
  display: grid;
  gap: 4px;
  min-width: 0;
  container-type: inline-size;
}
.head,
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.versions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12em, 1fr));
  gap: 8px;
}
.versions > div {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.box {
  margin: 0;
  max-height: 12em;
  overflow: auto;
  white-space: pre-wrap;
}
.combined {
  display: grid;
  gap: 2px;
}
.muted,
code,
small {
  color: var(--muted);
  font-size: var(--text-s);
}
button[aria-pressed='true'] {
  border-color: var(--accent);
}
</style>

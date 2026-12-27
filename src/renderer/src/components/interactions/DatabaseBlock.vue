<script setup lang="ts">
/**
 * Der Baustein `database` im App-Rahmen (agent-driven-interactions/55, Q89): die Tabellen mit Schlüsseln und Beziehung
 * in der Datensicht aus 37 (nur Ansicht, als Bereich per Tastatur erreichbar), darunter der Name der neuen Spalte in
 * der Zieltabelle (`targetOf`) mit seinem Zustand als Wort, Datentyp und Pflicht ohne Vorauswahl. Ist der Vorschlag
 * vollständig, stehen bestehende Zeilen, Füllwert, Beispieldaten und die SQL-Vorschau darunter. Alles ist nur lokale
 * Auswahl je Blatt; gesendet wird über die Aktionen des Rahmens, erst mit gültigem, freiem Namen. Kein SQL läuft,
 * keine Datenbank wird gefragt.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { targetOf } from '../../../../shared/interactions/quick/compose-database'
import { DATABASE_FIELDS, databasePayloadOf } from '../../../../shared/interactions/quick/database'
import { migrationSqlOf } from '../../../../shared/interactions/quick/database-sql'
import { useMessages } from '../../composables/use-i18n'
import {
  columnStateWord,
  databaseLeafOf,
  fillWord,
  nullabilityOptions,
  rowsWord,
  sampleDataset,
  schemaDataset,
  typeOptions
} from '../../interactions/database-view'
import { useInteractionsStore } from '../../stores/interactions'
import NativeBlockData from '../sessions/NativeBlockData.vue'
import ChoiceField from './ChoiceField.vue'
import TextField from './TextField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.database)
const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() => databaseLeafOf(props.item.compose ?? []))
const target = computed(() => (leaf.value ? targetOf(leaf.value) : undefined))
const schema = computed(() => (leaf.value ? schemaDataset(leaf.value, words.value) : undefined))
const valueOf = (id: string): string | undefined => {
  const value = props.item.values?.[id]
  return typeof value === 'string' ? value : undefined
}
const columnState = computed(() =>
  leaf.value ? columnStateWord(leaf.value, valueOf(DATABASE_FIELDS.column), words.value) : undefined
)
const proposal = computed(() => databasePayloadOf(props.item.compose ?? [], props.item.values ?? {}))
const sample = computed(() =>
  proposal.value && leaf.value ? sampleDataset(proposal.value, leaf.value, words.value) : undefined
)
const sql = computed(() => (proposal.value && target.value ? migrationSqlOf(target.value.label, proposal.value) : ''))

const pick = (leafId: string, value: string) => void store.select(props.item, { leafId, value })
</script>

<template>
  <div v-if="leaf && target && schema" class="database-block" data-test="block-database">
    <section class="part" data-test="database-schema" :aria-label="words.schema">
      <NativeBlockData :block="schema" plain />
    </section>
    <div class="column">
      <TextField
        :data-field="DATABASE_FIELDS.column"
        :label="words.column(target.label)"
        :value="valueOf(DATABASE_FIELDS.column)"
        single-line
        :disabled="disabled"
        @pick="pick(DATABASE_FIELDS.column, $event)"
      />
      <p v-if="columnState" class="state" role="status" data-test="database-column-state">{{ columnState }}</p>
    </div>
    <ChoiceField
      data-test="database-type"
      :legend="words.type"
      :options="typeOptions()"
      :value="valueOf(DATABASE_FIELDS.type)"
      :disabled="disabled"
      @pick="pick(DATABASE_FIELDS.type, $event)"
    />
    <ChoiceField
      data-test="database-required"
      :legend="words.nullability"
      :options="nullabilityOptions(words)"
      :value="valueOf(DATABASE_FIELDS.required)"
      :disabled="disabled"
      @pick="pick(DATABASE_FIELDS.required, $event)"
    />
    <template v-if="proposal && sample">
      <dl class="facts" data-test="database-facts">
        <dt>{{ words.existingRows }}</dt>
        <dd>{{ rowsWord(leaf.rows) }}</dd>
        <dt>{{ words.fill }}</dt>
        <dd><code>{{ fillWord(proposal.fill) }}</code></dd>
      </dl>
      <section class="part" data-test="database-sample" :aria-label="words.sample">
        <NativeBlockData :block="sample" plain />
      </section>
      <section class="part" data-test="database-sql" :aria-label="words.sql">
        <p class="sql-head">
          <span>{{ words.sql }}</span>
          <span class="quiet" data-test="database-sql-state">{{ words.notRun }}</span>
        </p>
        <pre class="sql" tabindex="0" dir="ltr"><code>{{ sql }}</code></pre>
      </section>
    </template>
  </div>
</template>

<style scoped>
.database-block,
.part,
.column {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.part,
.column {
  gap: 8px;
}

.state,
.sql-head {
  margin: 0;
}

.state,
.quiet {
  color: var(--muted);
}

.sql-head {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
}

.facts dd {
  margin: 0;
}

.sql {
  margin: 0;
  padding: 8px;
  overflow: auto;
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--inset);
  border-radius: var(--radius-m);
}
</style>

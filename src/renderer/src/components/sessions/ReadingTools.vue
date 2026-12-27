<script setup lang="ts">
/**
 * Die Werkzeug-Aufrufe zwischen zwei Nachrichten in einer Zeile. Nennt mindestens ein Aufruf sein Ziel, lässt sie sich
 * aufklappen und zeigt je Aufruf Name und Ziel (remote-control/05).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { toolLabel, toolSummary, type ReadingRow } from '../../sessions/reading'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ row: Extract<ReadingRow, { kind: 'tools' }> }>()

const t = useMessages()
const title = computed(() => props.row.tools.map(({ name, count }) => `${name} ×${count}`).join('\n'))
const expandable = computed(() => props.row.calls.some(({ target }) => target))
/** Die Aufrufe stehen erst aufgeklappt im Dokument: Ein langer Verlauf hat Tausende. */
const open = ref(false)
const onToggle = (event: Event): void => {
  open.value = (event.currentTarget as HTMLDetailsElement).open
}
</script>

<template>
  <component :is="expandable ? 'details' : 'div'" class="tools" @toggle="onToggle">
    <component :is="expandable ? 'summary' : 'p'" class="tool" :title="title">
      <AppIcon v-if="expandable" name="right" />
      <span class="tool-count">{{ t.files.reading.tools(row.count) }}</span>{{ ' ' }}
      <span class="tool-names">{{ toolSummary(row.tools) }}</span>{{ ' ' }}
      <span v-if="row.subagents" class="tool-sub">{{ t.files.reading.toolsSubagents(row.subagents) }}</span>
    </component>
    <ul v-if="expandable && open" class="calls">
      <li v-for="(call, index) in row.calls" :key="index">
        <span :title="call.name">{{ toolLabel(call.name) }}</span>
        <code v-if="call.target">{{ call.target }}</code>
      </li>
    </ul>
  </component>
</template>

<style scoped>
.tools {
  --tool-indent: var(--reading-gutter);
  --tool-mark: 22px;

  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Eingeklappt: eine Zeile für alle Aufrufe zwischen zwei Nachrichten, eingerückt wie der Text. */
.tool {
  display: flex;
  gap: 8px;
  max-width: 100%;
  margin: 0;
  padding: 4px 0 4px var(--tool-indent);
  overflow: hidden;
  white-space: nowrap;
}

/* Der Pfeil steht vor der Textkante, damit alle Zeilen an ihr beginnen. */
summary.tool {
  align-items: center;
  margin-left: calc(var(--tool-indent) - var(--tool-mark));
  padding-left: 0;
  border-radius: var(--radius-s);
  list-style: none;
  cursor: pointer;
}

summary.tool:hover {
  color: var(--text);
}

.ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
}

[open] > .tool > .ui-icon {
  transform: rotate(90deg);
}

.tool-count {
  flex: none;
  font-weight: 600;
}

.tool-names {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tool-sub {
  flex: none;
}

/* Die Namen bilden eine Spalte, so breit wie der längste, höchstens ein Drittel. */
.calls {
  display: grid;
  grid-template-columns: fit-content(33%) minmax(0, 1fr);
  column-gap: 12px;
  margin: 0 0 8px;
  padding: 0 0 0 var(--tool-indent);
  list-style: none;
}

.calls li {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  padding: 2px 0;
  overflow-wrap: anywhere;
}

/* Ohne Ziel hat der Name die ganze Zeile, etwa die Beschreibung eines Subagents. */
.calls span:only-child {
  grid-column: 1 / -1;
}

.calls code {
  color: var(--text);
  font-family: var(--mono);
}

@container (max-width: 560px) {
  .tools {
    --tool-indent: 0px;
  }

  summary.tool {
    margin-left: 0;
  }

  .calls {
    padding-left: var(--tool-mark);
  }
}
</style>

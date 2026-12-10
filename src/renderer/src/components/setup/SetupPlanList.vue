<script setup lang="ts">
import type { SetupPlanItem } from '../../../../shared/setup/model'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import { templateName, type SetupRow } from '../../setup/plan-groups'
import SetupPlanRow from './SetupPlanRow.vue'

/**
 * Eine Liste aus dem Plan von „Projekt einrichten“: je Zeile Pfad und was damit
 * geschieht, oder ein Ordner mit mehreren neuen Namen (`SetupPlanRow`); die
 * Startvorlagen eingeklappt in einer Zeile am Ende. Ohne Zeilen nichts. Die
 * Stile gelten auch in den Zeilen, daher `:deep`.
 */
withDefaults(defineProps<{ rows: SetupRow[]; templates?: SetupPlanItem[] }>(), { templates: () => [] })
const t = useMessages()

const rowKey = (item: SetupPlanItem): string => `${item.kind}:${item.path}`
const keyOf = (row: SetupRow): string => (row.kind === 'item' ? rowKey(row.item) : `folder:${row.folder}`)
</script>

<template>
  <ul v-if="rows.length || templates.length" class="plan">
    <SetupPlanRow v-for="row in rows" :key="keyOf(row)" :row="row" />
    <li v-if="templates.length" class="templates">
      <details>
        <summary>
          <code
            ><AppIcon name="right" class="disclosure" /><span class="dir">.minimap/</span
            ><span class="name">templates/</span></code
          >
          <span class="action">{{ t.setup.dialog.templates(templates.length) }}</span>
        </summary>
        <ul class="template-names">
          <li v-for="item in templates" :key="rowKey(item)"><code>{{ templateName(item) }}</code></li>
        </ul>
      </details>
    </li>
  </ul>
</template>

<style scoped>
.plan,
.template-names {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan > li,
.templates summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 12px;
  min-height: 22px;
}

.plan :deep(code),
.template-names code {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

/* Ordner einmal, die Namen dahinter, durch Punkte getrennt. */
.plan > li.folder-row {
  justify-content: flex-start;
  gap: 2px 6px;
}

.plan :deep(.names) {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan :deep(.names li + li::before) {
  padding: 0 7px;
  color: var(--hidden);
  content: '·';
}

/* Der Ordner leise, der Name hell: So findet das Auge die Datei. */
.plan :deep(.dir) {
  color: var(--muted);
  font-size: var(--text-m);
}

.plan :deep(.name) {
  font-size: var(--text-m);
  color: var(--text);
}

.plan :deep(.action) {
  color: var(--muted);
  font-size: var(--text-m);
}

/* Ergänzt statt angelegt: Das einzige, was eine vorhandene Datei ändert, steht hell da. */
.plan .action-section :deep(.action) {
  color: var(--text);
}

.templates details {
  flex: 1;
}

/* Wie „Bleibt, wie es ist“ im Dialog. */
.templates summary {
  cursor: pointer;
  border-radius: var(--radius-s);
  list-style: none;
}

.templates summary::-webkit-details-marker {
  display: none;
}

/* Ein eigener Pfeil vor dem Ordner, wie im Explorer: zu nach rechts, offen nach unten. Er hängt links in den Rand. */
.templates summary code {
  position: relative;
}

.templates .disclosure {
  position: absolute;
  top: 50%;
  left: -16px;
  width: 14px;
  height: 14px;
  margin-top: -7px;
  color: var(--muted);
  transition: transform 120ms ease-out;
}

.templates details[open] .disclosure {
  transform: rotate(90deg);
}

.templates summary:hover .action {
  color: var(--text);
}

.template-names {
  flex-flow: row wrap;
  gap: 4px 6px;
  padding: 6px 0 4px;
}

.template-names code {
  padding: 1px 7px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

@media (prefers-reduced-motion: reduce) {
  .templates .disclosure {
    transition: none;
  }
}
</style>

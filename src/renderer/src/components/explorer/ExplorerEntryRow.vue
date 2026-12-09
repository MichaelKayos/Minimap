<script setup lang="ts">
/**
 * Eine Zeile des Datei-Baums für Datei oder Ordner: Pfeil, Symbol, Name und das Zeichen für einen
 * Verweis. Rolle, Zustand und Ereignisse setzt der Baum (`FileExplorer.vue`) auf das `li`.
 */
import { useMessages } from '../../composables/use-i18n'
import { visibleName } from '../../terminal/mention'
import FileGlyph from './FileGlyph.vue'

defineProps<{
  name: string
  folder: boolean
  /** Der Baum sieht in den Ordner hinein: Er hat einen Pfeil. */
  expandable: boolean
  expanded: boolean
  link?: string | undefined
  /** Die Datei steht schon in einem Feld (app-rahmen/39): ausgegraut, mit dem Wort dazu. */
  inField?: boolean
}>()

const t = useMessages()
</script>

<template>
  <li :class="{ 'in-field': inField }">
    <span class="disclosure" aria-hidden="true">
      <svg v-if="expandable" class="icon" viewBox="0 0 20 20">
        <path :d="expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'" />
      </svg>
    </span>
    <FileGlyph :name="name" :folder="folder" :expanded="expanded" />
    <bdi class="name">{{ visibleName(name) }}</bdi>
    <span v-if="inField" class="in-field-label">· {{ t.files.explorer.inField }}</span>
    <svg v-if="link" class="icon link" viewBox="0 0 20 20" :aria-label="t.files.explorer.link" role="img">
      <path d="M6 14 14 6M7 6h7v7" />
    </svg>
  </li>
</template>

<style scoped>
.icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.disclosure {
  display: grid;
  place-items: center;
  flex: none;
  width: 12px;
  color: var(--hidden);
}

.disclosure .icon,
.link {
  width: 12px;
  height: 12px;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.in-field {
  color: var(--muted);
  cursor: default;
}

.in-field:hover {
  background: none;
}

.in-field :deep(svg) {
  opacity: 0.6;
}

.in-field-label {
  flex: none;
  color: var(--hidden);
  white-space: nowrap;
}

.link {
  margin-left: auto;
  color: var(--muted);
}
</style>

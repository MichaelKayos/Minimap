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
  /** Die Datei steht schon in einem Feld (app-rahmen/39): mit dem Wort dazu, nicht ausgegraut, denn ein Klick macht ihr Feld aktiv. */
  origin?: string | undefined
  inField?: boolean
  /** Der Eintrag wird gerade gelöscht: Kreis und Wort statt Hinweis auf das Feld. */
  deleting?: boolean
}>()

const t = useMessages()
</script>

<template>
  <li>
    <span class="disclosure" aria-hidden="true">
      <svg v-if="expandable" class="line-icon" viewBox="0 0 20 20">
        <path :d="expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5'" />
      </svg>
    </span>
    <FileGlyph :name="name" :folder="folder" :expanded="expanded" />
    <bdi class="name">{{ visibleName(name) }}</bdi>
    <span v-if="deleting" class="spinner small" aria-hidden="true"></span>
    <span v-if="deleting" class="in-field-label">{{ t.files.explorer.deleting }}</span>
    <span v-else-if="inField" class="in-field-label">· {{ t.files.explorer.inField }}</span>
    <span v-if="origin" class="in-field-label" :title="origin">↳ {{ t.outsideImport.imported }}</span>
    <svg v-if="link" class="line-icon link" viewBox="0 0 20 20" :aria-label="t.files.explorer.link" role="img">
      <path d="M6 14 14 6M7 6h7v7" />
    </svg>
  </li>
</template>

<style scoped>
.disclosure {
  display: grid;
  place-items: center;
  flex: none;
  width: 12px;
  color: var(--hidden);
}

.disclosure .line-icon,
.link {
  width: 12px;
  height: 12px;
}

.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.in-field-label {
  flex: none;
  color: var(--hidden);
  white-space: nowrap;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.spinner {
  margin-left: 6px;
}

.link {
  margin-left: auto;
  color: var(--muted);
}
</style>

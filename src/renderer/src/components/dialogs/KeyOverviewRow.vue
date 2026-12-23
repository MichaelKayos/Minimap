<script setup lang="ts">
/**
 * Eine Zeile im Dialog „Tastenkürzel“ (hotkeys-anzeigen/03): Aktion, bei
 * ortsgebundenen Kürzeln der Ort grau dahinter, rechts die Tasten als Kappen;
 * Treffer des Filters markiert.
 */
import { computed } from 'vue'
import type { FoundRow } from '../../../../shared/key-overview-filter'
import { useMessages } from '../../composables/use-i18n'
import { keyPieces, rangeParts } from '../../menus/key-overview-keys'
import MarkedText from '../search/MarkedText.vue'

const props = defineProps<{ row: FoundRow }>()
const t = useMessages()
const pieces = computed(() => keyPieces(props.row))
</script>

<template>
  <li class="key-row">
    <!-- Ein Befehl einer Nutzer-Erweiterung steht in der Sprache ihres Katalogs (erweiterungen/28). -->
    <span class="action" :lang="row.lang">
      <MarkedText :parts="rangeParts(row.action, row.found.action)" />
      <span v-if="row.where !== undefined" class="where">
        · <MarkedText :parts="rangeParts(row.where, row.found.where)" />
      </span>
    </span>
    <span class="keys">
      <!-- Die Leerzeichen sieht man nicht (Abstand: `gap`); Screenreader und Kopieren bekommen Wörter. -->
      <template v-for="(piece, index) in pieces" :key="index">
        <span v-if="piece.or" class="or">{{ ` ${t.keyOverview.dialog.or} ` }}</span>
        <kbd class="key-hint" :class="{ found: piece.found }">{{ piece.key }}</kbd>{{ ' ' }}
      </template>
    </span>
  </li>
</template>

<style scoped>
.key-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 8px;
  border-radius: var(--radius-m);
}

.action {
  min-width: 0;
}

.where,
.or {
  color: var(--muted);
}

.keys {
  display: inline-flex;
  flex: none;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-end;
  gap: 4px;
  max-width: 55%;
}

.or {
  font-size: var(--text-s);
}

/* Die Taste passt zum Filter: hervorgehoben wie ein Treffer im Text (MarkedText.vue). */
.found {
  color: var(--accent);
  border-color: var(--accent);
}
</style>

<script setup lang="ts">
/**
 * Die Übersicht der Whiteboards im Hauptbereich (whiteboards/02 und 03, Spec Entscheidungen 1,
 * 2 und 11): Ribbon und „Gehe zu › Whiteboards“ öffnen sie. Sie zeigt die Boards des gewählten
 * Speicherbereichs als Kacheln mit Vorschau; Suche (hier) und Ansicht (Seitenleiste: „Alle
 * Whiteboards“, „Ohne Gruppe“) wirken zusammen. Ein Board öffnet sich im Canvas-Editor
 * (whiteboard-canvas/01). Die Übersicht bleibt dabei stehen, nur verborgen: Zurück findet
 * denselben Ausschnitt (Suche und Ansicht im Store), die Kachel des Boards bekommt den Fokus und
 * liest ihre Vorschau neu. Ohne Seitenleiste, im schmalen Fenster oder eingeklappt, trägt der Kopf den Speicherbereich selbst.
 * Eine Gruppe als Ansicht trägt ihren vollständigen Pfad als Titel; das Kontextmenü einer
 * Kachel ordnet das Board einer Gruppe zu (whiteboards/04). Die Kacheln selbst, ihre Abschnitte und das Umordnen
 * liegen in `WhiteboardSections.vue`.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { WhiteboardLibrary } from '../../../../shared/contract/whiteboard-library'
import { groupPathText, groupTree } from '../../../../shared/whiteboards/group-tree'
import { useMessages } from '../../composables/use-i18n'
import { useLibraryBoards } from '../../composables/use-library-boards'
import { useNewWhiteboard } from '../../composables/use-new-whiteboard'
import { useDrawerStore } from '../../stores/drawer'
import { useSidebarStore } from '../../stores/sidebar'
import { useWhiteboardLibraryStore } from '../../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../../stores/whiteboard-overview'
import { useWhiteboardPreviewsStore } from '../../stores/whiteboard-previews'
import { useWhiteboardScopeStore } from '../../stores/whiteboard-scope'
import { overviewResult, shownView } from '../../whiteboards/overview-filter'
import WhiteboardTileGroups from './WhiteboardTileGroups.vue'
import WhiteboardEditor from './WhiteboardEditor.vue'
import WhiteboardScopeSwitch from './WhiteboardScopeSwitch.vue'
import WhiteboardSections from './WhiteboardSections.vue'
import WhiteboardTemplates from './WhiteboardTemplates.vue'
import { useWhiteboardTemplatesStore } from '../../stores/whiteboard-templates'

type Board = WhiteboardLibrary['boards'][number]

defineEmits<{ back: [] }>()

const t = useMessages()
const drawer = useDrawerStore()
const sidebar = useSidebarStore()
const scope = useWhiteboardScopeStore()
const library = useWhiteboardLibraryStore()
const overview = useWhiteboardOverviewStore()
const previews = useWhiteboardPreviewsStore()
const sections = useTemplateRef('sections')
const newWhiteboard = useNewWhiteboard()
/** Statt der Boards die Vorlagen (whiteboard-vorlagen/01). */
const templates = useWhiteboardTemplatesStore()

watch(
  () => scope.scope,
  (next) => {
    // Vorschauen gelten für den Stand beim Laden: Eine neue Übersicht liest sie neu.
    previews.clear()
    void library.load(next)
  },
  { immediate: true }
)

const { current, boards } = useLibraryBoards()
/** Die Ansicht, die gilt: eine verschwundene Gruppe zeigt „Alle Whiteboards“. */
const shown = computed(() => shownView(overview.view, current.value?.groups ?? []))
const result = computed(() => overviewResult(boards.value, { query: overview.query, view: shown.value }))
const tileGroups = useTemplateRef('tileGroups')

const title = computed(() =>
  shown.value === 'ungrouped'
    ? t.value.whiteboards.ungrouped
    : shown.value === 'all'
      ? t.value.whiteboards.title
      : groupPathText(tree.value, shown.value)
)

/** Die Gruppe einer Kachel mit vollständigem Pfad: Gleiche Namen unter verschiedenen Eltern bleiben unterscheidbar. */
const tree = computed(() => groupTree(current.value?.groups ?? []))
const groupOf = (board: Board): string =>
  (board.group !== undefined ? groupPathText(tree.value, board.group) : '') || t.value.whiteboards.ungrouped

function open(board: Board): void {
  overview.remember(board.id)
  library.open({ scope: scope.scope, path: board.path, name: board.name })
}

/** Der Editor schließt sich selbst nur ohne lesbare Datei: Die Bibliothek sieht nach, was es noch gibt. */
function closeGone(): void {
  library.close()
  void library.load(scope.scope)
}

/** Zurück aus dem Editor: Die Kachel des Boards liest neu und bekommt den Fokus. */
watch(
  () => library.opened,
  async (now, before) => {
    if (now || !before) return
    previews.refresh({ scope: before.scope, path: before.path })
    await nextTick()
    sections.value?.focusBoard(overview.lastOpened)
  }
)
</script>

<template>
  <div class="whiteboards-page">
    <WhiteboardEditor v-if="library.opened" :board="library.opened" @close="closeGone" />
    <WhiteboardTemplates v-if="templates.shown" v-show="!library.opened" />
    <section v-show="!library.opened && !templates.shown" class="page whiteboards" aria-labelledby="whiteboards-title">
      <header>
        <div class="title-row">
          <h1 id="whiteboards-title" class="page-title">{{ title }}</h1>
          <WhiteboardScopeSwitch v-if="drawer.narrow || sidebar.collapsed" />
          <div class="actions">
            <button type="button" class="button primary new-board" aria-haspopup="dialog" @click="newWhiteboard()">
              {{ t.whiteboardCreate.open }}
            </button>
          </div>
        </div>
        <input
          :value="overview.query"
          type="search"
          class="search board-search"
          autocomplete="off"
          :placeholder="t.whiteboards.search"
          :aria-label="t.whiteboards.search"
          @input="overview.search(($event.target as HTMLInputElement).value)"
        />
      </header>
      <div class="body">
        <WhiteboardSections
          v-if="result.kind === 'boards'"
          ref="sections"
          :scope="scope.scope"
          :boards="result.boards"
          :label="title"
          :group-of="groupOf"
          @open="open"
          @menu="(board, event) => tileGroups?.showMenu(board, event)"
        />
        <p v-else-if="result.kind === 'noMatch'" class="notice empty">{{ t.whiteboards.noMatch }}</p>
        <p v-else class="notice empty">{{ t.whiteboards.empty }}</p>
        <p v-if="current?.truncated" class="notice">{{ t.whiteboard.truncated }}</p>
      </div>
    </section>
    <WhiteboardTileGroups ref="tileGroups" />
  </div>
</template>

<style scoped>
/* Eine Wurzel für `v-show` der Hauptseiten; Editor und Übersicht bleiben Kinder des Hauptbereichs. */
.whiteboards-page {
  display: contents;
}

/* Den Platz im Raster des Hauptbereichs braucht darum jedes Kind selbst, sonst rutscht es unter die erste Zeile. */
.whiteboards-page > * {
  grid-area: 1 / 1;
}

.whiteboards {
  flex: 1;
}

.board-search {
  width: min(360px, 100%);
}
</style>

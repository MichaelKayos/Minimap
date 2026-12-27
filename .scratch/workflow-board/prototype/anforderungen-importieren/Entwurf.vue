<script setup lang="ts">
/**
 * Clickdummy workflow-board/61, gebaut in 62: das echte Fenster der App (`App.vue`) mit dem Feature Backlog, „⋯“ in
 * dessen Kopfzeile und dem echten Dialog „Anforderungen importieren“ mit seinem Store. Nur die Antworten von
 * `workflow-import.*` sind erfunden (zustaende.ts). Ein Zustand aus dem Panel oder dem Hash öffnet den Dialog neu und
 * führt den Store bis dorthin.
 */
import { nextTick, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useRequirementsImportStore } from '@src/renderer/src/stores/requirements-import'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useClickdummy } from '@clickdummy/kit'
import { closedState } from './zustaende'

const { state } = useClickdummy()
const actions = useSidebarActions()
const dialogs = useWorkflowDialogsStore()
const store = useRequirementsImportStore()

/** Wartet, bis das Fenster der Umgebung steht; davor geht kein Sprung ins Feature Backlog. */
async function ready(): Promise<void> {
  for (let tries = 0; tries < 200 && !document.querySelector('.environment'); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

const read = ['zuordnung', 'felder', 'vorschau', 'probleme', 'schreibt', 'ergebnis']
const previewed = ['vorschau', 'probleme', 'schreibt', 'ergebnis']

/** Führt den Store vom leeren Dialog bis zum Zustand `name`. */
async function drive(name: string): Promise<void> {
  if (name === 'liest') void store.choose()
  if (!read.includes(name)) return
  await store.choose()
  if (name === 'felder') store.setFieldsOpen(true)
  if (!previewed.includes(name)) return
  await store.preview()
  if (name === 'probleme') {
    store.toggleProblem('parent-not-found', true)
    store.toggleProblem('duplicate-name', true)
  }
  if (name === 'schreibt' || name === 'ergebnis') await store.start()
}

watch(
  state,
  async (name) => {
    await ready()
    actions.features()
    dialogs.close()
    if (name === closedState) return
    await nextTick()
    dialogs.show({ kind: 'import' })
    // Der Dialog lädt nach und setzt den Store beim Einhängen zurück: erst danach führen.
    for (let tries = 0; tries < 200 && !document.querySelector('.import-dialog'); tries++) {
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    await drive(name)
  },
  { immediate: true }
)
</script>

<template>
  <App />
</template>

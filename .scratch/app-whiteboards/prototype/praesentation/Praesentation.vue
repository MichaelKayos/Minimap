<script setup lang="ts">
/**
 * Das echte Fenster der App mit zwei neuen Knöpfen in der Titelzeile: „Auf der App zeichnen“ (Umschalter, je Seite ein
 * eigenes Whiteboard) und „Neues Whiteboard“. Beim Bau stehen sie in `TitleBarShell.vue` und der Speicherort in den
 * Einstellungen; hier setzt sie ein Teleport an ihren Platz, damit die App unverändert bleibt.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import AskDialog from '@src/renderer/src/components/dialogs/AskDialog.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useTabNames } from '@src/renderer/src/composables/use-tab-names'
import { tabTitle } from '@src/renderer/src/frame/tab-bar'
import type { Ask } from '@src/renderer/src/stores/editing'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useClickdummy } from '@clickdummy/kit'
import { createStorage } from './ablage'
import { emptyBoard, isEmpty, type Board, type Tool } from './board'
import DraftIcon from './DraftIcon.vue'
import { pageKey, type Page, type SavedBoard } from './seite'
import { useTexts } from './texte'
import Whiteboard from './Whiteboard.vue'
import WhiteboardLocationRow from './WhiteboardLocationRow.vue'
import WhiteboardOpenDialog from './WhiteboardOpenDialog.vue'
import WhiteboardSaveDialog from './WhiteboardSaveDialog.vue'
import { crowdedBoard, overAppBoard, savedBoards, sketchBoard } from './zustaende'

const { state, load, isOn } = useClickdummy()
const t = useTexts()
const messages = useMessages()
const names = useTabNames()
const view = useViewStore()
const settings = useSettingsPageStore()
const storage = createStorage()
const { location, listed } = storage

const mode = ref<'off' | 'app' | 'blank'>('off')
const blank = shallowRef<Board>(emptyBoard())
const blankFile = shallowRef<SavedBoard>()
const naming = ref(false)
const opening = ref(false)
/** Was nach der Rückfrage geschieht; solange sie offen ist, gesetzt. */
const leaving = shallowRef<() => void>()
const startTool = ref<Tool>('laser')
const startPoint = ref<{ x: number; y: number }>()
/** Jede Öffnung beginnt mit eigenem Rückgängig. */
const opened = ref(0)

/** Die Seite des vorderen Tabs. */
const page = computed<Page>(() => {
  const tab = useViewTabsStore().tabList.find(({ front }) => front)
  if (!tab) return { key: 'grid', title: t.board, view: view.view }
  return { key: pageKey(tab), title: tabTitle(tab, messages.value, names), view: tab.view }
})
const pageBoard = computed<Board>({
  get: () => storage.boardOf(page.value.key),
  set: (board) => storage.draw(page.value.key, board)
})
const pageSaved = computed(() => storage.fileOf(page.value.key)?.board === pageBoard.value)
const blankSaved = computed(() => blankFile.value?.board === blank.value)

const suggestion = (() => {
  const now = new Date()
  const two = (value: number): string => String(value).padStart(2, '0')
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  return `Whiteboard ${day} ${two(now.getHours())}.${two(now.getMinutes())}`
})()

function showOverApp(tool: Tool, point?: { x: number; y: number }): void {
  startTool.value = tool
  startPoint.value = point
  opened.value++
  mode.value = 'app'
}

function toggleOverApp(): void {
  if (mode.value === 'app') mode.value = 'off'
  else showOverApp('laser')
}

function openBlank(board: Board = emptyBoard(), file?: SavedBoard): void {
  blank.value = board
  blankFile.value = file
  startTool.value = 'pen'
  startPoint.value = undefined
  opened.value++
  mode.value = 'blank'
}

/** Eine Zeichnung über der App bleibt im Fenster; nur das leere Whiteboard fragt nach Ungespeichertem. */
function leave(then: () => void): void {
  if (mode.value === 'blank' && !blankSaved.value && !isEmpty(blank.value)) leaving.value = then
  else then()
}

const close = (): void => leave(() => (mode.value = 'off'))

function pick(file: SavedBoard): void {
  opening.value = false
  leave(() => void openFile(file))
}

/** Das Whiteboard einer Seite öffnet sich auf ihr. */
async function openFile(file: SavedBoard): Promise<void> {
  if (!file.page) return openBlank(file.board, file)
  if (file.page.key !== page.value.key) await view.navigate({ type: 'restore', view: file.page.view })
  showOverApp('laser')
}

/** Nach „Speichern“ in der Rückfrage geht es weiter, sonst bleibt das Whiteboard offen. */
let afterSave: (() => void) | undefined

async function writeBlank(name: string): Promise<void> {
  naming.value = false
  const file = await storage.write(name, blank.value)
  const then = afterSave
  afterSave = undefined
  if (!file) return
  blankFile.value = file
  then?.()
}

function save(): void {
  if (mode.value === 'app') void storage.writePage(page.value, pageBoard.value)
  else if (blankFile.value) void writeBlank(blankFile.value.name)
  else naming.value = true
}

function cancelNaming(): void {
  naming.value = false
  afterSave = undefined
}

const ask = computed<Ask>(() => ({
  id: 1,
  message: t.question,
  choices: [
    { id: 'save', label: t.save },
    { id: 'discard', label: t.discard },
    { id: 'cancel', label: t.cancel }
  ],
  cancelId: 'cancel',
  resolve: (id: string) => {
    const then = leaving.value
    leaving.value = undefined
    if (id === 'discard') then?.()
    if (id !== 'save') return
    afterSave = then
    save()
  }
}))

// Der Platz vor der Lupe. Die Titelzeile der Umgebung lädt nach und ersetzt die erste, darum folgt ihr ein Beobachter.
const slot = document.createElement('span')
slot.style.cssText = 'display:flex;flex:none;align-items:center;gap:2px'
/** Der Platz unter „Backlog“ in Einstellungen › Ordner. */
const row = document.createElement('div')
function place(): void {
  const backlog = document.querySelector('[data-setting="environment-backlog"]')
  if (backlog && backlog.nextSibling !== row) backlog.after(row)
  const search = document.querySelector<HTMLElement>('.title-bar .app-search-toggle')
  if (!search || search.previousSibling === slot) return
  search.before(slot)
  // Auf der Startseite schiebt sonst die Lupe sich selbst nach rechts.
  const alone = search.classList.contains('alone')
  slot.style.marginLeft = alone ? 'auto' : ''
  if (alone) search.style.marginLeft = '0'
}
const observer = new MutationObserver(place)
onMounted(() => {
  place()
  observer.observe(document.body, { childList: true, subtree: true })
})
onBeforeUnmount(() => observer.disconnect())

/** Die benannten Zustände des Panels. */
const SHOW: Record<string, () => void | Promise<void>> = {
  app: () => {},
  'ueber-app': () => {
    pageBoard.value = load ? crowdedBoard() : overAppBoard()
    showOverApp('pen')
  },
  laser: () => showOverApp('laser', { x: 520, y: 260 }),
  'seite-geladen': async () => {
    const file = listed.value.find((one) => one.page)
    if (file) await openFile(file)
  },
  leer: () => openBlank(),
  skizze: () => openBlank(load ? crowdedBoard() : sketchBoard()),
  speichern: () => {
    openBlank(sketchBoard())
    naming.value = true
  },
  verlassen: () => {
    openBlank(sketchBoard())
    close()
  },
  oeffnen: () => {
    openBlank()
    opening.value = true
  },
  speicherort: async () => {
    settings.open('environment-file')
    await view.navigate({ type: 'page', kind: 'settings' })
  }
}

async function show(next: string): Promise<void> {
  leaving.value = undefined
  naming.value = opening.value = false
  mode.value = 'off'
  storage.reset(isOn('nichts-gespeichert') ? [] : savedBoards(load))
  if (view.view.kind !== 'grid') await view.navigate({ type: 'grid' })
  await nextTick()
  await SHOW[next]?.()
}
watch(state, show)
onMounted(() => void show(state.value))
</script>

<template>
  <App />
  <Teleport :to="slot">
    <!-- Ohne Ordner gibt es keinen Ort zum Speichern: Dort bleibt nur das Zeichnen. -->
    <button
      type="button"
      class="bar-button whiteboard-toggle"
      :aria-label="t.overApp"
      :title="t.overApp"
      :aria-pressed="mode === 'app'"
      :disabled="mode === 'blank'"
      @click="toggleOverApp"
    >
      <DraftIcon name="overApp" />
    </button>
    <button
      v-if="!isOn('startseite')"
      type="button"
      class="bar-button whiteboard-create"
      :aria-label="t.create"
      :title="t.create"
      :disabled="mode === 'blank'"
      @click="openBlank()"
    >
      <DraftIcon name="create" />
    </button>
  </Teleport>
  <Teleport :to="row"><WhiteboardLocationRow v-model="location" /></Teleport>
  <Whiteboard
    v-if="mode === 'app'"
    :key="`app-${opened}`"
    v-model:board="pageBoard"
    :blank="false"
    :storable="!isOn('startseite')"
    :page="page.key"
    :saved="pageSaved"
    :stored="!!storage.fileOf(page.key)"
    :name="page.title"
    :start-tool="startTool"
    :start-point="startPoint"
    @save="save"
    @open="opening = true"
    @close="close"
  />
  <Whiteboard
    v-else-if="mode === 'blank'"
    :key="`blank-${opened}`"
    v-model:board="blank"
    blank
    storable
    page=""
    :saved="blankSaved"
    :stored="!!blankFile"
    :name="blankFile?.name"
    :start-tool="startTool"
    @save="save"
    @open="opening = true"
    @close="close"
  />
  <WhiteboardSaveDialog v-if="naming" :suggestion="suggestion" @save="writeBlank" @close="cancelNaming" />
  <WhiteboardOpenDialog v-if="opening" :files="listed" @open="pick" @close="opening = false" />
  <AskDialog v-if="leaving" :ask="ask" />
</template>

<style scoped>
.whiteboard-toggle[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
</style>

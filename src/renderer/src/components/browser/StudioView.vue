<script setup lang="ts">
/**
 * Die Studio-Ansicht im Hauptbereich (design-studio/09, Q2): Tableiste,
 * Navigation, Modusleiste und darunter die Seite oder eine Fehlerfläche. Beim
 * ersten Zeigen kommen die Tabs der Umgebung zurück (Q18).
 */
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { addressOf } from '../../../../shared/browser'
import { surfaceOf } from '../../browser/tabs'
import { useInterviewsStore } from '../../stores/interviews'
import { useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useResearchPoolStore } from '../../stores/research-pool'
import { useStudioIdeasStore } from '../../stores/studio-ideas'
import { useStudioStore } from '../../stores/studio'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import NoteMarkers from './NoteMarkers.vue'
import { useStudioNotesStore } from '../../stores/studio-notes'
import BrowserModeBar from './BrowserModeBar.vue'
import StudioComparison from './StudioComparison.vue'
import CompareBar from './CompareBar.vue'
import { useVisualReviewStore } from '../../stores/visual-review'
import BrowserNavBar from './BrowserNavBar.vue'
import BrowserTabBar from './BrowserTabBar.vue'
import StudioDraftActions from './StudioDraftActions.vue'
import GuestProblem from './GuestProblem.vue'
import GuestSurface from './GuestSurface.vue'
import StudioInterview from '../studio/StudioInterview.vue'
import StudioNotesColumn from '../studio/StudioNotesColumn.vue'

const props = withDefaults(defineProps<{ hidden?: boolean }>(), { hidden: false })
defineEmits<{ back: [] }>()
const store = useBrowserTabsStore()
const comparison = useVisualReviewStore()
const marking = useBrowserMarkingStore()
const studio = useStudioStore()
const ideas = useStudioIdeasStore()
const pool = useResearchPoolStore()

function showPrototypes(): void {
  pool.visible = false
  ideas.visible = false
  studio.showList()
}

const notes = useStudioNotesStore()
const handoffs = useStudioHandoffsStore()
const reopenNotes = computed(() => notes.columnClosed && notes.placement === 'column' && !!store.active?.prototypeId)
const secondary = computed(() => !!notes.draftNote || !!handoffs.preview)
/** Die Spalte steht neben der Seite, solange der Platz reicht und sie nicht zugeklappt ist (N6). */
const showColumn = computed(
  () => notes.placement === 'column' && !notes.columnClosed && !!store.active?.prototypeId && !store.active.chat
)
const interviews = useInterviewsStore()
const t = useMessages()
const nav = useTemplateRef('nav')

const visibleTab = computed(() => (interviews.visible ? undefined : store.active))
const surface = computed(() => (store.active ? surfaceOf(store.active) : undefined))
const address = computed(() => store.active?.rejected ?? (store.active?.source ? addressOf(store.active.source) : ''))

onMounted(async () => {
  await store.restore()
  if (store.activeId) await store.activate(store.activeId)
})

async function newTab(): Promise<void> {
  if (!(await store.newTab())) return
  await nextTick()
  nav.value?.focusAddress()
}

async function changeAddress(): Promise<void> {
  await nextTick()
  nav.value?.focusAddress()
}

// Esc wirkt im Studio wie in der App, auch wenn es aus dem Gast kommt (Ereignis `escape`):
// zuerst die Auswahl leeren, dann den Markiermodus verlassen (design-studio/13).
useKeys({ 'studio-escape': () => !props.hidden && !interviews.visible && marking.escape() })
</script>

<template>
  <section class="studio" aria-labelledby="studio-title">
    <h1 id="studio-title" class="visually-hidden">{{ t.browser.heading }}</h1>
    <StudioInterview v-if="interviews.visible" />
    <template v-else>
      <BrowserTabBar @new-tab="newTab" />
      <StudioDraftActions />
      <CompareBar />
    </template>
    <StudioComparison v-if="!interviews.visible && comparison.pair && comparison.here" />
    <template v-else-if="visibleTab">
      <BrowserNavBar ref="nav">
        <button v-if="reopenNotes" type="button" class="button notes-toggle" @click="notes.columnClosed = false">
          {{ t.studio.notes.heading(notes.count) }}
        </button>
      </BrowserNavBar>
      <BrowserModeBar :secondary="secondary" />
      <div class="body">
        <div class="stage">
          <GuestSurface
            v-if="surface === 'guest'"
            :tab-id="visibleTab.id"
            :hidden="props.hidden"
            :viewport="visibleTab.viewport"
            ><template #markers="{ page }"><NoteMarkers :page="page" /></template
          ></GuestSurface>
          <GuestProblem
            v-else-if="surface && surface !== 'blank'"
            :surface="surface"
            :address="address"
            @reload="store.reload()"
            @close="store.closeTab(visibleTab.id)"
            @change-address="changeAddress"
          />
        </div>
        <!-- Die Spalte „Rückmeldungen“ neben der Seite, nie darüber (design-studio/15, N6). -->
        <StudioNotesColumn v-if="showColumn" class="notes" />
      </div>
    </template>
    <div v-else-if="!interviews.visible" class="stage-state">
      <div class="state-card">
        <h2>{{ t.browser.empty.title }}</h2>
        <div class="row-buttons">
          <button
            type="button"
            class="button primary"
            data-idea-open
            @click="
              showPrototypes();
              ideas.show()
            "
          >
            {{ t.studio.ideas.heading }}
          </button>
          <button type="button" class="button open-prototype" @click="showPrototypes()">
            {{ t.browser.empty.open }}
          </button>
          <button type="button" class="button create-prototype" @click="studio.createWithSession()">
            {{ t.studio.menu.create }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.studio {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.body {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.body > .notes {
  flex: none;
  width: 300px;
}

.stage {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  background: var(--inset);
}

.stage > * {
  flex: 1;
}

:deep(.stage-state),
.stage-state {
  display: grid;
  flex: 1;
  place-items: center;
  padding: 24px;
}

:deep(.state-card) {
  display: grid;
  justify-items: center;
  gap: 10px;
  max-width: 420px;
  text-align: center;
}

:deep(.state-card h2) {
  margin: 0;
  font-size: var(--text-l);
}

:deep(.state-card .addr) {
  margin: 0;
  color: var(--muted);
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}

:deep(.state-card .row-buttons) {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
</style>

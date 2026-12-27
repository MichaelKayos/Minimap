<script setup lang="ts">
/**
 * Die Studio-Ansicht im Hauptbereich (design-studio/09, Q2): Tableiste,
 * Navigation, Modusleiste und darunter die Seite oder eine Fehlerfläche. Beim
 * ersten Zeigen kommen die Tabs der Umgebung zurück (Q18). Ist ein Reiter mit Bühne aus `design-studio.tabs` offen
 * (erweiterungen/36; etwa das Interview der Assistenten, erweiterungen/31), steht er statt Tableiste und Seite. Auf
 * der leeren Bühne stehen die Knöpfe `start` der Reiter (etwa „Ideen“) vor „Prototyp öffnen“.
 */
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { openWith, partComponent, providedTabs, useStudioTabs } from '../../composables/use-studio-tabs'
import { useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useStudioStore } from '../../stores/studio'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import { useStudioNotesStore } from '../../stores/studio-notes'
import BrowserModeBar from './BrowserModeBar.vue'
import StudioComparison from './StudioComparison.vue'
import CompareBar from './CompareBar.vue'
import { useVisualReviewStore } from '../../stores/visual-review'
import BrowserNavBar from './BrowserNavBar.vue'
import BrowserTabBar from './BrowserTabBar.vue'
import StudioDraftActions from './StudioDraftActions.vue'
import StudioStage from './StudioStage.vue'
import StudioSideColumn from '../studio/StudioSideColumn.vue'
import StudioDesignSystemBar from '../studio/StudioDesignSystemBar.vue'
import StudioDesignSystemApplyPreview from '../studio/StudioDesignSystemApplyPreview.vue'
import StudioDesignSystems from '../studio/StudioDesignSystems.vue'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'

const props = withDefaults(defineProps<{ hidden?: boolean }>(), { hidden: false })
const emit = defineEmits<{ model: [] }>()
const store = useBrowserTabsStore()
const comparison = useVisualReviewStore()
const marking = useBrowserMarkingStore()
const studio = useStudioStore()

function showPrototypes(): void {
  for (const tab of providedTabs()) if (tab.panel && tab.open()) tab.close()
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
const t = useMessages()
const nav = useTemplateRef('nav')
const tabs = useStudioTabs()
const staged = computed(() => openWith(tabs.value, 'stage'))
const stageView = computed(() => staged.value?.stage && partComponent(staged.value.stage))
/** Die Knöpfe der Reiter auf der leeren Bühne. */
const starts = computed(() => tabs.value.filter((tab) => tab.start !== undefined))

const visibleTab = computed(() => (stageView.value ? undefined : store.active))
/** Ein Designsystem als Tab (design-systems/07): die Leiste und unter ihr die Vorschau von „Übernehmen“. */
const designSystem = useStudioDesignSystemTabStore()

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
useKeys({ 'studio-escape': () => !props.hidden && !stageView.value && marking.escape() })
</script>

<template>
  <div class="workspace">
    <component :is="stageView" v-if="stageView" :key="staged?.key" />
    <template v-else>
      <div class="studio-tabs">
        <BrowserTabBar @new-tab="newTab" />
        <button type="button" class="button model-open" @click="emit('model')">{{ t.browser.model }}</button>
      </div>
      <StudioDraftActions />
      <CompareBar />
    </template>
    <StudioComparison v-if="!stageView && comparison.pair && comparison.here" />
    <template v-else-if="visibleTab">
      <BrowserNavBar ref="nav">
        <button v-if="reopenNotes" type="button" class="button notes-toggle" @click="notes.columnClosed = false">
          {{ t.studio.notes.heading(notes.count) }}
        </button>
      </BrowserNavBar>
      <BrowserModeBar :secondary="secondary" />
      <StudioDesignSystemBar />
      <!-- „Übernehmen“ am Prototyp: die Vorschau unter der Leiste (design-systems/09); am Designsystem steht sie in „Prototypen“. -->
      <StudioDesignSystemApplyPreview v-if="designSystem.prototype" />
      <div class="body">
        <div class="stage">
          <StudioStage :tab="visibleTab" :hidden="props.hidden" @change-address="changeAddress" />
        </div>
        <!-- Die Spalte „Rückmeldungen“ neben der Seite, nie darüber (design-studio/15, N6). -->
        <StudioSideColumn v-if="showColumn" class="notes" />
      </div>
    </template>
    <div v-else-if="!stageView" class="stage-state">
      <div class="state-card">
        <h2>{{ t.browser.empty.title }}</h2>
        <div class="row-buttons">
          <!-- Vor dem Klick des Knopfs: die Liste und keine offene Seitenleiste eines Reiters. -->
          <span v-for="tab in starts" :key="tab.key" class="tab-start" @click.capture="showPrototypes()">
            <component :is="tab.start" />
          </span>
          <button type="button" class="button open-prototype" @click="showPrototypes()">
            {{ t.browser.empty.open }}
          </button>
          <button type="button" class="button create-prototype" @click="studio.createWithSession()">
            {{ t.studio.menu.create }}
          </button>
        </div>
        <!-- Derselbe Abschnitt wie in der Seitenleiste, kompakt (D14, D39). -->
        <section class="overview-systems" data-design-systems-overview :aria-label="t.studio.designSystems.heading">
          <StudioDesignSystems overview />
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-start {
  display: contents;
}

.studio-tabs {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}
.model-open {
  margin-inline: 8px;
}
.workspace {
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

.overview-systems {
  justify-self: stretch;
  width: min(320px, 100%);
  margin: 14px auto 0;
  padding-top: 6px;
  text-align: start;
  border-top: 1px solid var(--line);
}

:deep(.state-card .row-buttons) {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
</style>

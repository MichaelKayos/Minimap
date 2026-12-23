<script setup lang="ts">
// Entwurf der Seite „Projektkarte“ (projektkarte/04): Kopf mit Ansicht (Karte | Liste), Zoom (Übersicht | Nah) und
// „n brauchen dich“, darunter Karte oder Liste mit derselben Auswahl, rechts die Details der Auswahl, unten links die
// Übersicht der Bahnen mit Sichtfenster. Liest nur und schreibt nichts (Entscheidung 5). Zustand über useClickdummy().
import { computed, nextTick, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { m } from '@src/renderer/src/composables/use-i18n'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { emptyMap, loadMap, sampleMap, type SessionStatus } from './daten'
import { indexMap, layoutMap, lineage, needingYou } from './karte'
import { mapTexts } from './texte'
import { stateView } from './zustaende'
import KarteDetails from './KarteDetails.vue'
import KarteListe from './KarteListe.vue'
import KarteRaster from './KarteRaster.vue'
import KarteUebersicht from './KarteUebersicht.vue'
import ProduktStudio from './ProduktStudio.vue'
import WorkflowStudio from './WorkflowStudio.vue'
import SystemStudio from './SystemStudio.vue'
import { studioTexts, type StudioPage } from './studio-texte'

const workbench = useClickdummy()
const t = mapTexts(workbench.language)
const sessionWord = (status: SessionStatus): string => m().status.session[status]
const data = workbench.isOn('leer') ? emptyMap() : workbench.load ? loadMap() : sampleMap(workbench.isOn('lange-namen'))
const index = indexMap(data)

const view = ref<'map' | 'list'>('map')
const zoom = ref<'out' | 'in'>('out')
const selected = ref<string>()
const studio = ref<StudioPage>()
const workflow = ref(false)
const systems = ref<InstanceType<typeof SystemStudio>>()
const workflowTicket = ref(0)
const hasWorkflow = computed(() => selected.value === 'workflows' || selected.value?.startsWith('workflows/'))
const opener = ref<HTMLButtonElement>()
const words = studioTexts(workbench.language)
const hasStudio = computed(() => selected.value === 'design-studio' || selected.value === 'design-studio/19')

function backToMap(): void {
  workflowTicket.value = 0
  workflow.value = false
  studio.value = undefined
  void nextTick(() => opener.value?.focus())
}
const scroller = ref<HTMLElement>()
const overviewSpace = ref(24)
const layout = computed(() => layoutMap(index, data, zoom.value, t.withoutIdea))
const waiting = computed(() => needingYou(layoutMap(index, data, 'in', t.withoutIdea)))
const related = computed(() => {
  if (!selected.value) return undefined
  const { origin, result } = lineage(index, selected.value)
  return new Set([selected.value, ...origin.map((n) => n.id), ...result.map((n) => n.id)])
})

watch(
  workbench.state,
  (name) => {
    const wanted = stateView(name, waiting.value[0]?.id)
    view.value = wanted.view
    zoom.value = wanted.zoom
    selected.value = data.nodes.length ? wanted.selected : undefined
    workflow.value = name === 'workflows' && selected.value === 'workflows'
    void nextTick(() => {
      if (name === 'systeme' || name === 'inventar' || name === 'zugriff' || name === 'objekte' || name === 'auftrag')
        systems.value?.open(name)
      else systems.value?.close()
    })
    studio.value =
      hasStudio.value && (name === 'funktion' || name === 'ecs' || name === 'graph' || name === 'nachweise')
        ? name
        : undefined
  },
  { immediate: true }
)

/** Reihum zur nächsten Session, die dich braucht; die Karte rückt nah heran. */
function nextWaiting(): void {
  const list = waiting.value
  if (!list.length) return
  const at = list.findIndex((session) => session.id === selected.value)
  zoom.value = 'in'
  const next = list[(at + 1) % list.length]?.id
  selected.value = next
  // Der Fokus folgt der Auswahl, damit Tastatur und Screenreader wissen, wo sie steht.
  if (next) void nextTick(() => scroller.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(next)}"]`)?.focus())
}

function onKey(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement) return
  if (event.key === '+' || event.key === '=') zoom.value = 'in'
  else if (event.key === '-') zoom.value = 'out'
  else if (event.key === 'Escape') selected.value = undefined
  else if (event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey) nextWaiting()
  else return
  event.preventDefault()
}
</script>

<template>
  <SystemStudio
    ref="systems"
    :language="workbench.language"
    @workflow="
      (id) => {
        workflowTicket = id
        studio = undefined
        workflow = true
      }
    "
    @annotation="
      workflow = false;
      studio = 'graph'
    "
  />
  <KeepAlive>
    <ProduktStudio
      v-if="studio"
      :key="studio"
      :start="studio"
      :t="words"
      @back="backToMap"
      @systems="systems?.open('systeme', 0, words.title)"
    />
  </KeepAlive>
  <KeepAlive>
    <WorkflowStudio
      v-if="workflow"
      :ticket="workflowTicket || Number(selected?.split('/')[1]) || 0"
      @systems="(id) => systems?.open('systeme', id)"
      :language="workbench.language"
      @back="backToMap"
    />
  </KeepAlive>
  <main v-show="!studio && !workflow" class="project-map page" @keydown="onKey">
    <header>
      <div class="title-row">
        <h1 class="page-title">{{ t.title }}</h1>
        <button type="button" class="button" @click="systems?.open('systeme')">{{ words.systems }}</button>
        <div v-if="data.nodes.length" class="actions">
          <button
            type="button"
            class="button needs-you"
            :class="{ 'status-needs-you': waiting.length }"
            :disabled="!waiting.length"
            @click="nextWaiting"
          >
            <span v-if="waiting.length" class="status-dot" />
            {{ waiting.length ? t.needsYou(waiting.length) : t.noneNeedsYou }}
            <kbd>N</kbd>
          </button>
          <div v-if="view === 'map'" class="segmented" role="group" :aria-label="t.zoom.label">
            <button type="button" :aria-pressed="zoom === 'out'" @click="zoom = 'out'">{{ t.zoom.out }}</button>
            <button type="button" :aria-pressed="zoom === 'in'" @click="zoom = 'in'">{{ t.zoom.in }}</button>
          </div>
          <div class="segmented" role="group" :aria-label="t.title">
            <button type="button" :aria-pressed="view === 'map'" @click="view = 'map'">
              <AppIcon name="layers" class="small" /> {{ t.views.map }}
            </button>
            <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">
              <AppIcon name="list" class="small" /> {{ t.views.list }}
            </button>
          </div>
        </div>
      </div>
    </header>
    <div class="map-body">
      <div ref="scroller" class="body map-scroll" :style="{ '--overview-space': `${overviewSpace}px` }">
        <p v-if="!data.nodes.length" class="notice">{{ t.empty }}</p>
        <KarteRaster
          v-else-if="view === 'map'"
          v-model:selected="selected"
          :index="index"
          :layout="layout"
          :folded="data.folded"
          :related="related"
          :zoom="zoom"
          :texts="t"
          :session-word="sessionWord"
        />
        <KarteListe
          v-else
          v-model:selected="selected"
          :index="index"
          :data="data"
          :texts="t"
          :session-word="sessionWord"
        />
      </div>
      <KarteDetails v-if="selected" v-model:selected="selected" :index="index" :texts="t" :session-word="sessionWord">
        <template v-if="hasStudio || hasWorkflow" #default>
          <div v-if="hasWorkflow" class="studio-entry">
            <strong>{{ words.workflowTitle }}</strong>
            <span>{{ words.workflowSummary }}</span>
            <button ref="opener" type="button" class="button primary" @click="workflow = true">{{ words.open }}</button>
          </div>
          <div v-else class="studio-entry">
            <strong v-if="selected === 'design-studio'">{{ words.title }}</strong>
            <span>{{ words.summary }}</span>
            <button ref="opener" type="button" class="button primary" @click="studio = 'funktion'">
              {{ words.open }}
            </button>
          </div>
        </template>
      </KarteDetails>
      <KarteUebersicht
        v-if="view === 'map' && data.nodes.length"
        :index="index"
        :layout="layout"
        :scroller="scroller"
        :texts="t"
        @space="overviewSpace = $event"
      />
    </div>
  </main>
</template>

<style scoped>
.project-map {
  height: 100vh;
  container-type: inline-size;
}

.studio-entry {
  display: grid;
  gap: 8px;
  border-block-start: 1px solid var(--line);
  padding-block: 14px;
}
.studio-entry span {
  color: var(--muted);
}

.map-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

.map-scroll {
  flex: 1;
  min-width: 0;
  padding: 0 var(--page-inline);
  overflow: auto;
}

.needs-you kbd {
  margin-inline-start: 2px;
}

.needs-you.status-needs-you {
  border-color: var(--amber-line);
}
@container (max-width:760px) {
  .map-body {
    flex-direction: column;
  }
  .map-scroll {
    min-height: 0;
  }
}
</style>

<script setup lang="ts">
/**
 * Rahmen des Clickdummys Deliverables (studio-methoden/02, M16): linke Seitenleiste des Studios mit dem
 * Abschnitt „Deliverables“ über Designsystemen und Prototypen, Tabs im Hauptbereich (Backlog, Deliverable,
 * Artefakt, abgenommene Fassung, Umsetzungsticket) und rechts die Session. Der Rahmen bildet die App nach.
 */
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import StudioSegmentTabs from '@src/renderer/src/components/studio/StudioSegmentTabs.vue'
import ArtifactNotes from './ArtifactNotes.vue'
import ArtifactView from './ArtifactView.vue'
import Backlog from './Backlog.vue'
import DeliverablePage from './DeliverablePage.vue'
import DeliverableSection from './DeliverableSection.vue'
import Dialogs from './Dialogs.vue'
import MethodPicker from './MethodPicker.vue'
import { createModel, modelKey } from './model'
import { t } from './texte'

const bench = useClickdummy()
const model = createModel(
  {
    load: bench.load,
    invalid: bench.isOn('ungueltig'),
    empty: bench.isOn('leer'),
    long: bench.isOn('lang'),
    noProjectArea: bench.isOn('keinbereich')
  },
  (entry) => bench.record(entry)
)
provide(modelKey, model)
const s = model.state

const width = ref(window.innerWidth)
const resize = () => (width.value = window.innerWidth)
onMounted(() => window.addEventListener('resize', resize))
onBeforeUnmount(() => window.removeEventListener('resize', resize))
const narrow = computed(() => width.value < 1240)
const compact = computed(() => width.value < 1500)
const rightTab = ref<'session' | 'notes'>('session')
const leftOpen = ref(false)
const showLeft = computed(() => !narrow.value || leftOpen.value)

const kind = computed(() => s.active.split(':')[0] ?? 'backlog')
const target = computed(() => s.active.slice(kind.value.length + 1))
const onArtifact = computed(() => kind.value === 'a' || kind.value === 'v')
const rightTabs = computed(() => [
  { key: 'session' as const, label: t.page.session },
  { key: 'notes' as const, label: t.artifact.notes(s.notes.filter((n) => n.artifact === target.value).length) }
])
watch(
  () => s.selectedTarget,
  (now) => {
    if (now && compact.value) rightTab.value = 'notes'
  }
)

/** Die Session des aktiven Tabs: am Deliverable seine, am Artefakt die seines Deliverables. */
const session = computed(() => {
  if (kind.value === 'd') return model.deliverable(target.value)?.session
  if (kind.value === 'a') return s.deliverables.find((d) => d.artifacts.includes(target.value))?.session
  return undefined
})
const terminal = computed(() => {
  const d = kind.value === 'd' ? model.deliverable(target.value) : s.deliverables.find((x) => x.artifacts.includes(target.value))
  if (!d?.session) return []
  const lines = [`> Bearbeite das Deliverable .scratch/${d.area}/issues/${d.id.split('/')[1]}-….md`]
  for (const step of d.steps) {
    if (step.state === 'done') lines.push(`● ${step.name}: erledigt`)
    if (step.state === 'working') lines.push(`● ${step.name} …`)
    if (step.state === 'waiting') lines.push(`● ${step.name}: Entwurf steht, warte auf „Weiter“`)
  }
  if (d.state === 'review') lines.push('● Ergebnis unter ## Ergebnis eingetragen')
  return lines
})

function tabLabel(id: string): string {
  if (id === 'backlog') return t.backlog
  const [k, rest = ''] = [id.split(':')[0], id.slice(id.indexOf(':') + 1)]
  if (k === 'd') return model.deliverable(rest)?.title ?? rest
  if (k === 'a') return model.artifact(rest)?.name ?? rest
  if (k === 'v') return `${model.artifact(rest)?.name ?? rest} · ${t.page.acceptedVersion}`
  return rest
}

function tabIcon(id: string): 'list' | 'ticket' | 'studio' | 'lock' {
  if (id === 'backlog') return 'list'
  if (id.startsWith('d:') || id.startsWith('t:')) return 'ticket'
  if (id.startsWith('v:')) return 'lock'
  return 'studio'
}

const seq = 'kundenportal/07'

function apply(state: string): void {
  model.reset()
  const accepted = () => {
    model.finish(seq)
    model.accept(seq)
  }
  if (state === 'board') s.view = 'board'
  if (state === 'methode') s.dialog = { kind: 'method' }
  if (['angelegt', 'starten', 'zuweisen'].includes(state)) model.open('d:kundenportal/08')
  if (state === 'starten') s.dialog = { kind: 'session', deliverable: 'kundenportal/08' }
  if (state === 'zuweisen') s.dialog = { kind: 'assign', deliverable: 'kundenportal/08' }
  if (state === 'halt') model.open(`d:${seq}`)
  if (state === 'sequenz') {
    model.open(`a:af-seq`)
    s.selectedTarget = 'm-abgelehnt'
  }
  if (state === 'pruefung') {
    model.finish(seq)
    model.open(`d:${seq}`)
  }
  if (['abgenommen', 'fassung', 'ableiten', 'ticket', 'neuer'].includes(state)) accepted()
  if (state === 'abgenommen' || state === 'ableiten') model.open(`d:${seq}`)
  if (state === 'ableiten') s.dialog = { kind: 'derive', deliverable: seq }
  if (state === 'fassung') model.open('v:af-seq')
  if (state === 'ticket') {
    model.derive(seq, '')
    model.open(`d:${seq}`)
    model.open('t:kundenportal/11')
  }
  if (state === 'neuer') {
    model.changeSequence()
    model.open(`d:${seq}`)
  }
  if (state === 'grundlage') {
    model.changeFlow()
    model.open('a:af-seq')
  }
  if (state === 'pruefen') {
    model.open('a:af-seq')
    s.dialog = { kind: 'method', artifact: 'af-seq' }
  }
  if (narrow.value) leftOpen.value = false
  rightTab.value = state === 'sequenz' ? 'notes' : 'session'
}
watch(bench.state, apply, { immediate: true })

const sideRows = {
  systems: [
    { name: 'Kundenportal', word: 'Standard' },
    { name: 'Marketing', word: '' }
  ],
  prototypes: [
    { name: 'Bestellübersicht', word: '2 offen' },
    { name: 'Rechnungen', word: '' }
  ]
}
</script>

<template>
  <div class="studio-frame" :class="{ narrow }">
    <aside v-if="showLeft" class="left">
      <header class="area-heading">
        <h2>Studio</h2>
      </header>
      <div class="scroller">
        <DeliverableSection />
        <h3 class="side-section">Designsysteme</h3>
        <ul class="side-items static">
          <li v-for="r in sideRows.systems" :key="r.name"><span>{{ r.name }}</span><small>{{ r.word }}</small></li>
        </ul>
        <h3 class="side-section">Prototypen</h3>
        <ul class="side-items static">
          <li v-for="r in sideRows.prototypes" :key="r.name"><span>{{ r.name }}</span><small>{{ r.word }}</small></li>
        </ul>
      </div>
    </aside>

    <section class="main">
      <div class="tabbar" role="tablist">
        <button v-if="narrow" type="button" class="icon-button" aria-label="Seitenleiste" :aria-pressed="leftOpen" @click="leftOpen = !leftOpen">
          <AppIcon name="panel" />
        </button>
        <div
          v-for="id in s.tabs"
          :key="id"
          class="tab"
          role="tab"
          :aria-selected="s.active === id"
          :class="{ active: s.active === id }"
          @click="model.open(id)"
        >
          <AppIcon :name="tabIcon(id)" />
          <span class="tab-label">{{ tabLabel(id) }}</span>
          <button type="button" class="icon-button close" aria-label="Tab schließen" @click.stop="model.closeTab(id)">
            <AppIcon name="close" />
          </button>
        </div>
      </div>

      <Backlog v-if="kind === 'backlog'" />
      <DeliverablePage v-else-if="kind === 'd'" :id="target" :key="target" />
      <ArtifactView v-else-if="kind === 'a'" :id="target" :key="`a${target}`" :compact="compact" />
      <ArtifactView v-else-if="kind === 'v'" :id="target" :key="`v${target}`" accepted :compact="compact" />
      <article v-else-if="kind === 't'" class="ticket">
        <p class="ref">{{ target }} · {{ t.ticket.task }}</p>
        <h1>Zahlung: Reservierung bei Ablehnung freigeben</h1>
        <dl class="facts">
          <dt>{{ t.ticket.basis }}</dt>
          <dd>
            <button type="button" class="link" @click="model.open(`d:${seq}`)">{{ seq }}</button>
            <span class="muted">{{ model.deliverable(seq)?.title }} · {{ t.state.accepted }}</span>
          </dd>
          <dt>{{ t.page.artifacts }}</dt>
          <dd>
            <button type="button" class="button small" @click="model.open('v:af-seq')">
              <AppIcon name="lock" />{{ model.artifact('af-seq')?.name }} · {{ t.page.acceptedVersion }}
            </button>
          </dd>
        </dl>
      </article>
    </section>

    <aside v-if="kind === 'd' || onArtifact" class="right">
      <StudioSegmentTabs v-if="compact && onArtifact" v-model="rightTab" :tabs="rightTabs" :label="t.page.artifacts" />
      <ArtifactNotes v-if="compact && onArtifact && rightTab === 'notes'" :id="target" :accepted="kind === 'v'" class="side-notes" />
      <template v-else>
      <header class="pane-head" :class="statusClass(session?.status)">
        <span v-if="session" class="status-dot" aria-hidden="true"></span>
        <strong class="title truncate">{{ session?.title ?? t.page.noSession }}</strong>
        <span v-if="session" class="status-word">{{ sessionStatusWord(session.status) }}</span>
      </header>
      <div v-if="session" class="terminal" aria-hidden="true">
        <p v-for="(line, i) in terminal" :key="i">{{ line }}</p>
      </div>
      </template>
    </aside>

    <MethodPicker />
    <Dialogs />
  </div>
</template>

<style scoped>
.studio-frame {
  display: flex;
  height: 100vh;
  min-width: 0;
  background: var(--base);
}

.left {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 252px;
  min-height: 0;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
}

.narrow .left {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 2;
}

.area-heading {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 12px 0 16px;
}

.area-heading h2 {
  margin: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.static li {
  display: flex;
  justify-content: space-between;
  padding: 4px 12px 4px 16px;
  color: var(--muted);
}

.main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.tabbar {
  display: flex;
  flex: none;
  gap: 2px;
  align-items: center;
  min-height: 36px;
  padding: 0 6px;
  overflow-x: auto;
  border-bottom: 1px solid var(--line);
}

.tab {
  display: flex;
  flex: 0 1 220px;
  gap: 6px;
  align-items: center;
  min-width: 0;
  height: 28px;
  padding: 0 4px 0 8px;
  color: var(--muted);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.tab:hover {
  background: var(--hover);
}

.tab.active {
  color: var(--text);
  background: var(--selected);
}

.tab-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tab .close {
  width: 22px;
  height: 22px;
  min-height: 0;
  padding: 0;
}

.ticket {
  display: grid;
  align-content: start;
  gap: 12px;
  padding: 20px 24px;
}

.ticket h1 {
  margin: 0;
  font-size: var(--text-l);
}

.ref {
  margin: 0;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.facts {
  display: grid;
  grid-template-columns: 8em minmax(0, 1fr);
  gap: 8px 12px;
  margin: 0;
}

.facts dt,
.muted {
  color: var(--muted);
}

.facts dd {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0;
}

.link {
  padding: 0;
  color: var(--accent);
  font: inherit;
  font-family: var(--mono);
  background: none;
  border: 0;
  cursor: pointer;
}

.right {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 340px;
  min-height: 0;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
}

.side-notes {
  flex: 1;
  min-height: 0;
}

.narrow .right {
  width: 280px;
}

.pane-head {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
}

.status-word {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.terminal {
  flex: 1;
  padding: 10px 12px;
  overflow: auto;
  font-family: var(--mono);
  font-size: var(--text-s);
  background: var(--inset);
}

.terminal p {
  margin: 0 0 6px;
  overflow-wrap: anywhere;
}
</style>

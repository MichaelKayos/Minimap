<script setup lang="ts">
import { computed, ref, onUnmounted, watch } from 'vue'
import {
  documentation,
  blocks,
  events,
  eventLinks,
  history,
  invoke,
  journey,
  model,
  progress,
  revision,
  selectedStep,
  siteUrl,
  suggest,
  trace,
  trail,
  waiting
} from './ecs'
import { numberOf, parts } from './workflow-modell'
import EcsInventar from './EcsInventar.vue'
import EcsZugriff from './EcsZugriff.vue'
import Objekte from './Objekte.vue'
import Uebergabe from './Uebergabe.vue'
import { records } from './eintraege'
const props = defineProps<{ language: string }>()
const emit = defineEmits<{ workflow: [id: number]; annotation: [] }>()
const en = props.language === 'en'
const l = (de: string, eng: string) => (en ? eng : de)
const tabs = {
  systeme: l('Idee & Ablauf', 'Idea & flow'),
  objekte: l('Objekte', 'Objects'),
  auftrag: l('Übergabe', 'Handoff'),
  inventar: l('Runtimes & Watcher', 'Runtimes & watchers'),
  ereignisse: l('Ereignisse', 'Events'),
  doku: l('Dokumentation', 'Documentation'),
  zugriff: l('Erweiterungen & API', 'Extensions & API')
}
type Tab = keyof typeof tabs
const tab = ref<Tab>('systeme')
const technical = ref(false)
const pending = ref(0)
const origin = ref('Projektkarte')
const undoError = ref(false)
function undo() {
  const before = revision.value
  invoke('undo')
  undoError.value = revision.value === before
  idea.value = model.value.idea
}
function previewStep(id: number) {
  tab.value = 'systeme'
  pending.value = model.value.ids.includes(id) ? 0 : id
  if (!pending.value) selectedStep.value = model.value.ids.indexOf(id)
}
function appendStep() {
  patch({ ids: [...model.value.ids, pending.value] })
  selectedStep.value = model.value.ids.length - 1
  pending.value = 0
}
const surface = ref<HTMLDialogElement>()
const idea = ref(model.value.idea)
const proposal = computed(() => suggest(idea.value))
const added = ref(18)
const definition = ref({ entity: '', component: '', system: '' })
const invalid = ref(false)
function register() {
  const before = revision.value
  invoke('register', { block: definition.value, revision: before })
  invalid.value = before === revision.value
  if (invalid.value) return
  selectedStep.value = journey.value.length - 1
  definition.value = { entity: '', component: '', system: '' }
}
const selected = computed(() => journey.value[selectedStep.value] ?? journey.value[0]!)
const pendingName = computed(() => blocks.value.find((item) => item.id === pending.value)?.system)
const triggerName = (value: string) =>
  (
    {
      'ticket.created': l('Neues Ticket', 'New ticket'),
      'git.head-moved': l('Neuer Git-Stand', 'Git revision changed'),
      'files.changed': l('Datei geändert', 'File changed'),
      'session.run-finished': l('Session beendet', 'Session finished')
    } as Record<string, string>
  )[value] ?? value
const signal = ref(model.value.event)
const current = computed(() => trail.value.at(-1) ?? '')
const humanStatus = computed(() => {
  if (technical.value) return current.value
  const [event, step] = current.value.split(' · ')
  if (!event) return ''
  if (event === 'workflow.run-ended') return l('Simulation abgeschlossen', 'Simulation complete')
  if (event === 'workflow.run-started') return l('Simulation gestartet', 'Simulation started')
  if (event === 'workflow.run-waiting') return l('Wartet auf Bestätigung', 'Waiting for approval') + ' · ' + step
  if (event === 'workflow.run-resumed') return l('Bestätigt', 'Approved')
  if (step) return step + ' · ' + (event === 'workflow.task-ended' ? l('Erledigt', 'Done') : l('Läuft', 'Running'))
  return triggerName(event)
})
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
function pause() {
  clearInterval(timer)
  playing.value = false
}
function tick() {
  if (waiting.value) invoke('confirm')
  else invoke('step')
  if (waiting.value || progress.value === trace.value.length) pause()
}
function play() {
  if (playing.value) {
    pause()
    return
  }
  if (progress.value >= trace.value.length) invoke('reset')
  playing.value = true
  tick()
  if (playing.value) timer = setInterval(tick, 850)
}
watch([revision, tab], pause)
onUnmounted(pause)
function close() {
  pause()
  surface.value?.close()
}
function open(name: Tab = 'systeme', ticket = 0, from = '') {
  tab.value = name
  origin.value = from || (ticket ? 'Workflows' : l('Projektkarte', 'Project map'))
  technical.value = ['inventar', 'ereignisse', 'zugriff'].includes(name)
  pending.value = 0
  if (ticket) previewStep(ticket)
  if (!surface.value?.open) surface.value?.showModal()
}
defineExpose({ open, close })
function patch(value: Record<string, unknown>) {
  invoke('edit', { ...value, revision: revision.value })
}
function adopt() {
  invoke('copy', { revision: revision.value, idea: idea.value })
  selectedStep.value = 0
}
function move(offset: number) {
  const ids = [...model.value.ids]
  const i = selectedStep.value
  const [id] = ids.splice(i, 1)
  if (offset) ids.splice(i + offset, 0, id!)
  patch({ ids })
  selectedStep.value = Math.min(ids.length - 1, Math.max(0, i + offset))
}
function add() {
  patch({ ids: [...model.value.ids, added.value] })
  selectedStep.value = model.value.ids.length - 1
}
function goToWorkflow() {
  close()
  emit('workflow', selected.value.id)
}
function exportDoc() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(documentation.value, null, 2)], { type: 'application/json' })
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'minimap-ecs-' + revision.value + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
</script>
<template>
  <dialog ref="surface" class="system-studio" aria-label="Studio" @close="pause">
    <header class="toolbar">
      <button class="button" @click="close">← {{ origin }}</button>
      <h1>Studio</h1>
      <span>{{ l('Entwurf', 'Draft') }} {{ revision }} · {{ l('Lokale Simulation', 'Local simulation') }}</span>
      <button
        class="button"
        @click="
          close();
          emit('annotation')
        "
      >
        {{ l('Regelgraph', 'Rule graph') }}
      </button>
    </header>
    <div class="toolbar tabs">
      <button
        v-for="(label, key) in tabs"
        v-show="technical || !['inventar', 'ereignisse', 'zugriff'].includes(key)"
        :key="key"
        class="button"
        :aria-pressed="tab === key"
        @click="tab = key"
      >
        {{ label }}
      </button>
      <button
        class="button advanced"
        :aria-expanded="technical"
        @click="
          technical = !technical;
          if (!technical && ['inventar', 'ereignisse', 'zugriff'].includes(tab)) tab = 'systeme'
        "
      >
        {{ l('Technik', 'Technical') }} {{ technical ? '−' : '+' }}
      </button>
    </div>
    <Objekte v-show="tab === 'objekte'" :en="en" @use="previewStep" />
    <Uebergabe v-show="tab === 'auftrag'" :en="en" :proposed="idea" @edit="tab = 'systeme'" />
    <section v-if="tab === 'systeme'">
      <div v-if="pending" class="toolbar inspector preview-step">
        <strong>{{ pendingName }}</strong><span>{{ l('Noch nicht im Ablauf', 'Not in the flow yet') }}</span>
        <button class="button primary insert" @click="appendStep">
          {{ l('Am Ende hinzufügen', 'Append to flow') }}
        </button>
        <button class="button" @click="pending = 0">{{ l('Verwerfen', 'Dismiss') }}</button>
      </div>
      <p v-if="undoError" role="alert">
        {{
          l(
            'Dieses Objekt hat noch Einträge. Lösche sie, bevor du das Objekt entfernst.',
            'Remove the entries before removing this object.'
          )
        }}
      </p>
      <div class="toolbar">
        <label class="idea"
          >{{ l('Was soll dein Produkt tun?', 'What should your product do?') }}
          <textarea v-model="idea" rows="2" maxlength="400" />
        </label>
        <button class="button" :disabled="!idea.trim()" @click="adopt">
          {{ l('Als Kopie übernehmen', 'Use as copy') }}
        </button>
        <button class="button" :disabled="!history.length" @click="undo()">
          {{ l('Rückgängig', 'Undo') }}
        </button>
      </div>
      <div class="proposal">
        <span>{{ l('Agentenvorschlag · simuliert', 'Agent proposal · simulated') }}</span>
        <span>{{ triggerName(proposal.event) }}</span
        ><span v-for="id in proposal.ids" :key="id"> → {{ parts(id).system }}</span>
      </div>
      <div class="split">
        <div>
          <div class="toolbar">
            <button class="button primary play" @click="play">
              {{
                playing
                  ? l('Pause', 'Pause')
                  : waiting
                    ? l('Bestätigen und fortsetzen', 'Approve and continue')
                    : l('Simulieren', 'Simulate')
              }}
            </button>
            <button class="button tick" :disabled="playing || progress === trace.length" @click="tick">
              {{ waiting ? l('Bestätigen', 'Approve') : l('Schritt', 'Step') }}
            </button>
            <button
              class="button"
              @click="
                pause();
                invoke('reset')
              "
            >
              {{ l('Neustart', 'Restart') }}
            </button>
            <span>{{ progress }} / {{ trace.length }}</span>
          </div>
          <div class="signal" aria-live="polite">{{ humanStatus || l('Bereit', 'Ready') }}</div>
          <div class="chain">
            <button v-if="technical" class="item" @click="tab = 'inventar'">
              Watcher · {{ model.watcher.split('/').pop() }}
            </button>
            <button
              class="item"
              @click="
                technical = true;
                signal = model.event;
                tab = 'ereignisse'
              "
            >
              {{ technical ? model.event : triggerName(model.event) }}
            </button>
            <button v-if="technical" class="item" @click="tab = 'inventar'">
              Runtime · {{ model.runtime.split('/').pop() }}
            </button>
            <button
              v-for="(step, i) in journey"
              :key="i"
              class="item"
              :class="{ running: current.endsWith(' · ' + step.system) }"
              :aria-pressed="selectedStep === i"
              @click="selectedStep = i"
            >
              <code>{{ technical ? numberOf(step.id) : i + 1 }}</code> {{ step.system }}
              <span v-if="step.gate"> · {{ l('Bestätigung', 'Confirmation') }}</span>
            </button>
          </div>
        </div>
        <aside class="inspector">
          <span>{{ l('Schritt', 'Step') }} {{ selectedStep + 1 }} / {{ journey.length }}</span>
          <h2>{{ selected.system }}</h2>
          <p>{{ selected.entity }} · {{ selected.component }}</p>
          <label
            ><input
              type="checkbox"
              :checked="selected.gate"
              :disabled="selected.id === 40"
              @change="patch({ gate: selected.id })"
            />
            {{ l('Auf Bestätigung warten', 'Wait for confirmation') }}</label
          >
          <div class="toolbar">
            <button class="button" :disabled="!selectedStep" @click="move(-1)">↑ {{ l('Früher', 'Earlier') }}</button>
            <button class="button" :disabled="selectedStep === journey.length - 1" @click="move(1)">
              ↓ {{ l('Später', 'Later') }}
            </button>
            <button class="button" :disabled="journey.length === 1" @click="move(0)">
              {{ l('Entfernen', 'Remove') }}
            </button>
          </div>
          <button v-if="selected.id < 1000" class="button" @click="goToWorkflow">
            {{ l('In Workflows öffnen', 'Open in Workflows') }} →
          </button>
          <label
            >{{ l('Schritt ergänzen', 'Add step') }}
            <select v-model="added">
              <option v-for="ticket in blocks" :key="ticket.id" :value="ticket.id">
                {{ technical ? numberOf(ticket.id) + ' · ' : '' }}{{ ticket.system }}
              </option>
            </select>
          </label>
          <button class="button add" :disabled="model.ids.includes(added)" @click="add">
            + {{ l('Hinzufügen', 'Add') }}
          </button>
          <details v-if="technical" class="own">
            <summary>{{ l('Eigenes System definieren', 'Define a system') }}</summary>
            <form @submit.prevent="register">
              <label>{{ l('Entität', 'Entity') }} <input v-model="definition.entity" required maxlength="100" /></label>
              <label
                >{{ l('Komponente', 'Component') }} <input v-model="definition.component" required maxlength="100"
              /></label>
              <label>System <input v-model="definition.system" required maxlength="100" /></label>
              <p v-if="invalid" role="alert">
                {{
                  l(
                    'Alle Namen ausfüllen und einen freien Systemnamen wählen.',
                    'Enter all names and use a unique system name.'
                  )
                }}
              </p>
              <button class="button">{{ l('Im Entwurf registrieren', 'Register in draft') }}</button>
            </form>
          </details>
          <details>
            <summary>{{ l('Simulierte Ereignisse', 'Simulated events') }} · {{ trail.length }}</summary>
            <ol>
              <li v-for="(event, i) in trail" :key="i">{{ event }}</li>
            </ol>
          </details>
        </aside>
      </div>
    </section>
    <EcsInventar v-else-if="tab === 'inventar'" :en="en" @use="tab = 'systeme'" />
    <section v-else-if="tab === 'ereignisse'" class="split">
      <div>
        <h2>{{ l('Ereignisse aus PR #288', 'Events from PR #288') }}</h2>
        <div class="scroll">
          <button v-for="key in events" :key="key" class="item" :aria-pressed="signal === key" @click="signal = key">
            {{ key }}
          </button>
        </div>
      </div>
      <aside class="inspector">
        <h2>{{ signal }}</h2>
        <a
          v-if="eventLinks[signal]"
          :href="siteUrl('branch', eventLinks[signal]!.file, eventLinks[signal]!.line)"
          target="_blank"
          rel="noopener"
          >{{ l('Fundstelle', 'Source') }} ↗</a
        >
        <p>{{ model.event }} → {{ journey[0]?.system }}</p>
        <button
          class="button"
          @click="
            patch({ event: signal });
            tab = 'systeme'
          "
        >
          {{ l('Als Testauslöser wählen', 'Use as test trigger') }}
        </button>
      </aside>
    </section>
    <section v-else-if="tab === 'doku'">
      <div class="toolbar">
        <h2>{{ model.idea }}</h2>
        <button class="button" @click="exportDoc">JSON ↓</button>
      </div>
      <p>{{ model.watcher }} → {{ model.event }} → {{ model.runtime }}</p>
      <button
        class="item"
        v-for="(item, i) in journey"
        :key="item.id"
        @click="
          selectedStep = i;
          tab = 'systeme'
        "
      >
        <strong>{{ i + 1 }} · {{ item.system }}</strong> · {{ item.entity }} · {{ item.component }}
        {{ item.gate ? ' · ' + l('Bestätigung', 'Confirmation') : '' }}
      </button>
      <details>
        <summary>{{ l('Modelldaten', 'Model data') }}</summary>
        <pre>{{ JSON.stringify(documentation, null, 2) }}</pre>
      </details>
    </section>
    <EcsZugriff v-else-if="tab === 'zugriff'" :en="en" />
  </dialog>
</template>
<style>
.system-studio {
  width: 100vw;
  max-width: none;
  height: 100vh;
  max-height: none;
  box-sizing: border-box;
  margin: 0;
  background: var(--base);
  color: var(--text);
  border: none;
  overflow: auto;
  padding: 20px var(--page-inline) 70px;
  font: inherit;
  font-variant-numeric: tabular-nums;
}
.system-studio .toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 12px 0;
}
.system-studio header {
  border-bottom: 1px solid var(--line);
  padding-bottom: 14px;
}
.system-studio h1 {
  font-size: var(--text-l);
  margin: 0 auto 0 0;
}
.system-studio h2 {
  font-size: var(--text-l);
  margin: 10px 0 14px;
}
.system-studio .tabs {
  margin-bottom: 20px;
}
.system-studio .item {
  display: block;
  width: 100%;
  text-align: left;
  background: transparent;
  color: var(--text);
  font: inherit;
  border: 1px solid transparent;
  border-bottom-color: var(--line);
  padding: 10px;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.system-studio .item:hover {
  background: var(--hover);
}
.system-studio button[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--muted);
  border-radius: 7px;
}
.system-studio .idea {
  flex: 1;
  min-width: 220px;
}
.system-studio .idea input {
  display: block;
  width: 100%;
  margin-top: 5px;
}
.system-studio .idea textarea {
  resize: vertical;
  line-height: 1.55;
}
.system-studio .objects input.entry-filter {
  width: auto;
  flex: 1;
  min-width: 130px;
}
.system-studio .objects .field {
  padding-block: 3px 10px;
}
.system-studio .objects .field summary {
  margin: 8px 0;
}
.system-studio .objects button:disabled {
  cursor: default;
}
.system-studio input:not([type='checkbox']),
.system-studio textarea,
.system-studio select {
  padding: 9px;
  font: inherit;
  color: var(--text);
  background: var(--base);
  border-radius: 7px;
  border: 1px solid var(--line-strong);
  max-width: 100%;
  box-sizing: border-box;
}
.system-studio .inspector label {
  display: block;
  margin: 14px 0;
}
.system-studio .inspector select,
.system-studio textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
}
.system-studio .proposal {
  margin: 8px 0 16px;
  line-height: 1.75;
}
.system-studio span,
.system-studio code {
  color: var(--muted);
}
.system-studio .proposal span:first-child {
  margin-inline-end: 12px;
  color: var(--text);
}
.system-studio .split {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 22px;
}
.system-studio .inspector {
  background: var(--surface);
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 7px;
  overflow-wrap: anywhere;
  align-self: start;
}
.system-studio .scroll,
.system-studio pre {
  max-height: 48vh;
  overflow: auto;
}
.system-studio pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding: 10px;
  background: var(--base);
}
.system-studio .signal {
  min-height: 26px;
  margin: 8px 0;
}
.system-studio .chain {
  display: grid;
  gap: 14px;
  background: radial-gradient(var(--line) 0.8px, transparent 1px) 0 0/18px 18px;
  padding: 8px 18px;
}
.system-studio .chain button {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 7px;
  padding: 7px 12px;
}
.system-studio .chain button[aria-pressed='true'] {
  background: var(--selected);
}
.system-studio .chain button + button:before {
  content: '↓';
  position: absolute;
  left: 49%;
  bottom: 100%;
  line-height: 15px;
  color: var(--muted);
}
.system-studio .chain button.running {
  outline: 2px solid var(--muted);
}
.system-studio summary {
  margin: 14px 0;
  cursor: pointer;
}
.system-studio a {
  color: var(--text);
  text-decoration: underline;
}
@media (max-width: 780px) {
  .system-studio .split {
    grid-template-columns: minmax(0, 1fr);
  }
  .system-studio .chain {
    max-height: 210px;
    overflow: auto;
  }
}
</style>

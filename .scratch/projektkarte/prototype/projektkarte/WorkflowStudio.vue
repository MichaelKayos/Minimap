<script setup lang="ts">
import { computed, nextTick, onActivated, onUnmounted, ref, watch } from 'vue'
import {
  allTickets,
  examples,
  numberOf,
  parts,
  skillSource,
  workflowAreas,
  type WorkflowTicket
} from './workflow-modell'
import { source } from './studio-modell'
import { studioTexts } from './studio-texte'
import canvasHtml from './workflow-vorlage.html?raw'

const props = defineProps<{ ticket: number; language: string }>()
import { gates as steps, model } from './ecs'
const emit = defineEmits<{ back: []; systems: [id: number] }>()
const en = props.language === 'en'
const t = studioTexts(props.language)
const l = (de: string, eng: string) => (en ? eng : de)
const groups = workflowAreas(en)
const active = ref(props.ticket || 9)
const query = ref('')
const evidence = ref(false)
const canvas = ref('')
const back = ref<HTMLButtonElement>()
const selected = computed(() => allTickets.find((item) => item.id === active.value)!)
const group = computed(() => groups.find((area) => area.ids.includes(active.value))!)
const ecs = computed(() => parts(active.value))
const base = computed(() => (active.value > 26 ? skillSource : source))
const list = computed(() => {
  const keyword = query.value.toLocaleLowerCase().trim()
  if (!keyword) return group.value.ids.map((id) => allTickets.find((item) => item.id === id)!)
  return allTickets.filter((item) =>
    [numberOf(item.id), item.title, ...Object.values(parts(item.id))].join(' ').toLocaleLowerCase().includes(keyword)
  )
})
const roles = ['entity', 'component', 'system'] as const
const role = ref<(typeof roles)[number]>('system')
const editing = ref(false)
const copied = ref(steps.value.length > 0)
watch(steps, () => {
  copied.value = true
})
const paused = computed(() => editing.value && steps.value.includes(active.value))
const gates = computed(() => allTickets.filter((item) => steps.value.includes(item.id)))
const label = (item: WorkflowTicket) =>
  item.state === 'verify'
    ? l('Nachprüfen', 'Review')
    : item.state.startsWith('needs-info')
      ? l('Klärung offen', 'Needs input')
      : item.state.startsWith('ready-')
        ? l('Bereit', 'Ready')
        : l('Einordnen', 'Triage')
function choose(id: number) {
  active.value = id
  query.value = ''
  role.value = 'system'
}
watch(
  () => props.ticket,
  (id) => {
    if (id) choose(id)
  }
)
function toggleGate() {
  steps.value = paused.value ? steps.value.filter((id) => id !== active.value) : [...steps.value, active.value]
}
function launch() {
  const target = examples[active.value] ?? group.value.example
  const blob = new Blob([canvasHtml], { type: 'text/html;charset=utf-8' })
  canvas.value = URL.createObjectURL(blob) + '#' + props.language + '&' + target
}
function closeCanvas() {
  if (canvas.value) URL.revokeObjectURL(canvas.value.split('#')[0]!)
  canvas.value = ''
}
function leave() {
  if (canvas.value) {
    closeCanvas()
    void nextTick(() => back.value?.focus())
  } else emit('back')
}
onActivated(() => back.value?.focus())
onUnmounted(closeCanvas)
</script>

<template>
  <main class="workflow-studio" @keydown.esc.prevent="leave">
    <nav>
      <button ref="back" class="button" @click="leave">← {{ canvas ? 'Workflow-ECS' : t.map }}</button>
      <span>Minimap　/　Studio　/　Workflows</span>
      <span v-if="canvas"
        >{{ group.title }} ·
        {{ l('Unabhängiges Beispiel ohne eigene Änderungen', 'Separate example without your edits') }}</span
      >
      <a v-else :href="source + '.scratch/workflows/spec.md'" target="_blank" rel="noopener"
        >{{ l('Spezifikation', 'Specification') }} ↗</a
      >
    </nav>
    <iframe v-if="canvas" :src="canvas" sandbox="allow-scripts" title="Workflow-Canvas" />
    <div v-else class="content">
      <header>
        <h1 class="page-title">{{ t.workflowTitle }}</h1>
        <button
          v-if="!copied"
          class="button"
          @click="
            copied = true;
            editing = true
          "
        >
          {{ t.graph.copy }}
        </button>
        <div v-else class="segmented">
          <button :aria-pressed="!editing" @click="editing = false">{{ t.draft }}</button>
          <button :aria-pressed="editing" @click="editing = true">{{ t.graph.draft }} · {{ steps.length }}</button>
        </div>
        <button class="button primary" @click="emit('systems', active)">
          {{
            model.ids.includes(active) ? l('Im Ablauf testen', 'Test in flow') : l('Schritt ansehen', 'Preview step')
          }}
          →
        </button>
      </header>
      <details class="areas-toggle">
        <summary>{{ l('Bereich wechseln', 'Change area') }} · {{ group.title }}</summary>
        <section class="areas" :aria-label="t.functions">
          <button v-for="area in groups" :key="area.title" :aria-pressed="area === group" @click="choose(area.ids[0]!)">
            <strong>{{ area.title }}</strong>
            <span
              >{{ area.ids.length }} {{ t.functions
              }}<template v-if="editing && area.ids.some((id) => steps.includes(id))">
                · {{ l('Halt', 'Stop') }}</template
              ></span
            >
          </button>
        </section>
      </details>
      <div class="columns">
        <aside>
          <input
            v-model="query"
            type="search"
            :placeholder="l('Alle 56 Tickets durchsuchen', 'Search all 56 tickets')"
            :aria-label="l('Funktion suchen', 'Search functions')"
          />
          <h2>{{ query ? l('Treffer', 'Results') : group.title }} · {{ list.length }}</h2>
          <div class="items">
            <button v-for="item in list" :key="item.id" :aria-pressed="item.id === active" @click="active = item.id">
              <code>{{ numberOf(item.id) }}</code><span>{{ item.title }}</span>
            </button>
            <p v-if="!list.length">{{ l('Keine Treffer', 'No matches') }}</p>
          </div>
        </aside>
        <article>
          <div class="row">
            <a :href="base + selected.file" target="_blank" rel="noopener">workflows/{{ numberOf(active) }} ↗</a>
            <span>{{ label(selected) }} · {{ active > 26 ? 'PR #276' : '30fb9f4' }}</span>
            <div class="segmented">
              <button :aria-pressed="!evidence" @click="evidence = false">{{ t.views.ecs }}</button>
              <button :aria-pressed="evidence" @click="evidence = true">{{ t.views.nachweise }}</button>
            </div>
          </div>
          <h2>{{ selected.title }}</h2>
          <div class="row">
            <button class="button launch" @click="launch">
              {{ l('Canvas-Beispiel öffnen', 'Open canvas example') }}</button
            ><span>{{ l('Ohne eigene Änderungen', 'Does not include your edits') }}</span>
          </div>
          <template v-if="!evidence">
            <div class="parts">
              <template v-for="(key, i) in roles" :key="key">
                <span v-if="i" aria-hidden="true">→</span>
                <button :aria-pressed="role === key" @click="role = key">
                  <span>{{ t[key] }}</span><strong>{{ ecs[key] }}</strong>
                </button>
              </template>
            </div>
            <div class="inspector">
              <div class="row"><strong>{{ t[role] }} · {{ ecs[role] }}</strong><span>{{ t.draft }}</span></div>
              <p v-if="role === 'entity'">
                {{ l('Zugehöriger Bereich', 'Area') }} · {{ group.title }}<br />{{ t.component }} · {{ ecs.component }}
              </p>
              <ul v-else-if="role === 'component'">
                <li v-for="field in ecs.component.split(', ')" :key="field">{{ field }}</li>
              </ul>
              <p v-else>{{ selected.criteria[0]?.text }}</p>
              <div v-if="editing" class="effect">
                <label
                  ><input type="checkbox" :checked="paused" @change="toggleGate" />
                  {{
                    l('Vor diesem System eine Bestätigung einfügen', 'Insert a confirmation before this system')
                  }}</label
                >
                <p aria-live="polite">
                  {{ t.graph.draft }} · {{ ecs.entity }} →
                  <strong v-if="paused">{{ l('Wartet auf Bestätigung', 'Waiting for approval') }} → </strong
                  >{{ ecs.system }}
                </p>
              </div>
            </div>
            <div class="row foot">
              <span>{{ group.title }}</span>
              <a :href="group.base + 'src/' + group.file" target="_blank" rel="noopener">{{ t.source }} ↗</a>
              <a :href="group.base + 'tests/unit/' + group.test" target="_blank" rel="noopener">{{ t.test }} ↗</a>
              <a
                v-if="[20, 9, 14, 16].includes(active)"
                href="https://github.com/MichaelKayos/Minimap/pull/288"
                target="_blank"
                rel="noopener"
                >{{ l('Ereignisse', 'Events') }} · #288 ↗</a
              >
            </div>
          </template>
          <template v-else>
            <div class="row">
              <strong>{{ l('Abnahmekriterien im Ticket', 'Ticket criteria') }}</strong
              ><span
                >{{ selected.criteria.filter((c) => c.checked).length }}/{{ selected.criteria.length }}
                {{ l('abgehakt', 'checked') }}</span
              >
            </div>
            <ul class="checks">
              <li v-for="item in selected.criteria" :key="item.text">
                <span>{{ item.checked ? l('Abgehakt', 'Checked') : t.pending }}</span>{{ item.text }}
              </li>
            </ul>
            <p v-if="selected.manual"><b>{{ l('Manuelle Prüfung', 'Manual check') }}</b> · {{ selected.manual }}</p>
            <a :href="source + '.scratch/workflows/specs/pruefung.md'" target="_blank" rel="noopener"
              >{{ l('Prüfprotokoll des Grundumfangs', 'Base feature test report') }} ↗</a
            >
          </template>
        </article>
      </div>
      <section v-if="editing" class="changes">
        <div class="row">
          <h2>{{ l('Zusätzliche Bestätigungen', 'Additional confirmations') }} · {{ gates.length }}</h2>
          <span>{{ t.graph.preview }}</span>
          <button class="button" :disabled="!steps.length" @click="steps = []">{{ t.graph.reset }}</button>
        </div>
        <button
          v-for="item in gates"
          :key="item.id"
          class="button"
          @click="
            choose(item.id);
            evidence = false
          "
        >
          {{ parts(item.id).system }}
        </button>
      </section>
    </div>
  </main>
</template>

<style scoped>
.workflow-studio {
  height: 100vh;
  overflow: auto;
  background: var(--base);
  padding: 16px var(--page-inline) 60px;
}
nav,
header,
.row,
.parts {
  display: flex;
  align-items: center;
  gap: 12px;
}
nav,
header,
.row {
  flex-wrap: wrap;
}
nav {
  border-bottom: 1px solid var(--line);
  padding-bottom: 14px;
}
nav a,
.segmented,
header h1 {
  margin-inline-end: auto;
}
nav a,
.row .segmented {
  margin-inline-start: auto;
  margin-inline-end: 0;
}
header {
  margin: 18px 0;
}
.content {
  max-width: 1320px;
  margin: auto;
}
iframe {
  width: 100%;
  height: calc(100vh - 84px);
  border: 0;
}
.areas {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
  margin-bottom: 22px;
}
.areas-toggle {
  margin: 0 0 16px;
}
.areas-toggle summary {
  cursor: pointer;
  padding: 9px 0;
  border-block: 1px solid var(--line);
  margin-bottom: 8px;
}
.areas button,
.items button,
.parts button {
  background: var(--surface);
  text-align: left;
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 7px;
  cursor: pointer;
  font: inherit;
  display: grid;
  gap: 6px;
  padding: 12px;
  overflow-wrap: anywhere;
}
.areas button:hover,
.items button:hover,
.parts button:hover {
  background: var(--hover);
}
.areas [aria-pressed='true'],
.items [aria-pressed='true'],
.parts [aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--muted);
}
span,
code {
  color: var(--muted);
}
.items span {
  color: var(--text);
}
.columns {
  display: grid;
  grid-template-columns: minmax(235px, 28%) minmax(0, 1fr);
  gap: 22px;
}
aside {
  padding-inline-end: 16px;
  border-inline-end: 1px solid var(--line);
}
input[type='search'] {
  width: 100%;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  color: var(--text);
  border-radius: 7px;
  font: inherit;
  padding: 9px;
}
h2 {
  font-size: var(--text-l);
  margin: 18px 0 12px;
}
.items {
  max-height: 375px;
  overflow: auto;
}
.items button {
  grid-template-columns: 28px 1fr;
  width: 100%;
  background: none;
  border-color: transparent;
  padding: 9px;
}
.parts {
  background: radial-gradient(var(--line) 0.8px, transparent 1px) 0 0/18px 18px;
  padding: 18px 0;
}
.parts button {
  flex: 1;
  align-self: stretch;
}
.inspector,
.changes {
  border-block-start: 1px solid var(--line);
  padding: 14px 0;
}
.inspector {
  line-height: 1.55;
}
.inspector p {
  max-width: 75ch;
}
a {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.effect {
  background: var(--surface);
  padding: 12px;
}
.effect p {
  margin-bottom: 0;
}
.checks {
  padding: 0;
}
.checks li {
  display: grid;
  grid-template-columns: 90px 1fr;
  border-top: 1px solid var(--line);
  padding: 10px 0;
  overflow-wrap: anywhere;
}
.changes button {
  margin: 4px;
}
@media (max-width: 900px) {
  .areas {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .columns {
    grid-template-columns: 1fr;
  }
  aside {
    border: none;
    padding: 0;
  }
  .items {
    max-height: 155px;
  }
  .areas button {
    padding: 8px;
  }
}
@media (max-width: 560px) {
  .areas {
    grid-template-columns: 1fr 1fr;
  }
  .parts {
    display: grid;
  }
  .parts > span {
    display: none;
  }
}
</style>

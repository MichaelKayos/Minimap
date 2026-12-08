<script setup lang="ts">
/**
 * Der Dialog „Projekt einrichten“ (app-rahmen/22): fragt nach dem
 * Ticket-Ordner und zeigt je Datei, ob sie angelegt, um den Minimap-Abschnitt
 * ergänzt oder übersprungen wird. Geschrieben wird erst mit „Einrichten“; der
 * Hauptprozess plant dann selbst neu und überschreibt nichts. Danach startet
 * auf Wunsch die Einrichtungs-Session (app-rahmen/23): eine Claude-Session, die
 * den Nutzer befragt und prüft, ob alles zur App und ihrem Workflow passt.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { LANGUAGES, languageNames, type Language } from '../../../../shared/i18n'
import type { SetupPlan, SetupPlanItem, SetupResult } from '../../../../shared/setup/model'
import { api } from '../../app/api'
import { errorText } from '../../readable-error'
import { currentLanguage, useMessages } from '../../i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'
import { groupPlan, splitPath, templateName } from './plan-groups'

const props = defineProps<{ environmentName: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const terminals = useTerminalsStore()
const workflow = useWorkflowStore()
/** Nach dem Einrichten eine Einrichtungs-Session starten; vorbelegt. */
const startSession = ref(true)

const root = ref('')
/** Die Sprache der Dateien (app-rahmen/26): vorbelegt mit der der App, geraten wird nicht. */
const language = ref<Language>(currentLanguage())
const plan = ref<SetupPlan>()
/** Die Liste des letzten tauglichen Plans: Sie bleibt stehen, während ein neuer Pfad geprüft wird. */
const items = ref<SetupPlanItem[]>([])
const checking = ref(true)
const busy = ref(false)
const result = ref<SetupResult>()
const loadFailed = ref(false)

let check = 0
async function load(wanted: string | undefined): Promise<void> {
  const mine = ++check
  checking.value = true
  try {
    const latest = await api.setup.plan(wanted === undefined ? { language: language.value } : { root: wanted, language: language.value })
    if (mine !== check) return
    plan.value = latest
    loadFailed.value = false
    if (latest.kind === 'ready') {
      items.value = latest.items
      // Die Vorbelegung (oder der Ordner aus `.minimap/workflow.json`) steht im Feld.
      if (wanted === undefined || latest.rootLocked) root.value = latest.root
    }
  } catch {
    if (mine === check) loadFailed.value = true
  } finally {
    if (mine === check) checking.value = false
  }
}

onMounted(() => void load(undefined))

/** Geprüft wird erst, wenn eine Weile nichts getippt wird; bis dahin gilt die Liste als veraltet. */
let pending: ReturnType<typeof setTimeout> | undefined
function input(value: string): void {
  root.value = value
  checking.value = true
  clearTimeout(pending)
  pending = setTimeout(() => void load(value), 250)
}
onBeforeUnmount(() => clearTimeout(pending))

/** Eine andere Sprache ändert Namen und Inhalte (etwa das erste Feature): neu planen. */
function chooseLanguage(next: Language): void {
  if (next === language.value || busy.value) return
  language.value = next
  clearTimeout(pending)
  void load(locked.value || !root.value ? undefined : root.value)
}

const ready = computed(() => (plan.value?.kind === 'ready' ? plan.value : undefined))
const locked = computed(() => !!ready.value?.rootLocked)
const problem = computed(() => (plan.value?.kind === 'invalid' ? plan.value.problem : undefined))
const configured = computed(() => (plan.value?.kind === 'configured' ? plan.value : undefined))
const finished = computed(() => result.value?.kind === 'done' || result.value?.kind === 'configured')
const failure = computed(() => (result.value?.kind === 'failed' ? result.value : undefined))
const canSubmit = computed(() => !!ready.value && !checking.value && !busy.value && !finished.value)

/** Was geschieht, nach Zweck geordnet; was schon da ist und bleibt, liegt eingeklappt darunter. */
const groups = computed(() => groupPlan(items.value))
const rowKey = (item: SetupPlanItem): string => `${item.kind}:${item.path}`

async function submit(): Promise<void> {
  if (!canSubmit.value) return
  busy.value = true
  try {
    result.value = await api.setup.run(locked.value ? { language: language.value } : { root: root.value, language: language.value })
  } catch (error) {
    result.value = { kind: 'failed', path: '', reason: 'error', message: error instanceof Error ? error.message : String(error), created: [] }
  } finally {
    busy.value = false
  }
  // Nach einem Fehler zeigt die Liste, was jetzt schon da ist.
  if (result.value?.kind === 'failed') await load(locked.value ? undefined : root.value)
  if (result.value?.kind === 'done' && startSession.value) await startSetupSession(result.value)
}

/**
 * Startet die Einrichtungs-Session mit den gemerkten Optionen, wie eine
 * Session aus dem Board, am Ticket „Einrichtung prüfen“. Der Dialog schließt sich; was angelegt wurde, sagt
 * eine Meldung im Fenster.
 */
async function startSetupSession(done: Extract<SetupResult, { kind: 'done' }>): Promise<void> {
  emit('close')
  terminals.showNotice(t.value.setup.dialog.done(done.created.length))
  try {
    // Am Ticket „Einrichtung prüfen“, wenn es dazugehört.
    await workflow.startSetupSession({ prompt: done.initPrompt, name: t.value.setup.dialog.sessionName, ticket: done.ticket })
  } catch (error) {
    terminals.showNotice(t.value.setup.dialog.sessionFailed(errorText(error)))
  }
}
</script>

<template>
  <WorkflowDialog class="setup-dialog" :title="t.setup.dialog.title" wide :busy="busy" @close="emit('close')" @submit="submit">
    <div v-if="result?.kind === 'done'" class="outcome" role="status">
      <p>{{ t.setup.dialog.done(result.created.length) }}</p>
      <ul class="paths">
        <li v-for="path in result.created" :key="path"><code>{{ path }}</code></li>
      </ul>
    </div>
    <p v-else-if="configured || result?.kind === 'configured'" class="outcome" role="status">
      {{ (configured?.newer || (result?.kind === 'configured' && result.newer)) ? t.setup.dialog.newer : t.setup.dialog.configured }}
    </p>
    <p v-else-if="loadFailed" class="outcome error" role="alert">{{ t.setup.dialog.loadFailed }}</p>
    <template v-else>
      <p class="intro">{{ t.setup.dialog.intro(props.environmentName) }}</p>

      <div v-if="failure" class="outcome failed">
        <!-- Nur der Grund ist eine Meldung; die Liste danach liest man selbst. -->
        <p class="error" role="alert">{{ t.setup.dialog.failed(failure.path, failure.reason, failure.message) }}</p>
        <p v-if="!failure.created.length">{{ t.setup.dialog.nothingCreated }}</p>
        <template v-else>
          <p>{{ t.setup.dialog.createdBefore }}</p>
          <ul class="paths">
            <li v-for="path in failure.created" :key="path"><code>{{ path }}</code></li>
          </ul>
        </template>
        <p>{{ t.setup.dialog.retry }}</p>
      </div>

      <!-- Die beiden Entscheidungen nebeneinander, vor der Liste, die aus ihnen folgt. -->
      <div class="choices">
        <div class="field root-field">
          <label class="caption" for="setup-root">{{ t.setup.dialog.root }}</label>
          <input
            id="setup-root"
            :value="root"
            type="text"
            spellcheck="false"
            maxlength="400"
            required
            :autofocus="!locked"
            :readonly="locked"
            :aria-invalid="!!problem"
            aria-describedby="setup-root-state"
            @input="input(($event.target as HTMLInputElement).value)"
          />
          <small id="setup-root-state" class="root-state" :class="{ error: !!problem }">
            <template v-if="problem">{{ t.setup.dialog.rootProblem(problem) }}</template>
            <template v-else-if="locked">{{ t.setup.dialog.rootLocked }}</template>
            <template v-else>{{ t.setup.dialog.rootHint }}</template>
          </small>
        </div>
        <div class="field language-field">
          <span id="setup-language" class="caption">{{ t.setup.dialog.language }}</span>
          <div class="segmented" role="group" aria-labelledby="setup-language" aria-describedby="setup-language-hint">
            <button
              v-for="option in LANGUAGES"
              :key="option"
              type="button"
              :lang="option"
              :aria-pressed="language === option"
              :disabled="busy"
              @click="chooseLanguage(option)"
            >{{ languageNames[option] }}</button>
          </div>
          <small id="setup-language-hint">{{ t.setup.dialog.languageHint }}</small>
        </div>
      </div>

      <section class="files" :aria-label="t.setup.dialog.files" :aria-busy="checking || undefined">
        <p v-if="checking && !items.length" class="muted">{{ t.setup.dialog.checking }}</p>
        <!-- Während geprüft wird oder der Pfad nicht taugt, ist die Liste die des letzten tauglichen Plans: blass. -->
        <div v-else class="plan-groups" :class="{ stale: checking || !!problem }">
          <section v-for="group in groups.changing" :key="group.id" class="group" :aria-labelledby="`setup-group-${group.id}`">
            <header class="group-heading">
              <h2 :id="`setup-group-${group.id}`">{{ t.setup.dialog.groups[group.id].title }}</h2>
              <span class="group-count">{{ t.setup.dialog.groupCount(group.created, group.extended) }}</span>
            </header>
            <p class="group-hint">{{ t.setup.dialog.groups[group.id].hint }}</p>
            <ul class="plan">
              <template v-for="row in group.rows" :key="row.kind === 'item' ? rowKey(row.item) : `folder:${row.folder}`">
                <li v-if="row.kind === 'item'" :class="`action-${row.item.action}`">
                  <code><span class="dir">{{ splitPath(row.item).folder }}</span><span class="name">{{ splitPath(row.item).name }}</span></code>
                  <!-- „wird angelegt“ sagt schon die Zahl im Kopf; für Screenreader steht es trotzdem an jeder Zeile. -->
                  <span class="action" :class="{ 'visually-hidden': row.item.action === 'create' }">{{ t.setup.dialog.action(row.item.action) }}</span>
                </li>
                <!-- Mehrere neue Dateien eines Ordners: der Ordner einmal, die Namen dahinter. -->
                <li v-else class="action-create folder-row">
                  <code class="dir">{{ row.folder }}</code>
                  <ul class="names">
                    <li v-for="item in row.items" :key="rowKey(item)"><code class="name">{{ splitPath(item).name }}</code><span class="visually-hidden">{{ t.setup.dialog.action(item.action) }}</span></li>
                  </ul>
                </li>
              </template>
              <li v-if="group.templates.length" class="templates">
                <details>
                  <summary>
                    <code><AppIcon name="right" class="disclosure" /><span class="dir">.minimap/</span><span class="name">templates/</span></code>
                    <span class="action">{{ t.setup.dialog.templates(group.templates.length) }}</span>
                  </summary>
                  <ul class="template-names">
                    <li v-for="item in group.templates" :key="rowKey(item)"><code>{{ templateName(item) }}</code></li>
                  </ul>
                </details>
              </li>
            </ul>
          </section>
          <details v-if="groups.unchanged.length" class="unchanged">
            <summary><AppIcon name="right" class="disclosure" />{{ t.setup.dialog.unchanged(groups.unchanged.length) }}</summary>
            <ul class="plan">
              <li v-for="item in groups.unchanged" :key="rowKey(item)" :class="`action-${item.action}`">
                <code><span class="dir">{{ splitPath(item).folder }}</span><span class="name">{{ splitPath(item).name }}</span></code>
                <span class="action">{{ t.setup.dialog.action(item.action) }}</span>
              </li>
            </ul>
          </details>
        </div>
      </section>

      <p class="later">{{ t.setup.dialog.later }}</p>
    </template>

    <template #actions="{ keys }">
      <template v-if="finished || configured">
        <button type="button" class="button primary" @click="emit('close')">{{ t.setup.dialog.close }}</button>
      </template>
      <template v-else>
        <!-- Neben dem Knopf, dessen Wortlaut er ändert; der Fuß scrollt nicht mit. -->
        <div v-if="!loadFailed" class="session-choice">
          <label class="toggle">
            <input v-model="startSession" type="checkbox" :disabled="busy" aria-describedby="setup-session-hint" />
            {{ t.setup.dialog.startSession }}
          </label>
          <small id="setup-session-hint" class="toggle-hint">{{ t.setup.dialog.startSessionHint }}</small>
        </div>
        <div class="buttons">
          <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">{{ t.setup.dialog.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
          <!-- Wie bei „Neues Feature“: Der Knopf sagt, dass danach eine Session startet. -->
          <button type="submit" class="button primary" :disabled="!canSubmit">
            <AppIcon v-if="startSession && !busy" name="play" />
            {{ busy ? t.setup.dialog.running : startSession ? t.setup.dialog.submitAndStart : t.setup.dialog.submit }}
            <kbd v-if="!busy">{{ keys.submit }}</kbd>
          </button>
        </div>
      </template>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/* Breiter als „wide“: Pfade und die beiden Entscheidungen brauchen eine Zeile. */
.setup-dialog {
  width: min(680px, calc(100vw - 24px));
}

.intro,
.outcome p {
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
  max-width: 62ch;
}

.outcome {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}

.outcome.error,
.outcome p.error,
.root-state.error {
  color: var(--red);
}

.choices {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: start;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.language-field {
  max-width: 220px;
}

.root-state,
.field small {
  line-height: 1.45;
}

#setup-root:read-only {
  color: var(--muted);
}

/* Wie die Segmente im Ticket (Übersicht | Markdown), hier so hoch wie das Feld daneben. */
.segmented {
  display: inline-flex;
  align-self: flex-start;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.segmented button {
  min-height: 34px;
  padding: 4px 14px;
  font: inherit;
  color: var(--muted);
  background: var(--inset);
  border: 0;
  cursor: pointer;
  outline-offset: -2px;
}

.segmented button + button {
  border-left: 1px solid var(--field-line);
}

.segmented button:hover:not(:disabled) {
  color: var(--text);
  background: var(--hover);
}

.segmented button[aria-pressed='true'] {
  color: var(--text);
  font-weight: 600;
  background: var(--selected);
}

.segmented button:disabled {
  cursor: default;
}

/* Die Liste: eine eingelassene Fläche, die Gruppen durch Linien getrennt, nicht als Karten. */
.plan-groups {
  display: flex;
  flex-direction: column;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transition: opacity 120ms ease-out;
}

.plan-groups.stale {
  opacity: 0.5;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px 12px;
}

.group + .group,
.unchanged {
  border-top: 1px solid var(--line);
}

.group-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.group-heading h2 {
  margin: 0;
  color: var(--text);
  font-size: var(--text-base);
  font-weight: 650;
}

.group-count {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.group-hint {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
}

.plan,
.paths,
.template-names {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan > li,
.templates summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 12px;
  min-height: 22px;
}

.plan code,
.paths code,
.template-names code {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

/* Ordner einmal, die Namen dahinter, durch Punkte getrennt. */
.plan > li.folder-row {
  justify-content: flex-start;
  gap: 2px 6px;
}

.names {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  padding: 0;
  list-style: none;
}

.names li + li::before {
  padding: 0 7px;
  color: var(--hidden);
  content: '·';
}

/* Der Ordner leise, der Name hell: So findet das Auge die Datei. */
.plan .dir {
  color: var(--muted);
  font-size: var(--text-m);
}

.plan .name {
  font-size: var(--text-m);
  color: var(--text);
}

.plan .action {
  color: var(--muted);
  font-size: var(--text-m);
}

/* Ergänzt statt angelegt: Das einzige, was eine vorhandene Datei ändert, steht hell da. */
.plan .action-section .action {
  color: var(--text);
}

.templates details {
  flex: 1;
}

.templates summary,
.unchanged summary {
  cursor: pointer;
  border-radius: var(--radius-s);
}

.templates summary {
  list-style: none;
}

.templates summary::-webkit-details-marker {
  display: none;
}

/* Ein eigener Pfeil vor dem Ordner, wie im Explorer: zu nach rechts, offen nach unten. Er hängt links in den Rand. */
.templates summary code {
  position: relative;
}

.templates .disclosure {
  position: absolute;
  top: 50%;
  left: -16px;
  width: 14px;
  height: 14px;
  margin-top: -7px;
  color: var(--muted);
  transition: transform 120ms ease-out;
}

.templates details[open] .disclosure,
.unchanged[open] .disclosure {
  transform: rotate(90deg);
}

.unchanged summary {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: -4px;
  list-style: none;
}

.unchanged summary::-webkit-details-marker {
  display: none;
}

.unchanged .disclosure {
  width: 14px;
  height: 14px;
  transition: transform 120ms ease-out;
}

.templates summary:hover .action,
.unchanged summary:hover {
  color: var(--text);
}

.template-names {
  flex-flow: row wrap;
  gap: 4px 6px;
  padding: 6px 0 4px;
}

.template-names code {
  padding: 1px 7px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.unchanged {
  padding: 10px 14px;
}

.unchanged summary {
  color: var(--muted);
  font-size: var(--text-m);
}

.unchanged .plan {
  margin-top: 8px;
}

.muted {
  margin: 0;
  color: var(--muted);
}

.later {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Der Fuß: oben die Session, darunter die Knöpfe, rechts. */
.session-choice {
  display: flex;
  flex: 1 1 100%;
  flex-direction: column;
  gap: 2px;
}

.buttons {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.toggle input {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0;
}

small.toggle-hint {
  padding-inline-start: 24px;
  color: var(--muted);
  line-height: 1.45;
  max-width: 62ch;
}

@media (prefers-reduced-motion: reduce) {
  .plan-groups,
  .templates .disclosure,
  .unchanged .disclosure {
    transition: none;
  }
}
</style>

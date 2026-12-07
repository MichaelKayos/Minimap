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
import type { SetupPlan, SetupPlanItem, SetupResult } from '../../../../shared/setup/model'
import { api } from '../../app/api'
import { errorText } from '../../readable-error'
import { useMessages } from '../../i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'

const props = defineProps<{ environmentName: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const terminals = useTerminalsStore()
const workflow = useWorkflowStore()
/** Nach dem Einrichten eine Einrichtungs-Session starten; vorbelegt. */
const startSession = ref(true)

const root = ref('')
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
    const latest = await api.setup.plan(wanted === undefined ? {} : { root: wanted })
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

const ready = computed(() => (plan.value?.kind === 'ready' ? plan.value : undefined))
const locked = computed(() => !!ready.value?.rootLocked)
const problem = computed(() => (plan.value?.kind === 'invalid' ? plan.value.problem : undefined))
const configured = computed(() => (plan.value?.kind === 'configured' ? plan.value : undefined))
const finished = computed(() => result.value?.kind === 'done' || result.value?.kind === 'configured')
const failure = computed(() => (result.value?.kind === 'failed' ? result.value : undefined))
const canSubmit = computed(() => !!ready.value && !checking.value && !busy.value && !finished.value)

/** Was geschieht, steht oben; was schon da ist und bleibt, liegt eingeklappt darunter. */
const changing = computed(() => items.value.filter(({ action }) => action === 'create' || action === 'section'))
const unchanged = computed(() => items.value.filter(({ action }) => action === 'skip' || action === 'done'))

const shownPath = (item: SetupPlanItem): string => (item.kind === 'folder' ? `${item.path}/` : item.path)

async function submit(): Promise<void> {
  if (!canSubmit.value) return
  busy.value = true
  try {
    result.value = await api.setup.run(locked.value ? {} : { root: root.value })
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

      <div class="field">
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

      <!-- Die Entscheidungen stehen beisammen, vor der langen Liste. -->
      <div class="session-choice">
        <label class="toggle">
          <input v-model="startSession" type="checkbox" aria-describedby="setup-session-hint" />
          {{ t.setup.dialog.startSession }}
        </label>
        <small id="setup-session-hint" class="toggle-hint">{{ t.setup.dialog.startSessionHint }}</small>
      </div>

      <section class="files" aria-labelledby="setup-files" :aria-busy="checking || undefined">
        <h2 id="setup-files" class="caption">{{ t.setup.dialog.files }}</h2>
        <p v-if="checking && !items.length" class="muted">{{ t.setup.dialog.checking }}</p>
        <!-- Während geprüft wird oder der Pfad nicht taugt, ist die Liste die des letzten tauglichen Pfads: blass. -->
        <div v-else class="plan-groups" :class="{ stale: checking || !!problem }">
          <ul v-if="changing.length" class="plan">
            <li v-for="item in changing" :key="`${item.kind}:${item.path}`" :class="`action-${item.action}`">
              <code>{{ shownPath(item) }}</code>
              <span class="action">{{ t.setup.dialog.action(item.action) }}</span>
            </li>
          </ul>
          <details v-if="unchanged.length" class="unchanged">
            <summary>{{ t.setup.dialog.unchanged(unchanged.length) }}</summary>
            <ul class="plan">
              <li v-for="item in unchanged" :key="`${item.kind}:${item.path}`" :class="`action-${item.action}`">
                <code>{{ shownPath(item) }}</code>
                <span class="action">{{ t.setup.dialog.action(item.action) }}</span>
              </li>
            </ul>
          </details>
        </div>
      </section>
    </template>

    <template #actions="{ keys }">
      <template v-if="finished || configured">
        <button type="button" class="button primary" @click="emit('close')">{{ t.setup.dialog.close }}</button>
      </template>
      <template v-else>
        <p class="dialog-note">{{ t.setup.dialog.later }}</p>
        <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">{{ t.setup.dialog.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
        <!-- Wie bei „Neues Feature“: Der Knopf sagt, dass danach eine Session startet. -->
        <button type="submit" class="button primary" :disabled="!canSubmit">
          <AppIcon v-if="startSession && !busy" name="play" />
          {{ busy ? t.setup.dialog.running : startSession ? t.setup.dialog.submitAndStart : t.setup.dialog.submit }}
          <kbd v-if="!busy">{{ keys.submit }}</kbd>
        </button>
      </template>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.intro,
.outcome p {
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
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

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.root-state {
  color: var(--muted);
  line-height: 1.5;
}

/* Beschriftet wie ein Feld (`.caption`), nicht als Überschrift. */
.files h2 {
  margin: 0 0 8px;
}

#setup-root:read-only {
  color: var(--muted);
}

.plan-groups {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.unchanged summary {
  color: var(--muted);
  cursor: pointer;
}

.unchanged .plan {
  margin-top: 4px;
}

.plan-groups.stale {
  opacity: 0.5;
}

.plan,
.paths {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.plan .action {
  color: var(--muted);
  font-size: var(--text-m);
}

.plan .action-create .action,
.plan .action-section .action {
  color: var(--text);
}

.muted {
  margin: 0;
  color: var(--muted);
}

.session-choice {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  line-height: 1.5;
}
</style>

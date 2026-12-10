<script setup lang="ts">
/**
 * Der Dialog „Projekt einrichten“ (setup-onboarding/01): fragt nach dem
 * Ticket-Ordner und zeigt je Datei, ob sie angelegt, um den Minimap-Abschnitt
 * ergänzt oder übersprungen wird. Geschrieben wird erst mit „Einrichten“; der
 * Hauptprozess plant dann selbst neu und überschreibt nichts. Danach startet
 * auf Wunsch die Einrichtungs-Session (setup-onboarding/02): eine Claude-Session, die
 * den Nutzer befragt und prüft, ob alles zur App und ihrem Workflow passt.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fileReasonText } from '../../../../shared/file-problem'
import type { Language } from '../../../../shared/i18n'
import type { SetupPlan, SetupPlanItem, SetupResult } from '../../../../shared/setup/model'
import { api } from '../../app/api'
import { errorText } from '../../errors/readable-error'
import {
  canChooseLanguage,
  canSubmit as canSubmitNow,
  closeOnly as closeOnlyNow,
  configuredNotice,
  configuredPlan,
  createdNote,
  failureOf,
  isFinished,
  isRootLocked,
  planInput,
  planProblem,
  requestFailed,
  rootNote,
  rootToPlan,
  runInput,
  shouldStartSession
} from '../../setup/setup-state'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { latest } from '../../util/latest'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'
import CreatedPaths from './CreatedPaths.vue'
import { groupPlan } from '../../setup/plan-groups'
import { useSetupStore } from '../../stores/setup'
import { useStartupStore } from '../../stores/startup'
import SetupActions from './SetupActions.vue'
import SetupLanguage from './SetupLanguage.vue'
import SetupPlanView from './SetupPlanView.vue'

const props = defineProps<{ environmentName: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const notices = useNoticesStore()
const workflow = useWorkflowBoardStore()
/** Nach dem Einrichten eine Einrichtungs-Session starten; vorbelegt. */
const startSession = ref(true)

const root = ref('')
/** Die Sprache der Dateien (setup-onboarding/05): vorbelegt mit der der App, geraten wird nicht. */
const language = ref<Language>(currentLanguage())
const plan = ref<SetupPlan>()
/** Die Liste des letzten tauglichen Plans: Sie bleibt stehen, während ein neuer Pfad geprüft wird. */
const items = ref<SetupPlanItem[]>([])
const checking = ref(true)
const busy = ref(false)
const result = ref<SetupResult>()
const loadFailed = ref(false)

const nextCheck = latest()
async function load(wanted: string | undefined): Promise<void> {
  const isLatest = nextCheck()
  checking.value = true
  try {
    const latest = await api.setup.plan(planInput(wanted, language.value))
    if (!isLatest()) return
    plan.value = latest
    loadFailed.value = false
    if (latest.kind === 'ready') {
      items.value = latest.items
      // Die Vorbelegung (oder der Ordner aus `.minimap/workflow.json`) steht im Feld.
      if (wanted === undefined || latest.rootLocked) root.value = latest.root
    }
  } catch {
    if (isLatest()) loadFailed.value = true
  } finally {
    if (isLatest()) checking.value = false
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
  if (!canChooseLanguage(next, language.value, busy.value)) return
  language.value = next
  clearTimeout(pending)
  void load(rootToPlan(locked.value, root.value))
}

const locked = computed(() => isRootLocked(plan.value))
const problem = computed(() => planProblem(plan.value))
const configured = computed(() => configuredPlan(plan.value))
const notice = computed(() => configuredNotice(plan.value, result.value))
const finished = computed(() => isFinished(result.value))
const failure = computed(() => failureOf(result.value))
/** Der Satz zum Fehler: ein Grund des Datei-Ports übersetzt (technik/164), sonst der Text des Fehlers. */
const failureText = computed(() => {
  const found = failure.value
  if (!found) return ''
  const detail = found.fileReason ? fileReasonText(found.fileReason, t.value.failures.file) : found.message
  return t.value.setup.dialog.failed(found.path, found.reason, detail)
})
const canSubmit = computed(() =>
  canSubmitNow({ plan: plan.value, checking: checking.value, busy: busy.value, result: result.value })
)

/** Was geschieht, nach Zweck geordnet; was schon da ist und bleibt, liegt eingeklappt darunter. */
const groups = computed(() => groupPlan(items.value))

/** Während der ersten Prüfung gibt es noch keine Liste, die blass stehen bleiben könnte. */
const firstCheck = computed(() => checking.value && !items.value.length)
const stale = computed(() => checking.value || !!problem.value)
const filesBusy = computed(() => checking.value || undefined)

/** Schon eingerichtet, laut Plan oder nach „Einrichten“: der Satz dazu, sonst keiner. */
const configuredText = computed(() => (notice.value ? t.value.setup.dialog[notice.value] : undefined))
/** Danach bleibt nur „Schließen“. */
const closeOnly = computed(() => closeOnlyNow(finished.value, configured.value))

const rootState = computed(() => {
  const text = t.value.setup.dialog
  const note = rootNote(!!problem.value, locked.value)
  return note === 'problem' ? text.rootProblem(problem.value!) : note === 'locked' ? text.rootLocked : text.rootHint
})
/** Nach einem Fehler: ob schon etwas angelegt ist; die Liste dazu folgt. */
const createdBefore = computed(() => t.value.setup.dialog[createdNote(failure.value)])

async function submit(): Promise<void> {
  if (!canSubmit.value) return
  busy.value = true
  try {
    result.value = await useSetupStore().run(runInput(locked.value, root.value, language.value))
  } catch (error) {
    result.value = requestFailed(error)
  } finally {
    busy.value = false
  }
  // Nach einem Fehler zeigt die Liste, was jetzt schon da ist.
  if (result.value?.kind === 'failed') await load(locked.value ? undefined : root.value)
  // Ohne bereites Claude Code keine Einrichtungs-Session (app-rahmen/32).
  if (shouldStartSession(result.value, startSession.value && !useStartupStore().sessionBlock))
    await startSetupSession(result.value)
}

/**
 * Startet die Einrichtungs-Session mit den gemerkten Optionen, wie eine
 * Session aus dem Board, am Ticket „Einrichtung prüfen“. Der Dialog schließt sich; was angelegt wurde, sagt
 * eine Meldung im Fenster.
 */
async function startSetupSession(done: Extract<SetupResult, { kind: 'done' }>): Promise<void> {
  emit('close')
  notices.showNotice(t.value.setup.dialog.done(done.created.length))
  try {
    // Am Ticket „Einrichtung prüfen“, wenn es dazugehört.
    await workflow.startSetupSession({
      prompt: done.initPrompt,
      name: t.value.setup.dialog.sessionName,
      ticket: done.ticket
    })
  } catch (error) {
    notices.showNotice(t.value.setup.dialog.sessionFailed(errorText(error)))
  }
}
</script>

<template>
  <WorkflowDialog
    class="setup-dialog"
    :title="t.setup.dialog.title"
    wide
    :busy="busy"
    @close="emit('close')"
    @submit="submit"
  >
    <div v-if="result?.kind === 'done'" class="outcome" role="status">
      <p>{{ t.setup.dialog.done(result.created.length) }}</p>
      <CreatedPaths :paths="result.created" />
    </div>
    <p v-else-if="configuredText" class="outcome" role="status">
      {{ configuredText }}
    </p>
    <p v-else-if="loadFailed" class="outcome error" role="alert">{{ t.setup.dialog.loadFailed }}</p>
    <template v-else>
      <p class="intro">{{ t.setup.dialog.intro(props.environmentName) }}</p>

      <div v-if="failure" class="outcome failed">
        <!-- Nur der Grund ist eine Meldung; die Liste danach liest man selbst. -->
        <p class="error" role="alert">{{ failureText }}</p>
        <p>{{ createdBefore }}</p>
        <CreatedPaths v-if="failure.created.length" :paths="failure.created" />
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
          <small id="setup-root-state" class="root-state" :class="{ error: !!problem }">{{ rootState }}</small>
        </div>
        <SetupLanguage :language="language" :disabled="busy" @choose="chooseLanguage" />
      </div>

      <section class="files" :aria-label="t.setup.dialog.files" :aria-busy="filesBusy">
        <p v-if="firstCheck" class="muted">{{ t.setup.dialog.checking }}</p>
        <!-- Während geprüft wird oder der Pfad nicht taugt, ist die Liste die des letzten tauglichen Plans: blass. -->
        <SetupPlanView v-else :groups="groups" :stale="stale" />
      </section>

      <p class="later">{{ t.setup.dialog.later }}</p>
    </template>

    <template #actions="{ keys }">
      <SetupActions
        v-model:start-session="startSession"
        :close-only="closeOnly"
        :busy="busy"
        :can-submit="canSubmit"
        :show-choice="!loadFailed"
        :keys="keys"
        @close="emit('close')"
      />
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

.muted {
  margin: 0;
  color: var(--muted);
}

.later {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>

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
import type { AgentProviderId } from '../../../../shared/agent-provider'
import { api } from '../../app/api'
import {
  canSubmit as canSubmitNow,
  closeOnly as closeOnlyNow,
  configuredNotice,
  configuredPlan,
  createdNote,
  failureOf,
  isFinished,
  planProblem,
  rootNote,
  runInput,
  setupFailureText,
  setupSessionStarts
} from '../../setup/setup-state'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { useSetupPlan } from '../../composables/use-setup-plan'
import { useSetupRun } from '../../composables/use-setup-run'
import { useNoticesStore } from '../../stores/notices'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import WorkflowDialog from '../workflow/WorkflowDialog.vue'
import CreatedPaths from './CreatedPaths.vue'
import { groupPlan, skillItems } from '../../setup/plan-groups'
import { providerAvailability, resolveInitialProvider } from '../../sessions/new-session-form'
import { useSettingsStore } from '../../stores/settings'
import { useSetupStore } from '../../stores/setup'
import { useStartupStore } from '../../stores/startup'
import SetupActions from './SetupActions.vue'
import SetupLanguage from './SetupLanguage.vue'
import SetupPlanView from './SetupPlanView.vue'
import SetupTicketsSkill from './SetupTicketsSkill.vue'

const props = defineProps<{ environmentName: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const notices = useNoticesStore()
const workflow = useWorkflowBoardStore()
const settings = useSettingsStore()
const startup = useStartupStore()
/** Nach dem Einrichten eine Einrichtungs-Session starten; vorbelegt. */
const startSession = ref(true)
const providerId = ref<AgentProviderId>(
  resolveInitialProvider({
    defaultProvider: settings.values.defaultProvider,
    providers: startup.providers,
    stateOf: (id) => providerAvailability(id, startup.providerState(id), startup.sessionBlock)
  })
)

const { busy, result, submit } = useSetupRun(
  {
    canSubmit: () => canSubmit.value,
    request: () => runInput(locked.value, root.value, language.value, ticketsSkill.value),
    reload: () => load(locked.value ? undefined : root.value),
    // Ohne bereiten gewählten Anbieter keine Einrichtungs-Session.
    startWanted: () =>
      setupSessionStarts(
        startSession.value,
        providerId.value,
        startup.providerState(providerId.value),
        startup.sessionBlock
      ),
    providerId: () => providerId.value
  },
  {
    run: (request) => useSetupStore().run(request),
    close: () => emit('close'),
    notice: (text) => notices.showNotice(text),
    startSession: (start) => workflow.startSetupSession(start)
  }
)
/**
 * Ticket-Ordner, Sprache der Dateien (setup-onboarding/05, vorbelegt mit der der App), der Haken für den
 * Standard-Skill (setup-onboarding/07, nicht vorbelegt) und der Plan dazu.
 */
const {
  root,
  language,
  ticketsSkill,
  plan,
  items,
  checking,
  loadFailed,
  locked,
  load,
  input,
  chooseLanguage,
  chooseTicketsSkill,
  dispose
} = useSetupPlan(currentLanguage(), {
  plan: (request) => api.setup.plan(request),
  setTimer: (run, ms) => {
    const id = setTimeout(run, ms)
    return () => clearTimeout(id)
  },
  busy: () => busy.value
})
onMounted(() => void load(undefined))
onBeforeUnmount(dispose)

const problem = computed(() => planProblem(plan.value))
const configured = computed(() => configuredPlan(plan.value))
const notice = computed(() => configuredNotice(plan.value, result.value))
const finished = computed(() => isFinished(result.value))
const failure = computed(() => failureOf(result.value))
const failureText = computed(() =>
  setupFailureText(failure.value, {
    dialog: t.value.setup.dialog,
    file: t.value.failures.file,
    skill: t.value.workflows.skillDialog.reasons
  })
)
const canSubmit = computed(() =>
  canSubmitNow({ plan: plan.value, checking: checking.value, busy: busy.value, result: result.value })
)

/** Was geschieht, nach Zweck geordnet; was schon da ist und bleibt, liegt eingeklappt darunter. */
const groups = computed(() => groupPlan(items.value))
const skillFolders = computed(() => skillItems(items.value))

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

      <SetupTicketsSkill :checked="ticketsSkill" :items="skillFolders" :disabled="busy" @choose="chooseTicketsSkill" />

      <p class="later">{{ t.setup.dialog.later }}</p>
    </template>

    <template #actions="{ keys }">
      <SetupActions
        v-model:start-session="startSession"
        v-model:provider-id="providerId"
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

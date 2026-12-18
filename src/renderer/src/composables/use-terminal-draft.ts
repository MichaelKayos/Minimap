import { computed, ref, onMounted, watch, type Ref } from 'vue'
import { DEFAULT_PROVIDER_ID } from '../../../shared/agent-provider'
import {
  efforts,
  models,
  type ClaudeDefaults,
  type FolderList,
  type NewSessionChoices
} from '../../../shared/new-session'
import type { ProviderOffer, ProviderTarget } from '../../../shared/sessions/provider-offer'
import { targets, sameTarget } from '../../../shared/provider-settings'
import { api } from '../app/api'
import { useMessages } from './use-i18n'
import { differsFromStandard, newSessionOptions } from '../sessions/new-session-options'
import {
  isProviderBlocked,
  optionSummary as summarize,
  providerAvailability,
  type NewSessionInput
} from '../sessions/new-session-form'
import { readableError, type ReadableError } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import { useEnvironmentStore } from '../stores/environment'
import { useNewSessionStore } from '../stores/new-session'
import { useStartupStore } from '../stores/startup'
import type { DialogPreset } from '../sessions/dialog-preset'

function applyProviderChoices(
  input: NewSessionInput,
  choices: NewSessionChoices,
  preferredModel: string | undefined
): void {
  if (input.providerId === 'gemini') {
    input.model = preferredModel && !models.some((model) => model === preferredModel) ? preferredModel : ''
    input.mode = choices.mode ?? ''
    input.permissionMode = ''
    return
  }
  input.model = models.find((model) => model === preferredModel) ?? ''
  input.permissionMode = choices.permissionMode ?? ''
  input.mode = ''
}

function applyAgentPreset(input: NewSessionInput, agent: NonNullable<DialogPreset['agent']>): void {
  if (input.providerId === 'claude') input.permissionMode = 'manual'
  if (agent.mode === 'configured' && agent.target.kind === 'terminal') {
    input.model = agent.model
    input.effort = efforts.find((effort) => effort === agent.effort) ?? ''
  }
}

export function useTerminalDraft(
  input: NewSessionInput,
  preset: DialogPreset | undefined,
  offer: Ref<ProviderOffer | undefined>,
  direct: Ref<boolean>,
  selected: Ref<ProviderTarget | undefined>,
  native: Ref<boolean>
) {
  const t = useMessages()
  const environmentName = ref('')
  const folders = ref<FolderList>()
  const defaults = ref<ClaudeDefaults>({})
  /** Erst mit den gemerkten Werten darf der Dialog starten. */
  const ready = ref(false)
  const failure = ref<ReadableError>()
  const environments = useEnvironmentStore()
  const startup = useStartupStore()
  /**
   * Mit Ticket-Vorgabe zählen Ticket und Auftrag: Anbieter, Modell, Aufwand und
   * Modus/Rechte stehen eingeklappt in einer Zeile, die sich aufklappen lässt (workflow-board/38).
   * Mit einem Prompt aus einer Vorlage ohne Ticket bleiben sie offen.
   */
  const optionsOpen = ref(!preset?.ticket || !!preset.agent)

  /** Werte für `claude` und `agy`, in jeder Sprache gleich; nur die Beschriftung folgt ihr. */
  const options = computed(() => {
    const all = newSessionOptions(t.value, defaults.value)
    if (!offer.value || !('value' in offer.value) || direct.value) return all
    const offeredModels = offer.value.value.options.models
    if (input.providerId === 'gemini')
      return {
        ...all,
        geminiModels: [...all.geminiModels, ...offeredModels.map(({ id }) => ({ value: id, label: id }))]
      }
    const model = offeredModels.find((item) => item.id === input.model)
    return {
      ...all,
      models: all.models.filter((item) => !item.value || offeredModels.some((offered) => offered.id === item.value)),
      efforts: all.efforts.filter((item) => !item.value || !model || model.efforts.includes(item.value))
    }
  })

  // Die Instanz im gemeinsamen Ziel bestimmt auch die Eingabe für den Session-Start.
  watch(
    selected,
    (target) => {
      if (!target || target.kind !== 'terminal') return
      const id = sameTarget(target, targets.gemini) ? 'gemini' : DEFAULT_PROVIDER_ID
      if (id === input.providerId) return
      input.providerId = id
      input.model = ''
      input.permissionMode = ''
      input.mode = ''
      input.effort = ''
      if (preset?.provider === id && preset.model) input.model = preset.model
      if (preset?.agent?.mode === 'configured' && sameTarget(target, preset.agent.target))
        applyAgentPreset(input, preset.agent)
    },
    { flush: 'sync', immediate: true }
  )

  // Die Einstellungen eines Projekts hängen am Startordner, der Effort auch am
  // Model. Erst wenn die gemerkte Wahl da ist, steht beides fest.
  watch(
    [ready, () => input.providerId, () => input.folder, () => input.model],
    async ([isReady, providerId, folder, model], _previous, onCleanup) => {
      if (!isReady || providerId !== 'claude') {
        defaults.value = {}
        return
      }
      let outdated = false
      onCleanup(() => (outdated = true))
      defaults.value = {}
      const claudeModel = models.find((item) => item === model)
      const found = await api.newSession.claudeDefaults({ folder, model: claudeModel }).catch((error: unknown) => {
        reportError('Claude-Einstellungen lesen', error)
        return {}
      })
      if (!outdated) defaults.value = found
    }
  )

  async function load(): Promise<void> {
    const [form, environment] = await Promise.all([api.newSession.form(), environments.load()])
    environmentName.value = environment?.name ?? ''
    input.folder = form.choices.folder
    applyProviderChoices(input, form.choices, preset?.model ?? form.choices.model)
    input.effort = form.choices.effort ?? ''
    if (preset?.agent) applyAgentPreset(input, preset.agent)
    ready.value = true
  }

  onMounted(() => {
    load().catch((error: unknown) => (failure.value = readableError(error)))
    api.newSession
      .folders()
      .then((list) => (folders.value = list))
      .catch((error: unknown) => (failure.value = readableError(error)))
  })

  /** Die eingeklappte Zeile: Anbieter und je Einstellung Name und Wahl. */
  const optionSummary = computed(() =>
    summarize(options.value, input, t.value.sessionDialogs.newSession.standardShort, {
      claude: t.value.providerSettings.claudeShort,
      gemini: t.value.providerSettings.gemini
    })
  )
  /** Die gewählte Berechtigung (Claude) bzw. der Modus (Gemini) mit Erklärung. */
  const pickedMode = computed(() =>
    options.value.permissionModes.find((option) => option.value === input.permissionMode)
  )
  const pickedGeminiMode = computed(() => options.value.geminiModes.find((option) => option.value === input.mode))
  /** Starten erst, wenn die Vorgaben gelesen sind und die Wahl zum Anbieter passt. */
  const invalidChoice = computed(() => {
    if (input.providerId === 'gemini') {
      return (
        !options.value.geminiModels.some((item) => item.value === input.model) ||
        !options.value.efforts.some((item) => item.value === input.effort) ||
        !options.value.geminiModes.some((item) => item.value === input.mode)
      )
    }
    return (
      !options.value.models.some((item) => item.value === input.model) ||
      !options.value.efforts.some((item) => item.value === input.effort)
    )
  })
  const bypass = computed(() => input.providerId === 'claude' && input.permissionMode === 'bypassPermissions')
  const selectedProviderState = computed(() =>
    providerAvailability(input.providerId, startup.providerState(input.providerId), startup.sessionBlock)
  )
  const selectedProviderBlocked = computed(() => isProviderBlocked(selectedProviderState.value))
  const providerStartHint = computed(() => {
    const state = selectedProviderState.value
    if (state === 'signed-out' || state === 'unavailable') {
      return t.value.sessionDialogs.newSession.providerHints[input.providerId][state]
    }
    return state === 'checking' ? t.value.sessionDialogs.newSession.providerStates.checking : undefined
  })

  /** Weicht die Wahl im Dialog vom Standard ab, lässt sie sich zurücksetzen (U10). */
  const changed = computed(() =>
    differsFromStandard({
      providerId: input.providerId,
      folder: input.folder,
      model: input.model || undefined,
      effort: input.effort || undefined,
      permissionMode: input.permissionMode || undefined,
      mode: input.mode || undefined
    })
  )

  /** Hinweis, Fehler, ungültige Wahl und „Zurücksetzen“ gelten nur für eine Session im Terminal. */
  const background = computed(() => !native.value && !direct.value)
  const startHint = computed(() => (background.value ? providerStartHint.value : undefined))
  const invalidTerminal = computed(() => background.value && invalidChoice.value)
  const terminalFailure = computed(() => (background.value ? failure.value : undefined))
  const showReset = computed(() => background.value && changed.value)

  /** Zurück auf „Standard“, auch für den Schnellstart: Die gemerkte Wahl ist vergessen. */
  async function reset(): Promise<void> {
    input.folder = ''
    input.model = ''
    input.effort = ''
    input.permissionMode = ''
    input.mode = ''
    await useNewSessionStore()
      .resetChoices()
      .catch((error: unknown) => (failure.value = readableError(error)))
  }

  return {
    options,
    folders,
    environmentName,
    ready,
    optionSummary,
    pickedMode,
    pickedGeminiMode,
    selectedProviderBlocked,
    invalidChoice,
    bypass,
    reset,
    background,
    startHint,
    invalidTerminal,
    terminalFailure,
    showReset,
    optionsOpen
  }
}

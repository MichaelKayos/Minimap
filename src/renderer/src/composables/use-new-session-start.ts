import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { Session } from '../../../shared/session'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { supportsStudioStart } from '../../../shared/studio/session-target'
import type { DialogPreset, SessionLink } from '../sessions/dialog-preset'
import { isStartBlocked, isStartShortcut, type NewSessionInput } from '../sessions/new-session-form'
import { confirmLabelOf, startMode, targetStatusOf, templateIncompatible } from '../sessions/new-session-target'
import { useMessages } from './use-i18n'
import { useNewSessionSubmit, type SubmitServices } from './use-new-session-submit'

/** Der Teil „Agent“ (`NewAgentOptions`), soweit Start und Sperre ihn brauchen. */
interface AgentPart {
  canStart: boolean
  accepted: boolean
  locked: boolean
  profile: unknown
  start: (name: string, prompt: string) => Promise<Session | undefined>
}

type Value<T> = MaybeRefOrGetter<T>

/** Die Wahl der Session-Art (`useSessionTarget`). */
interface StartTarget {
  /** Die gewählte Session-Art; ein Wechsel nimmt die Bestätigung zurück. */
  kind: Value<unknown>
  native: Value<boolean>
  direct: Value<boolean>
  available: Value<boolean>
  selected: Value<ProviderTarget | undefined>
  /** Der Zustand des Ziels unter der Wahl der Session-Art. */
  status: Value<string>
}

/** Was der Dialog weiß; Refs und Getter gehen beide. */
interface StartInputs {
  preset: DialogPreset | undefined
  input: NewSessionInput
  target: StartTarget
  /** Der Hinweis des Anbieters zum Start im Terminal. */
  startHint: Value<string | undefined>
  ready: Value<boolean>
  selectedProviderBlocked: Value<boolean>
  invalidChoice: Value<boolean>
  /** Direkt in einer Shell geht nur ohne Ticket, Worktree und Verknüpfung. */
  directLink: Value<boolean>
  /** Im Chat ist „Neuer Worktree“ gewählt: erst anlegen, dann starten. */
  chatBlocked: Value<boolean>
  moveTicket: Value<boolean>
  link: Value<SessionLink | undefined>
  agent: () => AgentPart | undefined
  settleFolder: () => boolean | undefined
  settleLink: () => boolean | undefined
  requestedWorktree: () => NewSessionRequest['worktree']
  /** Die Taste zu Enter für den Start (`shortcutsFor`). */
  modifier: 'metaKey' | 'ctrlKey'
}

/**
 * Ob und wie der Dialog „Neue Session“ startet (infrastructure/24). Passt das Ziel nicht zur Vorlage
 * oder kann das Studio nicht damit starten, gibt es weder Chat noch Start. Verlangt die Vorlage
 * einen Agenten, muss der Haken ihn bestätigen; ein Wechsel von Art, Anbieter, Modus oder Profil
 * nimmt die Bestätigung zurück, ebenso eine offene Bestätigung von `full` (cli-aufrufe/41). Den Start selbst übernimmt
 * `useNewSessionSubmit`.
 */
export function useNewSessionStart(inputs: StartInputs, services: SubmitServices) {
  const t = useMessages()
  const { input, preset } = inputs
  const requirement = preset?.agent
  const native = () => toValue(inputs.target.native)
  const direct = () => toValue(inputs.target.direct)
  const selected = () => toValue(inputs.target.selected)
  const confirmed = ref(false)
  watch(
    [() => toValue(inputs.target.kind), () => input.providerId, () => input.profile, () => inputs.agent()?.profile],
    () => {
      confirmed.value = false
      cancelFull()
    }
  )

  const studioBlocked = computed(() => !!preset?.prototype && !!selected() && !supportsStudioStart(selected()!))
  const incompatibleTemplate = computed(() =>
    templateIncompatible(requirement, selected(), {
      native: native(),
      direct: direct(),
      model: input.model,
      effort: input.effort
    })
  )
  const incompatible = computed(() => studioBlocked.value || incompatibleTemplate.value)
  const usable = () => toValue(inputs.target.available) && !incompatible.value
  /** Im Chat mit „Neuer Worktree“: Der Anbieter legt erst den Worktree an. */
  const provisionTarget = computed(() => (toValue(inputs.chatBlocked) && usable() ? selected() : undefined))
  const chat = computed(() => (native() && !toValue(inputs.chatBlocked) && usable() ? selected() : undefined))
  const confirmLabel = computed(() => confirmLabelOf(requirement, native(), t.value.providerSettings))
  /** Hat der Teil „Agent“ eine Session angenommen, öffnet der Knopf sie statt zu starten. */
  const startLabel = computed(() => {
    const labels = t.value.sessionDialogs.newSession
    return inputs.agent()?.accepted ? labels.native.openSession : labels.start
  })
  const targetStatus = computed(() =>
    assignmentFailed.value
      ? t.value.workflow.board.assignmentFailed
      : targetStatusOf(
          {
            studioBlocked: studioBlocked.value,
            startHint: toValue(inputs.startHint),
            status: toValue(inputs.target.status)
          },
          {
            unsupported: t.value.sessionDialogs.newSession.unsupportedStudio,
            alternative: t.value.sessionDialogs.newSession.native.alternative
          }
        )
  )

  const terminalBlocked = () =>
    !toValue(inputs.ready) || toValue(inputs.selectedProviderBlocked) || toValue(inputs.invalidChoice)
  const startBlocked = computed(() =>
    isStartBlocked({
      incompatible: incompatible.value,
      unconfirmed: !!requirement && !confirmed.value,
      mode: startMode({ native: native(), direct: direct() }),
      available: toValue(inputs.target.available),
      nativeBlocked: toValue(inputs.chatBlocked) || !inputs.agent()?.canStart,
      directBlocked: directPending.value || toValue(inputs.directLink),
      providerId: input.providerId,
      terminalBlocked: terminalBlocked()
    })
  )
  const { directPending, directFailed, submit, securing, assignmentFailed, fullPending, confirmFull, cancelFull } =
    useNewSessionSubmit(
      {
        preset,
        input,
        native,
        direct,
        selected,
        startBlocked: () => startBlocked.value,
        terminalReady: () => toValue(inputs.ready) && !toValue(inputs.selectedProviderBlocked),
        moveTicket: () => toValue(inputs.moveTicket),
        link: () => toValue(inputs.link),
        agent: inputs.agent,
        settleFolder: inputs.settleFolder,
        settleLink: inputs.settleLink,
        requestedWorktree: inputs.requestedWorktree
      },
      services
    )

  /** Strg+Enter (auf dem Mac Cmd+Enter) startet wie der Knopf. */
  function keydown(event: KeyboardEvent): void {
    const { matches, start } = isStartShortcut(event, inputs.modifier)
    if (!matches) return
    event.preventDefault()
    if (start) submit()
  }

  return {
    confirmed,
    confirmLabel,
    startLabel,
    templateIncompatible: incompatibleTemplate,
    provisionTarget,
    chat,
    targetStatus,
    startBlocked,
    directPending,
    securing,
    directFailed,
    submit,
    fullPending,
    confirmFull,
    cancelFull,
    keydown
  }
}

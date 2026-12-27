import { ref } from 'vue'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { Session } from '../../../shared/session'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import type { DialogPreset, SessionLink } from '../sessions/dialog-preset'
import { startRequest, ticketLinkFor, type NewSessionInput } from '../sessions/new-session-form'
import { confirmsStart } from '../sessions/new-session-options'
import { startMode } from '../sessions/new-session-target'
import type { DirectStart } from './use-direct-start'
import { createBusy } from './use-busy'
import { useFullConfirmation } from './use-full-confirmation'

/** Was der Dialog vom Teil „Agent“ (`NewAgentOptions`) braucht, um im Chat zu starten. */
interface AgentStart {
  canStart: boolean
  accepted: boolean
  start: (name: string, prompt: string) => Promise<Session | undefined>
}

interface SubmitInputs {
  preset: DialogPreset | undefined
  input: NewSessionInput
  native: () => boolean
  direct: () => boolean
  selected: () => ProviderTarget | undefined
  startBlocked: () => boolean
  /** Das Terminal kann starten: Optionen geladen, Anbieter nicht gesperrt. */
  terminalReady: () => boolean
  moveTicket: () => boolean
  link: () => SessionLink | undefined
  agent: () => AgentStart | undefined
  /** Übernimmt, was im Feld „Ordner“ getippt ist; `false` oder `undefined`: Es passt nichts. */
  settleFolder: () => boolean | undefined
  /** Übernimmt, was im Feld „Verknüpfen mit“ getippt ist; nur `false` hält den Start auf. */
  settleLink: () => boolean | undefined
  requestedWorktree: () => NewSessionRequest['worktree']
}

/** Was die Wege nach draußen tun; der Dialog reicht Stores und `emit` herein. */
export interface SubmitServices {
  beginAssignment?: (path: string) => Promise<boolean>
  launchDirect: (
    target: ProviderTarget,
    input: { prompt: string; name?: string; folder?: string }
  ) => Promise<DirectStart>
  remember: (target: ProviderTarget) => void
  showAgent: (session: Session, ticket?: SessionLink) => void
  start: (request: NewSessionRequest, ticket?: SessionLink) => void
  close: () => void
}

/**
 * „Starten“ im Dialog „Neue Session“ (infrastructure/24), auf drei Wegen: im Chat über den Teil
 * „Agent“, direkt in einer Shell (`launchDirect`; scheitert es, bleibt der Dialog mit Hinweis
 * am Ordner offen, `directFailure`) oder im Terminal (`start` an das Raster). Gesperrt
 * (`startBlocked`) tut er nichts. Die Zuordnung zum Ticket gilt wie beim Öffnen gewählt, auch
 * wenn der Chat danach erst die Übersicht neu lädt. Ein Start im Terminal mit `full` wartet bei jedem Start auf
 * „Bestätigen“ (`fullPending`, `confirmFull`, cli-aufrufe/41); bis dahin und nach „Abbrechen“ startet nichts.
 */
export function useNewSessionSubmit(inputs: SubmitInputs, services: SubmitServices) {
  const { input } = inputs
  const directFailure = ref<Extract<DirectStart, { reason: unknown }>['reason']>()
  /** „Bestätigen“: prüft wie „Starten“ und startet mit genau dieser Wahl. */
  const full = useFullConfirmation((_: true) => {
    if (!blocked() && mode() === 'terminal') startTerminal(true)
  })
  const assignmentFailed = ref(false)
  const { busy: securing, run: secure } = createBusy()
  const { busy: directPending, run } = createBusy()
  let agentTicket: SessionLink | undefined
  const ticketLink = () => ticketLinkFor(inputs.preset, inputs.moveTicket(), inputs.link())

  async function startAgent(): Promise<void> {
    const agent = inputs.agent()
    if (!agent || !agent.canStart || inputs.settleLink() === false) return
    if (!agent.accepted) {
      assignmentFailed.value = false
      agentTicket = ticketLink()
      if (agentTicket && 'path' in agentTicket && services.beginAssignment) {
        const path = agentTicket.path
        const saved = await secure(() => services.beginAssignment!(path))
        if (!saved) assignmentFailed.value = true
        if (!saved || inputs.agent() !== agent) return
      }
    }
    const started = await agent.start(input.name, input.prompt)
    const target = inputs.selected()
    if (started && inputs.agent() && target) {
      services.remember(target)
      services.showAgent(started, agentTicket)
    }
  }

  async function startDirect(): Promise<void> {
    const target = inputs.selected()
    if (!target || !inputs.settleFolder()) return
    directFailure.value = undefined
    const started = await run(async () => {
      try {
        return await services.launchDirect(target, {
          name: input.name,
          prompt: input.prompt,
          ...(input.folder && { folder: input.folder })
        })
      } catch {
        return { reason: 'unavailable' } as const
      }
    })
    // Ohne Ergebnis lief schon ein Start.
    if (!started) return
    if ('reason' in started) directFailure.value = started.reason
    else services.close()
  }

  function startTerminal(confirmed: boolean): void {
    if (!inputs.terminalReady() || !inputs.settleFolder() || inputs.settleLink() === false) return
    const worktree = inputs.requestedWorktree()
    const request = { ...startRequest(input), ...(worktree && { worktree }) }
    if (!full.ask(!confirmed && confirmsStart(request) ? true : undefined)) services.start(request, ticketLink())
  }

  const blocked = () => securing.value || inputs.startBlocked()
  const mode = () => startMode({ native: inputs.native(), direct: inputs.direct() })

  function submit(): void {
    if (blocked() || full.pending.value) return
    const way = mode()
    if (way === 'direct') return void startDirect()
    if (way === 'native') return void startAgent()
    startTerminal(false)
  }

  return {
    directPending,
    directFailure,
    submit,
    securing,
    assignmentFailed,
    fullPending: full.pending,
    confirmFull: full.confirm,
    cancelFull: full.cancel
  }
}

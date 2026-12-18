import type { AgentProviderId } from '../../../shared/agent-provider'
import type { SessionId } from '../../../shared/brands'
import type { ExtensionTarget } from '../../../shared/extension-tools/tools'
import { models, type NewSessionChoices, type NewSessionRequest, type SessionModel } from '../../../shared/new-session'
import type { ProviderTarget } from '../../../shared/sessions/provider-offer'
import type { TemplateAgent } from '../../../shared/workflow/template-agent'
import type { SessionTemplate } from '../../../shared/workflow/templates'
import type { Feature } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { anyLinkable } from '../workflow/link-ticket'
import { NO_WORKTREE } from './worktree-choice'

/** Welches Ticket eine neue Session bekommt und in welche Spalte es dabei wechselt. */
export interface TicketLink {
  path: string
  stage?: string | undefined
}

/** Das Feature, an das eine neue Session selbst kommt (sessions/54): seine ID. */
interface FeatureLink {
  feature: string
}

/** Womit eine neue Session nach dem Start verknüpft wird: ein Ticket oder ein Feature. */
export type SessionLink = TicketLink | FeatureLink

export const isFeatureLink = (link: SessionLink): link is FeatureLink => 'feature' in link

/**
 * Womit der Dialog „Neue Session“ beginnt: für ein Ticket, oder nur mit einem
 * Prompt aus einer Vorlage ohne Feature (session-templates/07 und 08).
 */
export interface DialogPreset {
  merge?: boolean
  agent?: TemplateAgent | undefined
  target?: ProviderTarget | undefined
  templateTarget?: ProviderTarget | undefined
  provider?: AgentProviderId | undefined
  model?: SessionModel | undefined
  name: string
  prompt: string
  ticket?: {
    path: string
    /** „#03“ */
    label: string
    /** Die Zielspalte aus der Konfiguration, falls das Ticket dorthin kann. */
    moveTo?: { id: string; title: string } | undefined
    defaultMove: boolean
    alreadyLinked: boolean
    /** Was die Session tut (`sessionPhase`): Name des Starts („Triagieren“) und ein Satz dazu. */
    phase?: { action: string; explain: string } | undefined
  }
  /**
   * Ohne Ticket-Block verknüpfen: mit einem Ticket, wie der Start aus „Neues
   * Feature“ (session-templates/11), oder mit einem Feature, wie „Neue Session“
   * im Board (sessions/54).
   */
  link?: SessionLink | undefined
  /** Das Feature (Ordnername), an dem die Session startet: Besitzer eines neuen Worktrees (worktree-management/05). */
  feature?: string | undefined
  /** Der vorhandene Worktree, in dem die Session startet: aus seiner Ansicht (worktree-management/09, Q28). */
  worktree?: string | undefined
  /** Der Prototyp, dem die Session nach dem Start zugeordnet wird (design-studio/08, Q8). */
  prototype?: string | undefined
  /** Die Zuordnung beim Öffnen, auch wenn ein anderes Fenster sie während des Starts ändert. */
  expectedSession?: SessionId | null
  createPrototype?: true
  /**
   * Die Vorlage „Neue Erweiterung“ (erweiterungen/13, Q25): Die Session baut diese Erweiterung und bekommt dafür den
   * Werkzeugsatz „extensions“. Nie zusammen mit `prototype`.
   */
  extension?: ExtensionTarget | undefined
}
type PresetTicket = NonNullable<DialogPreset['ticket']>

/**
 * Ticket und Verknüpfung im Dialog „Neue Session“ zu Beginn (infrastructure/27): Mit Ticket-Vorgabe kann
 * das Ticket beim Start in die Zielspalte wechseln. Ohne sie steht die Verknüpfung aus dem Board
 * eines Features schon da (sessions/60).
 */
export function ticketDefaults(preset: DialogPreset | undefined): {
  ticket: PresetTicket | undefined
  moveTicket: boolean
  link: SessionLink | undefined
} {
  const ticket = preset?.ticket
  return { ticket, moveTicket: ticket?.defaultMove ?? false, link: ticket ? undefined : preset?.link }
}

/** Mit Ticket-Vorgabe steht die Phase unter dem Titel. */
export function ticketSubtitle(ticket: PresetTicket | undefined): string | undefined {
  return ticket?.phase ? m().workflow.start.subtitle(ticket.phase.action, ticket.label) : undefined
}

/** „Verknüpfen mit“ nur ohne Ticket-Vorgabe und solange ein Ticket oder Feature offen ist (sessions/60). */
export function showsLinkField(
  ticket: PresetTicket | undefined,
  features: readonly Pick<Feature, 'sunset'>[]
): boolean {
  return !ticket && anyLinkable(features)
}

/** Direkt in einer Shell geht nur ohne Ticket, Worktree und Verknüpfung. */
export function blocksDirect(
  ticket: PresetTicket | undefined,
  worktreeChoice: string,
  link: SessionLink | undefined
): boolean {
  return !!(ticket || worktreeChoice !== NO_WORKTREE || link)
}

/**
 * Wendet Anbieter- und Modell-Vorgaben (z. B. aus einer Vorlage oder dem Einrichtungsdialog)
 * auf die gemerkte Wahl an und entfernt dabei ein zum Zielanbieter inkompatibles Modell.
 */
export function applyProviderOverrides(
  choices: NewSessionChoices,
  overrides: { providerId?: AgentProviderId | undefined; model?: SessionModel | undefined }
): NewSessionChoices {
  if (overrides.providerId === undefined && overrides.model === undefined) return choices
  const providerId = overrides.providerId ?? choices.providerId
  const preferredModel = overrides.model ?? choices.model
  if (providerId === 'gemini') {
    const model = preferredModel && !models.some((item) => item === preferredModel) ? preferredModel : undefined
    const { permissionMode: _ignoredPermission, model: _ignoredModel, ...rest } = choices
    return { ...rest, providerId, ...(model !== undefined && { model }) }
  }
  const model = preferredModel && models.some((item) => item === preferredModel) ? preferredModel : undefined
  const { mode: _ignoredMode, model: _ignoredModel, ...rest } = choices
  return {
    ...rest,
    ...(providerId !== undefined && { providerId }),
    ...(model !== undefined && { model })
  }
}

export function templatePreset(
  source: Pick<SessionTemplate, 'agent' | 'provider' | 'model'> | undefined
): Pick<DialogPreset, 'agent' | 'templateTarget' | 'provider' | 'model'> {
  if (!source) return {}
  const { agent, provider, model } = source
  return {
    ...(agent ? { agent, ...(agent.mode !== 'portable' && { templateTarget: agent.target }) } : {}),
    ...(provider === undefined ? {} : { provider }),
    ...(model === undefined ? {} : { model })
  }
}

/** Woran die Session im Dialog hängt, für den Schalter „Worktree“ (worktree-management/05). */
export function presetSubject(preset: DialogPreset | undefined): { ticket?: string; feature?: string } {
  const ticket = preset?.ticket?.path
  const linked = preset?.link && isFeatureLink(preset.link) ? preset.link.feature : undefined
  const feature = preset?.feature ?? linked
  return {
    ...(ticket !== undefined && { ticket }),
    ...(feature !== undefined && { feature })
  }
}

/** Bleibt bei der Rückfrage und bei neuen Versuchen erhalten, auch wenn der Prompt sich ändert. */
export interface StudioLaunch {
  id: string
  prototype: string
  expected: SessionId | null
  create: boolean
}

export type LaunchRequest = NewSessionRequest & { studioLaunch?: StudioLaunch }

export function dialogRequest(request: NewSessionRequest, preset?: DialogPreset): LaunchRequest {
  if (preset?.extension && !preset.prototype) return { ...request, extension: preset.extension }
  if (!preset?.prototype) return request
  const studioLaunch = {
    id: crypto.randomUUID(),
    prototype: preset.prototype,
    expected: preset.expectedSession ?? null,
    create: !!preset.createPrototype
  }
  return { ...request, studio: true, studioLaunch }
}

/** Nur der Werkzeugwunsch geht über IPC. Die Zuordnung gehört diesem Fenster. */
export function terminalRequest(request: LaunchRequest | undefined): NewSessionRequest | undefined {
  if (!request?.studioLaunch) return request
  const { studioLaunch: _launch, ...rest } = request
  return rest
}

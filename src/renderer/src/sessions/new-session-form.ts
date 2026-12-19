import {
  DEFAULT_PROVIDER_ID,
  type AgentProviderId,
  type GeminiMode,
  type ProviderCheckEntry,
  type ProviderCheckState
} from '../../../shared/agent-provider'
import type { Effort, Model, PermissionMode, SessionModel } from '../../../shared/new-session'
import type { LaunchRequest, DialogPreset, SessionLink } from './dialog-preset'

/** Die Eingaben des Dialogs; `''` steht in jeder Auswahl für „Standard“. */
export interface NewSessionInput {
  providerId: AgentProviderId
  folder: string
  model: SessionModel | ''
  effort: Effort | ''
  permissionMode: PermissionMode | ''
  mode: GeminiMode | ''
  name: string
  prompt: string
  /** Arbeitsstand-Zugang über lokales MCP, nur für diesen Start einer Claude-Terminal-Session (Ticket 69). */
  workContexts?: boolean | undefined
}

/** Anfangswerte des Dialogs „Neue Session“; `''` steht in jeder Auswahl für „Standard“. */
export function emptyNewSessionInput(preset?: Pick<DialogPreset, 'name' | 'prompt'>): NewSessionInput {
  return {
    providerId: DEFAULT_PROVIDER_ID,
    folder: '',
    model: '',
    effort: '',
    permissionMode: '',
    mode: '',
    name: preset?.name ?? '',
    prompt: preset?.prompt ?? ''
  }
}

/** Eine Einstellung der eingeklappten Zeile: welche, und der Name der Wahl. */
interface OptionSummaryItem {
  key: 'provider' | 'model' | 'effort' | 'permissionMode' | 'mode'
  value: string
}

/** Effektiver Verfügbarkeitsstatus eines Anbieters, inkl. Rückfall auf die bisherige Claude-Prüfung. */
export function providerAvailability(
  id: AgentProviderId,
  state: ProviderCheckState | undefined,
  legacyBlock: 'claudePending' | 'claudeUnavailable' | undefined
): ProviderCheckState | undefined {
  if (state) return state
  if (id === DEFAULT_PROVIDER_ID && legacyBlock) {
    return legacyBlock === 'claudePending' ? 'checking' : 'unavailable'
  }
  return undefined
}

/** Ein Anbieter blockiert den Start nur, wenn er ausdrücklich nicht bereit ist. */
export function isProviderBlocked(state: ProviderCheckState | undefined): boolean {
  return state === 'checking' || state === 'signed-out' || state === 'unavailable'
}

/**
 * Wählt den anfänglichen Anbieter im Dialog „Neue Session“ (gemini-integration/06):
 * 1. `presetProvider`, falls gesetzt und verfügbar (oder Status noch unbekannt),
 * 2. `defaultProvider` aus den App-Einstellungen, falls verfügbar (oder Status noch unbekannt),
 * 3. erster verfügbarer Anbieter (`state === 'ready'`), sonst `DEFAULT_PROVIDER_ID`.
 */
export function resolveInitialProvider(options: {
  presetProvider?: AgentProviderId | undefined
  defaultProvider: AgentProviderId
  providers: readonly ProviderCheckEntry[]
  stateOf: (id: AgentProviderId) => ProviderCheckState | undefined
}): AgentProviderId {
  const usable = (id: AgentProviderId): boolean => {
    const state = options.stateOf(id)
    return state === undefined || state === 'ready'
  }
  if (options.presetProvider && usable(options.presetProvider)) return options.presetProvider
  if (usable(options.defaultProvider)) return options.defaultProvider
  return options.providers.find((entry) => entry.state === 'ready')?.id ?? DEFAULT_PROVIDER_ID
}

/** Die eingeklappte Zeile: Anbieter und je Einstellung der Name der Wahl, ohne Wahl „Standard“. */
export function optionSummary(
  options: {
    models: { value: Model | ''; label: string }[]
    geminiModels: { value: SessionModel | ''; label: string }[]
    efforts: { value: Effort | ''; label: string }[]
    permissionModes: { value: PermissionMode | ''; label: string }[]
    geminiModes: { value: GeminiMode | ''; label: string }[]
  },
  input: Pick<NewSessionInput, 'providerId' | 'model' | 'effort' | 'permissionMode' | 'mode'>,
  standardShort: string,
  providerLabels: Record<AgentProviderId, string>
): OptionSummaryItem[] {
  const name = (list: readonly { value: string; label: string }[], value: string): string =>
    value ? (list.find((option) => option.value === value)?.label ?? value) : standardShort
  const provider: OptionSummaryItem = { key: 'provider', value: providerLabels[input.providerId] }
  if (input.providerId === 'gemini') {
    return [
      provider,
      { key: 'model', value: name(options.geminiModels, input.model) },
      { key: 'mode', value: name(options.geminiModes, input.mode) },
      { key: 'effort', value: name(options.efforts, input.effort) }
    ]
  }
  return [
    provider,
    { key: 'model', value: name(options.models, input.model) },
    { key: 'effort', value: name(options.efforts, input.effort) },
    { key: 'permissionMode', value: name(options.permissionModes, input.permissionMode) }
  ]
}

/** Der Start: leere Wahl heißt „nicht gesetzt“ (`undefined`). */
export function startRequest(input: NewSessionInput): LaunchRequest {
  if (input.providerId === 'gemini') {
    return {
      providerId: 'gemini',
      folder: input.folder,
      model: input.model || undefined,
      effort: input.effort || undefined,
      mode: input.mode || undefined,
      name: input.name,
      prompt: input.prompt
    }
  }
  return {
    providerId: 'claude',
    folder: input.folder,
    model: input.model || undefined,
    effort: input.effort || undefined,
    permissionMode: input.permissionMode || undefined,
    name: input.name,
    prompt: input.prompt,
    ...(input.workContexts && { workContexts: true as const })
  }
}

/**
 * Nach einem gescheiterten Start, der seinen Worktree schon angelegt hatte:
 * Ein neuer Versuch (auch im Terminal zur Bestätigung) startet in diesem
 * Worktree, statt einen zweiten anzulegen (worktree-management/04).
 */
export function retryRequest(
  request: LaunchRequest | undefined,
  result: { ok: boolean; worktree?: string | undefined }
): LaunchRequest | undefined {
  if (result.ok || !request || result.worktree === undefined) return request
  return { ...request, worktree: { kind: 'existing', path: result.worktree } }
}

/**
 * Der Start im vorhandenen Worktree der Anfrage, mit (`setup`: „Ausführen“)
 * oder ohne zugelassene Befehle der Vorbereitung (Q34). Nur für eine Anfrage,
 * die schon im Worktree startet (`retryRequest`); sonst bleibt sie, wie sie ist.
 */
export function withSetup(request: LaunchRequest | undefined, setup: string[] | undefined): LaunchRequest | undefined {
  if (request?.worktree?.kind !== 'existing') return request
  const { path } = request.worktree
  return { ...request, worktree: setup === undefined ? { kind: 'existing', path } : { kind: 'existing', path, setup } }
}

/**
 * Mit welchem Ticket oder Feature die neue Session verknüpft wird, und ob ein
 * Ticket dabei die Spalte wechselt. Ohne Ticket-Vorgabe gilt die Wahl im Feld
 * „Verknüpfen mit“ (`picked`, sessions/60), die mit `preset.link` beginnt.
 */
export function ticketLinkFor(
  preset: DialogPreset | undefined,
  moveTicket: boolean,
  picked: SessionLink | undefined
): SessionLink | undefined {
  if (preset?.ticket) return { path: preset.ticket.path, stage: moveTicket ? preset.ticket.moveTo?.id : undefined }
  return picked
}

/** Strg+Enter (auf dem Mac Cmd+Enter) startet, einmal je Druck und nicht mitten in einer Texteingabe per IME. */
export function isStartShortcut(
  event: { key: string; repeat: boolean; isComposing: boolean } & Partial<Record<'metaKey' | 'ctrlKey', boolean>>,
  modifier: 'metaKey' | 'ctrlKey'
): { matches: boolean; start: boolean } {
  const matches = event.key === 'Enter' && !!event[modifier]
  return { matches, start: matches && !event.repeat && !event.isComposing }
}

/** Ob der Start-Knopf im Dialog „Neue Session“ aktuell gesperrt ist. */
export function isStartBlocked(state: {
  incompatible: boolean
  unconfirmed: boolean
  mode: 'native' | 'direct' | 'terminal'
  available: boolean
  nativeBlocked: boolean
  directBlocked: boolean
  providerId: AgentProviderId
  terminalBlocked: boolean
}): boolean {
  if (state.incompatible || state.unconfirmed) return true
  if (state.mode === 'native') return !state.available || state.nativeBlocked
  if (state.mode === 'direct') return !state.available || state.directBlocked
  return !state.available || state.terminalBlocked
}

import { sessionRank, unknownRank, type Session, type SessionStatus } from '../../../shared/session'
import type { Messages } from '../../../shared/i18n'
import { isClaudeInstance, providerOfInstance } from '../../../shared/accounts/instance'
import { targets } from '../../../shared/provider-settings'

type Identity = Pick<Session, 'kind' | 'status' | 'providerId' | 'account' | 'accountNumber'>
/** Was sagt, zu welchem Konto eine Session gehört. */
export type AccountOwner = Pick<Session, 'kind' | 'providerId' | 'account'>
/** Je Instanz der Name, der dafür steht (`names` im Store `accounts`); was fehlt, hat keinen. */
export type AccountNames = ReadonlyMap<string, string>
type Labels = Messages['providerSettings']
export type Grouping = 'default' | 'provider' | 'kind' | 'status'
/** Ein Status im Filter; `unknown` für Sessions ohne Status (nur in den Auswahlfeldern der Seiten). */
export type StatusChoice = SessionStatus | 'unknown'
export interface Selection {
  provider?: string
  kind?: 'terminal' | 'native' | ''
  /** Instanz eines Kontos mit Namen, sonst die Kontonummer; `-1` für Sessions ohne beides, `0` für alle. */
  account?: number | string
  /** Die gewählten Status; keiner gewählt heißt alle (app-rahmen/72). */
  status?: readonly StatusChoice[]
}

export function providerOf(item: Pick<Session, 'kind' | 'providerId'>) {
  return item.providerId ?? (item.kind === 'native' ? targets.chat.instanceId : targets.background.instanceId)
}
/** Der Anbieter für Filter und Gruppen: Alle Konten von Claude Code zählen als einer. */
export const providerGroupOf = (item: Identity): string => providerOfInstance(providerOf(item))
/** Die Instanz des Kontos einer Session; das erste Konto heißt wie sein Anbieter. Nur zum Nachschlagen, nie zum Anzeigen. */
export const accountOf = (item: AccountOwner): string => item.account ?? providerOf(item)
/** Unter welchem Eintrag der Filter „Konto“ eine Session führt (`Selection.account`). */
export function accountChoice(item: Identity, names: AccountNames): number | string {
  const id = accountOf(item)
  return names.has(id) ? id : (item.accountNumber ?? -1)
}
export function providerName(id: string, words: Labels) {
  if (isClaudeInstance(id)) return words.claude
  if (id === 'gemini') return words.gemini
  if (id === targets.chat.instanceId) return words.codex
  if (id === targets.ollama.instanceId) return words.ollama
  return id
}

/** Kurzer Anzeigename für Badges, Segment-Auswahl und Baum-Tooltips („Claude“ / „Gemini“). */
export function providerShortName(id: string, words: Labels): string {
  if (isClaudeInstance(id)) return words.claudeShort
  if (id === 'gemini') return words.gemini
  if (id === targets.chat.instanceId) return words.codex
  if (id === targets.ollama.instanceId) return words.ollama
  return id
}

/** Kompaktes Symbol und neutraler Ton für das Anbieter-Icon in Baum, Raster und Details. */
export function providerIcon(id: string): { glyph: string; tone: 'claude' | 'gemini' | 'other' } {
  if (isClaudeInstance(id)) return { glyph: 'C', tone: 'claude' }
  if (id === 'gemini') return { glyph: '✦', tone: 'gemini' }
  // Neutral statt des Ollama-Logos (G9).
  if (id === targets.ollama.instanceId) return { glyph: '◎', tone: 'other' }
  const short = id.trim().slice(0, 2)
  const glyph = short ? short[0]!.toUpperCase() + short.slice(1) : '?'
  return { glyph, tone: 'other' }
}
/** Anbieter und Art; mit `account` steht der Kontoname dazwischen (`nameOf` im Store `accounts`). */
export function providerLabel(item: Identity, words: Labels, account?: string) {
  const provider = providerName(providerOf(item), words)
  return [provider, ...(account ? [account] : []), words[item.kind ?? 'terminal']].join(' · ')
}
export function matchesSession(item: Identity, filter: Selection, names: AccountNames = new Map()) {
  if (filter.provider && providerGroupOf(item) !== filter.provider) return false
  if (filter.kind && (item.kind ?? 'terminal') !== filter.kind) return false
  if (filter.account && accountChoice(item, names) !== filter.account) return false
  return !filter.status?.length || filter.status.includes(item.status ?? 'unknown')
}
export function matchesShell(item: { agent?: string; state: 'open' | 'ended' }, filter: Selection) {
  if (filter.provider && filter.provider !== item.agent) return false
  if (filter.kind === 'native' || (filter.account && filter.account !== -1)) return false
  return !filter.status?.length || (item.state === 'ended' && filter.status.includes('ended'))
}
export function sortedSessions<T>(rows: T[], group: Grouping, item: (row: T) => Identity) {
  if (group === 'default') return rows
  function rank(entry: Identity) {
    if (group === 'status') return entry.status ? sessionRank[entry.status] : unknownRank
    return group === 'provider' ? providerGroupOf(entry) : (entry.kind ?? 'terminal')
  }
  return [...rows].sort((a, b) => {
    const left = rank(item(a)),
      right = rank(item(b))
    return left === right ? 0 : left < right ? -1 : 1
  })
}

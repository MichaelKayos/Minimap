import { sessionRank, unknownRank, type Session, type SessionStatus } from '../../../shared/session'
import type { Messages } from '../../../shared/i18n'
import { targets } from '../../../shared/provider-settings'

type Identity = Pick<Session, 'kind' | 'status' | 'providerId' | 'accountNumber'>
type Labels = Messages['providerSettings']
export type Grouping = 'default' | 'provider' | 'kind' | 'status'
/** Ein Status im Filter; `unknown` für Sessions ohne Status (nur in den Auswahlfeldern der Seiten). */
export type StatusChoice = SessionStatus | 'unknown'
export interface Selection {
  provider?: string
  kind?: 'terminal' | 'native' | ''
  /** Kontonummer; `-1` für Sessions ohne Nummer, `0` für alle. */
  account?: number
  /** Die gewählten Status; keiner gewählt heißt alle (app-rahmen/72). */
  status?: readonly StatusChoice[]
}

export function providerOf(item: Identity) {
  return item.providerId ?? (item.kind === 'native' ? targets.chat.instanceId : targets.background.instanceId)
}
export function providerName(id: string, words: Labels) {
  if (id === targets.background.instanceId) return words.claude
  if (id === 'gemini') return words.gemini
  if (id === targets.chat.instanceId) return words.codex
  if (id === targets.ollama.instanceId) return words.ollama
  return id
}

/** Kurzer Anzeigename für Badges, Segment-Auswahl und Baum-Tooltips („Claude“ / „Gemini“). */
export function providerShortName(id: string, words: Labels): string {
  if (id === targets.background.instanceId) return words.claudeShort
  if (id === 'gemini') return words.gemini
  if (id === targets.chat.instanceId) return words.codex
  if (id === targets.ollama.instanceId) return words.ollama
  return id
}

/** Kompaktes Symbol und neutraler Ton für das Anbieter-Icon in Baum, Raster und Details. */
export function providerIcon(id: string): { glyph: string; tone: 'claude' | 'gemini' | 'other' } {
  if (id === targets.background.instanceId) return { glyph: 'C', tone: 'claude' }
  if (id === 'gemini') return { glyph: '✦', tone: 'gemini' }
  // Neutral statt des Ollama-Logos (G9).
  if (id === targets.ollama.instanceId) return { glyph: '◎', tone: 'other' }
  const short = id.trim().slice(0, 2)
  const glyph = short ? short[0]!.toUpperCase() + short.slice(1) : '?'
  return { glyph, tone: 'other' }
}
export function providerLabel(item: Identity, words: Labels) {
  return [providerName(providerOf(item), words), words[item.kind ?? 'terminal']].join(' · ')
}
export function matchesSession(item: Identity, filter: Selection) {
  if (filter.provider && providerOf(item) !== filter.provider) return false
  if (filter.kind && (item.kind ?? 'terminal') !== filter.kind) return false
  if (filter.account && (item.accountNumber ?? -1) !== filter.account) return false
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
    return group === 'provider' ? providerOf(entry) : (entry.kind ?? 'terminal')
  }
  return [...rows].sort((a, b) => {
    const left = rank(item(a)),
      right = rank(item(b))
    return left === right ? 0 : left < right ? -1 : 1
  })
}

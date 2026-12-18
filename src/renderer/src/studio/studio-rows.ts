/**
 * Was der Reiter „Studio“ je Prototyp zeigt (Q17): Name, Quelle, Session mit
 * Statuswort und die Zahl offener Rückmeldungen; dazu, wie eine neue Session
 * für einen Prototyp vorbelegt wird und welche Session „Session zuordnen …“
 * vorschlägt (Q8: die Session des Bereichs aus `sessions:`).
 */
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session, type SessionStatus } from '../../../shared/session'
import { areaOfSource } from '../../../shared/studio/clickdummy'
import type { StudioEntry } from '../../../shared/studio/model'
import { sourceUrl, type PrototypeSource } from '../../../shared/studio/source'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../sessions/status'

export interface StudioRow {
  id: string
  name: string
  /** Pfad oder Adresse; ohne Quelle das Wort dafür. */
  source: string
  /** Die zugeordnete Session, wie der Session-Baum sie nennt; ohne das Wort dafür. */
  session: string
  status?: SessionStatus | undefined
  statusWord?: string | undefined
  /** „2 offen“, leer ohne offene Rückmeldungen. */
  openNotes: string
  /** Mit neuerer Version gespeichert: nur lesen. */
  readOnly: boolean
  hasSession: boolean
}

/** Die Quelle als Text: Pfad, Adresse oder „ohne Quelle“. */
function sourceText(source: PrototypeSource | null): string {
  if (!source) return m().studio.noSource
  return source.kind === 'file' ? source.path : sourceUrl(source)
}

export function studioRow(entry: StudioEntry, sessions: readonly Session[]): StudioRow {
  const words = m().studio
  // Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter.
  const session = entry.session && sessionByAnyId([...sessions], entry.session)
  const readOnly = entry.kind === 'newer'
  return {
    id: entry.id,
    name: entry.name ?? entry.id,
    source: readOnly ? words.newer : sourceText(entry.source),
    session: session ? titleOf(session) : words.noSession,
    status: session ? session.status : undefined,
    statusWord: session ? sessionStatusWord(session.status) : undefined,
    openNotes: entry.openNotes ? words.openNotes(entry.openNotes) : '',
    readOnly,
    hasSession: !!session
  }
}

/** Name und Startauftrag einer neuen Session für einen Prototyp. */
export function sessionPresetFor(entry: Extract<StudioEntry, { kind: 'editable' }>): { name: string; prompt: string } {
  return { name: entry.name, prompt: m().studio.start.prompt(entry.name, sourceText(entry.source)) }
}

/**
 * Welche Session „Session zuordnen …“ vorschlägt: die zugeordnete; sonst eine
 * am Feature des Bereichs (`sessions:` in `spec.md`), sonst die zuletzt aktive
 * an einem seiner Tickets. Nur Sessions, die es in der Liste gibt.
 */
export function suggestedSession(
  entry: StudioEntry,
  sessions: readonly Session[],
  features: readonly Pick<Feature, 'id' | 'sessions'>[],
  tickets: readonly Pick<Ticket, 'feature' | 'sessions'>[]
): SessionId | undefined {
  const known = new Map(sessions.map((session) => [session.id, session]))
  if (entry.session && known.has(entry.session)) return entry.session
  const area = entry.kind === 'editable' ? areaOfSource(entry.source) : undefined
  if (!area) return undefined
  const feature = features.find(({ id }) => id === area)?.sessions.find((id) => known.has(id))
  if (feature) return feature
  const candidates = tickets
    .filter((ticket) => ticket.feature === area)
    .flatMap((ticket) => ticket.sessions.flatMap((id) => known.get(id) ?? []))
  return candidates.sort((a, b) => b.lastActivity - a.lastActivity)[0]?.id
}

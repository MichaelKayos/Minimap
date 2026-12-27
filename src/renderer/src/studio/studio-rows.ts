/**
 * Was der Reiter „Studio“ je Prototyp zeigt (Q17): Name, Quelle, Session mit
 * Statuswort und die Zahl offener Rückmeldungen; dazu, wie eine neue Session
 * für einen Prototyp vorbelegt wird und welche Session „Session zuordnen …“
 * vorschlägt (Q8: die Session des Bereichs aus `sessions:`).
 */
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session, type SessionStatus } from '../../../shared/session'
import { areaOfSource } from '../../../shared/studio/clickdummy'
import type { DesignSystemsSnapshot } from '../../../shared/studio/design-systems-model'
import { designSystemRelation, isDesignSystemRecord } from '../../../shared/studio/design-system-link'
import type { StudioEntry } from '../../../shared/studio/model'
import type { PrototypeOrigin } from '../../../shared/studio/prototype-origin'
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
  /** „Designsystem geändert“ oder „Tokens warten“ statt „n offen“ (D32); leer ohne Designsystem oder bei „Aktuell“. */
  designWord: string
  /** Mit neuerer Version gespeichert: nur lesen. */
  readOnly: boolean
  hasSession: boolean
  /** Die Quelle ist eine Datei: Nur ein fester Stand lässt sich zur Entscheidung stellen (Ticket 20). */
  fileSource: boolean
  /** Woher der Prototyp kopiert wurde (Ticket 20); fehlt ohne Herkunft. */
  origin?: string | undefined
}

/** Die Quelle als Text: Pfad, Adresse oder „ohne Quelle“. */
function sourceText(source: PrototypeSource | null): string {
  if (!source) return m().studio.noSource
  return source.kind === 'file' ? source.path : sourceUrl(source)
}

/** Die Herkunft als Text: Ausgangsfrage, soweit ihr Titel bekannt ist, Version und Zeitpunkt der Kopie. */
function originText({ title, version, copiedAt }: PrototypeOrigin): string {
  const at = new Date(copiedAt).toLocaleString()
  const words = m().studio
  return title === undefined ? words.origin(version, at) : words.originOf(title, version, at)
}

/** Der Stand der Designsysteme, soweit die Zeilen ihn brauchen. */
type DesignSystemsState = Pick<DesignSystemsSnapshot, 'systems'> & Partial<Pick<DesignSystemsSnapshot, 'tokensWaiting'>>

/**
 * Das Wort für den Zustand eines verknüpften Prototyps (D32): „Designsystem
 * geändert“ vor „Tokens warten“ (wie in der Liste des Reiters), sonst leer.
 */
function designWord(entry: StudioEntry, designSystems: DesignSystemsState | undefined): string {
  if (!designSystems || entry.kind !== 'editable' || !entry.designSystem) return ''
  const link = entry.designSystem
  const words = m().studio.designSystems.linkedState
  const system = designSystems.systems.find(({ id }) => id === link.id)
  if (designSystemRelation(link, system) === 'changed') return words.changed
  return designSystems.tokensWaiting?.includes(entry.id) ? words['tokens-waiting'] : ''
}

export function studioRow(
  entry: StudioEntry,
  sessions: readonly Session[],
  designSystems?: DesignSystemsState
): StudioRow {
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
    designWord: designWord(entry, designSystems),
    readOnly,
    hasSession: !!session,
    fileSource: entry.kind === 'editable' && entry.source?.kind === 'file',
    origin: entry.kind === 'editable' && entry.origin ? originText(entry.origin) : undefined
  }
}

/**
 * Die Zeilen der Prototypen in der Liste des Reiters „Studio“. Die Dateien
 * der Designsysteme (D9) stehen nicht darunter; sie zeigt ihr eigener
 * Abschnitt (D14).
 */
export function prototypeRows(
  entries: readonly StudioEntry[],
  sessions: readonly Session[],
  designSystems?: DesignSystemsState
): StudioRow[] {
  return listedPrototypes(entries).map((entry) => studioRow(entry, sessions, designSystems))
}

/** Die Prototypen ohne die Dateien der Designsysteme (D9); so zählt sie auch das Ribbon. */
export function listedPrototypes(entries: readonly StudioEntry[]): StudioEntry[] {
  return entries.filter((entry) => entry.kind !== 'editable' || !isDesignSystemRecord(entry))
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

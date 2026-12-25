/**
 * Was die Oberfläche an Aufträgen zeigt und anbietet (design-studio/17, Q10,
 * N2, N5, Clickdummy C07, C12): welcher Knopf die Vorschau abschließt und was
 * die Zeile über der Liste zum letzten Auftrag des Prototyps sagt. Ohne Vue.
 */
import type { HandoffReason } from '../../../shared/contract/studio-handoffs'
import type { Messages } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'
import type { HandoffRecord, HandoffState, ResultWay } from '../../../shared/studio/handoff'
import type { StudioRefusal } from '../../../shared/studio/studio-refusal'
import type { CheckEvidence } from '../../../shared/studio/check-tab'
import { agentNoteFor, type AgentNote, type HandoffView } from '../../../shared/studio/handoff-result'

/** `send`: frei, gleich hinaus; `enqueue`: läuft oder braucht dich, „Wartet“; `resume`: erst fortsetzen. */
type PreviewAction = 'send' | 'enqueue' | 'resume'

type SessionNow = Pick<Session, 'status' | 'location'> | undefined

/**
 * Muss die Session erst fortgesetzt werden (Q10)? Getippt wird nur in ein
 * Terminal, an dem die App hängt (Ort *App*): beendet, im Hintergrund ohne die
 * App oder woanders heißt „Fortsetzen und senden“ nach `nextAccess`.
 */
const needsResume = (session: SessionNow): boolean =>
  !session || session.status === 'ended' || session.location !== 'app'

export function previewAction(session: SessionNow): PreviewAction {
  if (needsResume(session)) return 'resume'
  return session?.status === 'free' ? 'send' : 'enqueue'
}

/** Die Aktionen der Zeile über der Liste. */
export type StripAction = 'hold' | 'discard' | 'deliver' | 'resume'

interface HandoffStrip {
  id: string
  /** Das Wort zum Zustand; `ended`: „Session beendet“ an einem wartenden Auftrag. */
  word: HandoffState | 'ended'
  /** Hervorgehoben (fett), solange er wartet; keine Farbe (Amber gehört *braucht dich*). */
  strong: boolean
  actions: StripAction[]
  /** Wie das Ergebnis zurückkommt, mit Grund beim Dateiweg (design-studio/24, N15). */
  via?: ResultWay | undefined
  /** Die Abweisungen des Studio-Werkzeugs, die jüngste zuletzt. */
  refusals?: StudioRefusal[] | undefined
}

/** Der letzte Auftrag des Prototyps, der nicht verworfen ist; `undefined`, wenn es keinen gibt. */
export function latestHandoff(
  handoffs: readonly HandoffRecord[],
  prototype: string | undefined
): HandoffRecord | undefined {
  return handoffs.find((record) => record.prototype === prototype && record.state !== 'discarded')
}

export function handoffStrip(record: HandoffRecord, session: SessionNow): HandoffStrip {
  const { via, refusals } = record
  const extra = {
    ...(via && { via }),
    ...(refusals?.length ? { refusals: refusals.map(({ reason }) => reason) } : {})
  }
  return { ...stripState(record, session), ...extra }
}

function stripState({ id, state }: HandoffRecord, session: SessionNow): HandoffStrip {
  if (state === 'waiting' && needsResume(session))
    return { id, word: 'ended', strong: false, actions: ['discard', 'resume'] }
  if (state === 'waiting') return { id, word: state, strong: true, actions: ['hold'] }
  if (state === 'held') return { id, word: state, strong: false, actions: ['discard', 'deliver'] }
  return { id, word: state, strong: false, actions: [] }
}

/** Die Agentennotiz an einer Rückmeldung (N3, N4): aus welchem Auftrag, was der Agent schrieb, ob die App es prüfte. */
interface NoteOutcome {
  handoff: string
  /** `undefined`: „Keine Agentennotiz“. */
  agent: AgentNote | undefined
  /** „im Prüftab geprüft“ erst mit Belegen aus dem Prüftab während des Laufs (design-studio/20); auf dem Dateiweg nie (Q15). */
  checkedInTab: boolean
  /** Die App-geprüften Belege des Auftrags mit Herkunft, Zeit und Viewport, der jüngste zuletzt. */
  checks: readonly CheckEvidence[]
}

/**
 * Je Rückmeldung die Notiz des jüngsten Auftrags, nach dem sie zur Prüfung
 * ging (`reviewed` im Journal). Die Aufträge kommen der jüngste zuerst.
 */
export function noteResults(
  handoffs: readonly HandoffRecord[],
  files: readonly HandoffView[]
): ReadonlyMap<string, NoteOutcome> {
  const results = new Map<string, NoteOutcome>()
  for (const { id, reviewed = [], checks = [] } of handoffs) {
    const result = files.find((file) => file.id === id)?.result
    for (const note of reviewed)
      if (!results.has(note))
        results.set(note, { handoff: id, agent: agentNoteFor(result, note), checkedInTab: checks.length > 0, checks })
  }
  return results
}

/**
 * Wie der Lauf ausging, an Rückmeldungen, die „Zugewiesen“ bleiben (N11): nur
 * *unterbrochen* und *unbekannt*; ein laufender oder erfolgreicher Lauf
 * braucht hier kein Wort.
 */
export function runOutcomes(handoffs: readonly HandoffRecord[]): ReadonlyMap<string, 'interrupted' | 'unknown'> {
  const outcomes = new Map<string, 'interrupted' | 'unknown'>()
  for (const { state, outcome, notes, reviewed = [] } of handoffs) {
    if (state !== 'sent' || (outcome !== 'interrupted' && outcome !== 'unknown')) continue
    for (const note of notes) if (!reviewed.includes(note) && !outcomes.has(note)) outcomes.set(note, outcome)
  }
  return outcomes
}

/** Was jetzt zur Prüfung ging und vorher nicht: die Prototypen, deren Vorschau neu lädt. */
export function newlyReviewed(before: readonly HandoffRecord[], after: readonly HandoffRecord[]): Set<string> {
  const seen = new Set(before.flatMap(({ id, reviewed = [] }) => reviewed.map((note) => `${id}:${note}`)))
  return new Set(
    after
      .filter(({ id, reviewed = [] }) => reviewed.some((note) => !seen.has(`${id}:${note}`)))
      .map(({ prototype }) => prototype)
  )
}

/** Warum ein Auftrag nicht hinausging, als Wort; `other`, wo der Grund dem Nutzer nichts sagt. */
export function problemText(reason: HandoffReason, { handoff, reasons }: Messages['studio'], other: string): string {
  if (reason === 'unsupported-session') return reasons[reason]
  return reason === 'queued' || reason === 'changed' || reason === 'gone' ? handoff.reasons[reason] : other
}

/**
 * Was nach dem Zustellen eines Auftrags geschieht (design-studio/18, Q15, N3,
 * N11, S5, S8): wie der Lauf ausging, welche Rückmeldungen jetzt auf „Zur
 * Prüfung“ gehen und wo die Auftragsdatei gesucht wird. Rein, Zustand aus dem
 * Journal und der Sessionliste als Parameter.
 */
import type { AbsolutePath } from '../brands'
import { gitFolder } from '../git/worktrees'
import { sessionByAnyId, type Session, type SessionStatus } from '../session'
import type { HandoffRecord, RunOutcome } from './handoff'
import { agentNoteFor, type AgentReport } from './handoff-result'

/**
 * Der Ausgang nach diesem Blick auf die Session. *Frei* gilt erst als Ende,
 * wenn nach dem Senden *läuft* oder *braucht dich* zu sehen war: Unmittelbar
 * nach Enter kann die Liste noch das alte *frei* zeigen. Endet der letzte Zug
 * mit einem Abbruch durch den Nutzer (`interrupted`, Esc), ist der Lauf
 * *unterbrochen*, nicht erfolgreich. Beendet ohne Ende heißt *unbekannt*. Ein
 * Ausgang bleibt, wie er ist.
 */
export function outcomeAfter(
  outcome: RunOutcome | undefined,
  status: SessionStatus | undefined,
  interrupted = false
): RunOutcome | undefined {
  if (outcome && outcome !== 'running') return outcome
  if (status === 'running' || status === 'needs-you') return 'running'
  if (status === 'free' && outcome === 'running') return interrupted ? 'interrupted' : 'done'
  if (status === 'free') return outcome
  return status === 'ended' ? 'unknown' : outcome
}

/** Ein gesendeter Auftrag, dessen Lauf noch nicht ausgegangen ist: Die App sieht nach der Session. */
export const awaitsOutcome = (record: Pick<HandoffRecord, 'state' | 'outcome'>): boolean =>
  record.state === 'sent' && (record.outcome === undefined || record.outcome === 'running')

/**
 * Die Rückmeldungen des Auftrags, die jetzt auf „Zur Prüfung“ gehen (Q15,
 * N11): mit ihrer Agentennotiz, oder alle übrigen nach einem erfolgreichen
 * Lauf („Keine Agentennotiz“). Jede nur einmal: Was in `reviewed` steht, fasst
 * die App nie wieder an, damit „Wieder öffnen“ bleibt. Ein Lauf, der
 * unterbrochen oder unbekannt endet, lässt die übrigen „Zugewiesen“.
 */
export function notesToReview(
  record: Pick<HandoffRecord, 'state' | 'notes' | 'outcome' | 'reviewed'>,
  result: AgentReport | undefined
): string[] {
  if (record.state !== 'sent') return []
  const done = new Set(record.reviewed ?? [])
  return record.notes.filter(
    (note) => !done.has(note) && (record.outcome === 'done' || agentNoteFor(result, note) !== undefined)
  )
}

/**
 * Setzt dieser Stand den `guidance_hash` eines „Übernehmen“-Auftrags
 * (design-systems/09, D17, D28)? Wenn er gesendet ist und sein Ergebnis
 * zurückkam: Text unter `## Ergebnis` oder ein erfolgreicher Lauf, wie bei den
 * Rückmeldungen (N11). Ein unterbrochener oder unbekannter Lauf ohne Text setzt
 * nichts; der Prototyp bleibt „Designsystem geändert“. Nur einmal.
 */
export function appliesGuidance(
  record: Pick<HandoffRecord, 'state' | 'outcome' | 'apply'>,
  result: AgentReport | undefined
): boolean {
  if (!record.apply || record.apply.applied || record.state !== 'sent') return false
  return result !== undefined || record.outcome === 'done'
}

/**
 * Wo die Auftragsdateien gesucht werden, in dieser Reihenfolge (S8, Spike 07
 * §5): erst die aktiven Worktrees der Sessions, an die Aufträge gingen, dann
 * der Ordner des Fensters. Gleiche ID heißt derselbe Auftrag; solange der
 * Worktree aktiv ist, gilt seine Fassung, danach die des Hauptordners. Die
 * Session zählt unter ihrer heutigen ID (`/clear`, `/bg`).
 */
export function handoffRoots(
  environment: AbsolutePath,
  records: readonly Pick<HandoffRecord, 'session' | 'state'>[],
  sessions: readonly Pick<Session, 'id' | 'replaces' | 'worktree' | 'worktreeRemoved'>[]
): AbsolutePath[] {
  const worktrees = records.flatMap(({ session, state }) => {
    if (state === 'discarded') return []
    const now = sessionByAnyId([...sessions], session)
    return now?.worktree && !now.worktreeRemoved ? [gitFolder(now.worktree)] : []
  })
  return [...new Set([...worktrees, environment])]
}

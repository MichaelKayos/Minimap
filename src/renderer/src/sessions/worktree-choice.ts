/**
 * Das Feld „Worktree“ im Dialog „Neue Session“ (worktree-management/04): was
 * zur Wahl steht, das Wort, wenn nichts geht, die Warnung und was der Start
 * daraus bekommt. Reine Funktionen; die Texte kommen in der Sprache der App.
 * Dazu der Schalter an den Einstiegen und die Vorauswahl nach Ticket und
 * Feature (worktree-management/05).
 */
import { showsDirtyWarning, type WorktreeChoiceKind } from '../../../shared/git/new-worktree'
import type { WorktreePreselection, WorktreeSubject } from '../../../shared/git/worktree-preselect'
import { ticketLocation } from '../../../shared/workflow/markdown'
import { worktreeParagraph } from '../../../shared/git/worktree-agent'
import type { Language } from '../../../shared/i18n'
import { worktreeName, type WorktreeView } from '../../../shared/git/worktrees'
import type { WorktreeForm, WorktreeRequest } from '../../../shared/new-session'
import { m } from '../composables/use-i18n'
import { worktreeKnownState, type TicketOf } from './worktree-facts'
import type { Session } from '../../../shared/session'
import { isLiveSession } from '../../../shared/workflow/board'

/** Die Wahl im Feld: `none`, `new` oder der Pfad eines vorhandenen Worktrees (immer absolut). */
export type WorktreeChoice = string

export const NO_WORKTREE = 'none'
export const NEW_WORKTREE = 'new'

/**
 * Was das Feld zeigt. `none`: der Eintrag für den Hauptordner; `unavailable`:
 * das Wort, warum es aus ist; `canCreate`: ob „Neuer Worktree“ geht. Jeder
 * Ordner nennt die Zahl seiner laufenden Sessions (ADR 0024).
 */
interface WorktreeField {
  none: string
  unavailable?: string
  canCreate: boolean
  existing: { value: string; label: string }[]
}

type LiveSession = Pick<Session, 'worktree' | 'status'> & Partial<Pick<Session, 'archived' | 'location'>>

/** Der Name eines Ordners, mit „n aktiv“, wenn dort Sessions laufen; `worktree` leer: der Hauptordner. */
function withActive(label: string, sessions: readonly LiveSession[], worktree?: string): string {
  const count = sessions.filter((session) => session.worktree === worktree && isLiveSession(session)).length
  return count ? `${label} · ${m().sessionDialogs.newSession.worktree.active(count)}` : label
}

/**
 * Das Feld aus dem, was der Hauptprozess sagt, den Worktrees und den Sessions
 * der Umgebung. Ein Worktree, dessen Ordner fehlt, steht nicht zur Wahl.
 * Solange die Antwort fehlt, ist es aus, ohne Wort. Der Zustand steht da wie in
 * Kopf und Reiter.
 */
export function worktreeField(
  form: WorktreeForm | undefined,
  worktrees: readonly WorktreeView[],
  ticketOf: TicketOf,
  sessions: readonly LiveSession[] = []
): WorktreeField {
  const words = m().sessionDialogs.newSession.worktree
  const none = withActive(words.none, sessions)
  if (!form) return { none, canCreate: false, existing: [] }
  if (form.unavailable) {
    return {
      none,
      unavailable: withActive(words.unavailable[form.unavailable], sessions),
      canCreate: false,
      existing: []
    }
  }
  const existing = worktrees
    .filter((worktree) => worktree.state?.kind !== 'missing')
    .map((worktree) => {
      const word = worktreeKnownState(worktree, ticketOf)
      const name = worktreeName(worktree.path)
      return { value: worktree.path, label: withActive(word ? `${name} · ${word}` : name, sessions, worktree.path) }
    })
  return { none, canCreate: form.base !== undefined && form.names !== undefined, existing }
}

/** Welche Art die Wahl ist. */
export function choiceKind(choice: WorktreeChoice): WorktreeChoiceKind {
  return choice === NO_WORKTREE ? 'none' : choice === NEW_WORKTREE ? 'new' : 'existing'
}

/** Warnt das Feld „Offene Änderungen bleiben im Hauptordner“? */
export function dirtyWarning(choice: WorktreeChoice, form: WorktreeForm | undefined): boolean {
  return !!form && !form.unavailable && showsDirtyWarning(choiceKind(choice), form.dirty ? 1 : 0)
}

/**
 * Was der Start bekommt: nichts ohne Worktree; für einen neuen die Basis, das
 * Ticket oder Feature (Besitzer) und `<kurz>` aus der Vorschau, damit Name und
 * Branch dem Gezeigten entsprechen.
 */
export function worktreeRequest(
  choice: WorktreeChoice,
  form: WorktreeForm | undefined,
  base: string,
  { ticket, feature }: StartSubject
): WorktreeRequest | undefined {
  const kind = choiceKind(choice)
  if (kind === 'none' || !form || form.unavailable) return undefined
  if (kind === 'existing') return { kind: 'existing', path: choice }
  if (!base) return undefined
  return {
    kind: 'new',
    base,
    short: form.short,
    ...(ticket !== undefined && { ticket }),
    ...(feature !== undefined && { feature }),
    ...(form.prepares && { prepares: true })
  }
}

/**
 * Woran ein Start hängt, wie die Einstiege es kennen: der Pfad des Tickets
 * (relativ zur Umgebung) und der Ordnername des Features.
 */
export interface StartSubject {
  ticket?: string | undefined
  feature?: string | undefined
}

/** Der Schalter je Einstieg: freie Session, Feature im Board, Ticket in den Details. */
export function switchKey(subject: StartSubject): string {
  if (subject.ticket !== undefined) return `ticket:${subject.ticket}`
  return subject.feature === undefined ? 'session' : `feature:${subject.feature}`
}

/** Was die Vorauswahl braucht: Feature und Nummer aus dem Pfad des Tickets. */
export function worktreeSubject(subject: StartSubject): WorktreeSubject {
  const found = subject.ticket === undefined ? undefined : ticketLocation(subject.ticket)
  return {
    ...(found && { ticket: { feature: found.feature, number: found.number } }),
    feature: subject.feature ?? found?.feature
  }
}

/**
 * Die Wahl an einem Einstieg: ohne Umschalten die Vorauswahl; ausgeschaltet
 * keiner; eingeschaltet die Vorauswahl oder, wenn sie keiner ist, ein neuer.
 */
export function entryChoice(preselected: WorktreePreselection, toggled: boolean | undefined): WorktreeChoice {
  const choice =
    preselected.kind === 'existing' ? preselected.path : preselected.kind === 'new' ? NEW_WORKTREE : NO_WORKTREE
  if (toggled === undefined) return choice
  if (!toggled) return NO_WORKTREE
  return choice === NO_WORKTREE ? NEW_WORKTREE : choice
}

/**
 * Der feste Absatz für den Agenten (worktree-management/07): Worktree, Branch,
 * Basis, die Regel und das Ticket. Für einen neuen Name und Branch wie im Feld
 * und die gewählte Basis, für einen vorhandenen seine. `undefined` ohne
 * Worktree, solange die Antwort fehlt, oder wenn der Worktree unbekannt ist.
 */
export function worktreeNote(
  choice: WorktreeChoice,
  form: WorktreeForm | undefined,
  base: string,
  worktrees: readonly WorktreeView[],
  ticket: string | undefined,
  language: Language
): string | undefined {
  const kind = choiceKind(choice)
  if (kind === 'none' || !form || form.unavailable) return undefined
  if (kind === 'new') {
    return form.names && worktreeParagraph({ name: form.names.name, branch: form.names.branch, base }, ticket, language)
  }
  return existingWorktreeNote(choice, worktrees, ticket, language)
}

/** Der Absatz, den die Vorschau für den vorhandenen Worktree `path` einsetzt; `undefined`, wenn er unbekannt ist. */
function existingWorktreeNote(
  path: string,
  worktrees: readonly WorktreeView[],
  ticket: string | undefined,
  language: Language
): string | undefined {
  const found = worktrees.find((worktree) => worktree.path === path)
  if (!found) return undefined
  return worktreeParagraph(
    { name: worktreeName(found.path), branch: found.branch ?? '', base: found.base ?? '' },
    ticket,
    language
  )
}

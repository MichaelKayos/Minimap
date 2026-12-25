/**
 * Was die Weitergabe der Review-Fragen an eine Session entscheidet (infrastructure/24, aus
 * `use-review-handoff.ts` gezogen, infrastructure/27): welches Ziel gewählt ist und ob es
 * annimmt, welche Wörter Hinweis und Knopf tragen, wann die Weitergabe gesperrt ist und
 * welcher Prompt nicht weitergehen darf. Reine Funktionen; Ablauf und Zustand bleiben im Composable.
 */
import type { SessionId } from '../../../shared/brands'
import { MAX_PROMPT } from '../../../shared/contract/values'
import type { Messages } from '../../../shared/i18n'

/** Was nach einer Weitergabe als Wort unter den Knöpfen steht. */
export type HandoffStatus =
  | 'occupied'
  | 'outdated'
  | 'pasted'
  | 'copied'
  | 'failed'
  | 'blocked'
  | 'notEmpty'
  | 'inserted'
  | 'saved'
  | 'unsaved'

/** Nach diesen Ständen ist die Weitergabe getan; Ziel und Knöpfe bleiben gesperrt. */
const final: readonly (HandoffStatus | undefined)[] = ['saved', 'unsaved', 'inserted', 'outdated', 'pasted']

/** Gesperrt, solange eine Antwort aussteht oder die Weitergabe getan ist. */
export function handoffLocked(busy: boolean, status: HandoffStatus | undefined): boolean {
  return busy || final.includes(status)
}

/** Was die Weitergabe tut: Entwurf in einer nativen Session, neue Terminal-Session oder Einfügen in eine laufende. */
type HandoffKind = 'prepare' | 'start' | 'insert'

/**
 * Das gewählte Ziel aus dem Wert der Auswahl (`native:<ID>`, `native:new`, `session:<ID>`, `new`):
 * `codex` für eine native Session, `available`, wenn es das Ziel (noch) gibt, und der
 * Eintrag dazu, in den der Entwurf geht (`native`) oder eingefügt wird (`session`).
 */
export function handoffTarget<Target extends { id: SessionId }>(
  key: string,
  nativeTargets: readonly Target[],
  sessionTargets: readonly Target[]
): { codex: boolean; available: boolean; kind: HandoffKind; native: Target | undefined; session: Target | undefined } {
  const native = nativeTargets.find(({ id }) => 'native:' + id === key)
  const session = sessionTargets.find(({ id }) => 'session:' + id === key)
  const codex = key.startsWith('native:')
  const kind = codex ? 'prepare' : key === 'new' ? 'start' : 'insert'
  const available = codex ? key === 'native:new' || !!native : key === 'new' || !!session
  return { codex, available, kind, native, session }
}

/** Hinweis und Knopf zum Ziel. */
export function handoffWords(kind: HandoffKind, labels: Messages['reviewHandoff']): { hint: string; action: string } {
  if (kind === 'prepare') return { hint: labels.nativeHint, action: labels.prepare }
  if (kind === 'start') return { hint: labels.startHint, action: labels.start }
  return { hint: labels.insertHint, action: labels.insert }
}

/** Zu lang oder mit Steuerzeichen außer Tab und Zeilenumbruch: So geht kein Prompt an eine Session. */
export function promptUnsafe(prompt: string): boolean {
  return prompt.length > MAX_PROMPT || /[^\t\n\r\P{Cc}]/u.test(prompt)
}

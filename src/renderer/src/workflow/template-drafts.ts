/**
 * Was der Entwurf im Reiter „Vorlagen“ sagt (aus `use-template-drafts.ts` gezogen,
 * infrastructure/27): warum Speichern gesperrt ist, die leisen Hinweise und die Rückfragen
 * über dem Editor, was ein Ergebnis des Schreibens heißt und wie Speichern und
 * Löschen ausgehen. Reine Funktionen; Zustand und Ablauf bleiben im Composable.
 */
import type { Messages } from '../../../shared/i18n'
import type {
  SeedEntry,
  SessionTemplate,
  TemplateDeleteResult,
  TemplateEntry,
  TemplateFileOrigin,
  TemplateWriteResult
} from '../../../shared/workflow/templates'
import type { draftProblem, runSteps } from './template-form'
import { reasonOf, seedCounts, type shadowKind } from './template-tab'

type ManageWords = Messages['workflow']['templates']['manage']

/** Warum Speichern gesperrt ist; ohne Problem nichts. */
export function blockerText(problem: ReturnType<typeof draftProblem>, words: ManageWords): string | undefined {
  if (problem === 'name') return words.blockedName
  if (problem === 'prompt') return words.blockedPrompt
  return undefined
}

/** Die leisen Hinweise über dem Editor: eine Vorgabe, dann eine verdeckende oder verdeckte Vorlage. */
export function quietNotesOf(isBuiltin: boolean, shadow: ReturnType<typeof shadowKind>, words: ManageWords): string[] {
  const notes: string[] = []
  if (isBuiltin) notes.push(words.builtinNote)
  if (shadow === 'shadowing') notes.push(words.shadowingNote)
  if (shadow === 'shadowed') notes.push(words.shadowedNote)
  return notes
}

/** Der Konflikt über dem Editor: Speichern traf einen anderen Stand, oder die Datei änderte sich außerhalb. */
export const conflictTextOf = (conflict: 'save' | 'outside' | undefined, words: ManageWords): string =>
  conflict === 'save' ? words.changed : words.outside

/** Die Frage vor dem ersten Speichern: welche Einstiege ihre Vorgaben verlören, und wo sie angelegt würden. */
export function seedAskTextOf(
  entries: readonly TemplateEntry[] | undefined,
  origin: TemplateFileOrigin | undefined,
  words: ManageWords
): string {
  const names = (entries ?? []).map((entry) => words.entryNames[entry]).join(', ')
  return words.seedAsk(names, origin === 'repo' ? words.seedAskRepo : words.seedAskLocal)
}

/** Was ein Ergebnis des Schreibens oder Löschens als Satz sagt; gelungen: leer. */
function reasonText(result: TemplateWriteResult | TemplateDeleteResult, words: ManageWords): string {
  const reason = reasonOf(result)
  switch (reason.kind) {
    case 'changed':
      return words.changed
    case 'exists':
      return words.exists
    case 'refused':
      return words.refused
    case 'failed':
      return words.failed(reason.message)
    case 'none':
      return ''
  }
}

/** Was das Anlegen der Vorgaben nach dem Speichern meldete (`runSave`). */
type SeedRun =
  | { ran: false }
  | { ran: true; result: { ok: true; entries: readonly Pick<SeedEntry, 'action'>[] } | { ok: false; message: string } }

/**
 * Wie Speichern ausging:
 * - `conflict`: Die Vorlage traf einen anderen Stand; der Entwurf bleibt.
 * - `refused`: Die Vorlage ließ sich nicht schreiben; der Entwurf bleibt, `failure` sagt warum.
 * - `saved`: Sie ist geschrieben. Gelang alles, steht `notice` da; gelang ein späterer
 *   Schritt oder das Anlegen der Vorgaben nicht, sagt es `failure`.
 */
type SaveVerdict =
  | { kind: 'conflict' }
  | { kind: 'refused'; failure: string }
  | { kind: 'saved'; template: SessionTemplate; message: { failure: string } | { notice: string } }

export function saveVerdict(
  outcome: Awaited<ReturnType<typeof runSteps>>,
  seeded: SeedRun,
  words: ManageWords
): SaveVerdict {
  if (outcome.kind === 'conflict') return { kind: 'conflict' }
  if (outcome.kind === 'refused') return { kind: 'refused', failure: reasonText(outcome.failure.result, words) }
  const saved = (message: { failure: string } | { notice: string }): SaveVerdict => ({
    kind: 'saved',
    template: outcome.template,
    message
  })
  if (outcome.failures.length) {
    return saved({
      failure: outcome.failures.map(({ step, result }) => words.partial(step.id, reasonText(result, words))).join(' ')
    })
  }
  const text = words.saved(outcome.template.name)
  if (!seeded.ran) return saved({ notice: text })
  if (!seeded.result.ok) return saved({ failure: `${text} ${words.seedFailed(seeded.result.message)}` })
  const { created, skipped } = seedCounts(seeded.result.entries)
  return saved({ notice: `${text} ${words.seedDone(created, skipped)}` })
}

/**
 * Wie Löschen ausging: `conflict`, wenn die Datei inzwischen einen anderen Stand hat;
 * `failed` mit dem Satz dazu; `removed` (auch schon verschwunden) mit der Meldung.
 */
export function removeVerdict(
  result: TemplateDeleteResult,
  name: string,
  words: ManageWords
): { kind: 'conflict' } | { kind: 'failed'; failure: string } | { kind: 'removed'; notice: string } {
  if (result.kind === 'changed') return { kind: 'conflict' }
  if (result.kind === 'deleted' || result.kind === 'missing') return { kind: 'removed', notice: words.removed(name) }
  return { kind: 'failed', failure: reasonText(result, words) }
}

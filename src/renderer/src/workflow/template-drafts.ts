/**
 * Was der Entwurf im Abschnitt „Workflow › Vorlagen“ sagt (aus `use-template-drafts.ts` gezogen,
 * infrastructure/27): ob still gespeichert wird, ob eine Änderung aufgehalten ist, die Rückfragen
 * über dem Editor, was ein Ergebnis des Schreibens heißt und wie Speichern und
 * Löschen ausgehen. Reine Funktionen; Zustand und Ablauf bleiben in den Composables.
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
import { reasonOf, seedCounts } from './template-tab'

type ManageWords = Messages['workflow']['templates']['manage']

/** Was über das stille Speichern einer Vorlage entscheidet (`autosaveReady`). */
interface AutosaveState {
  dirty: boolean
  problem: ReturnType<typeof draftProblem>
  /** Eine offene Wahl nach einem fremden Stand der Datei: Die trifft nur der Nutzer. */
  conflict: boolean
  /** Die Frage nach den Vorgaben vor der ersten Datei ist offen: Ihre Antwort speichert. */
  asking: boolean
  /** Eine neue Vorlage, deren Namensfeld noch nicht verlassen ist: Ihre ID folgt noch dem Namen. */
  naming: boolean
}

/**
 * Ob der Abschnitt „Workflow › Vorlagen“ die gewählte Vorlage jetzt still speichert (app-rahmen/90, Entscheidung 4):
 * geändert, gültig, ohne offene Wahl oder Frage. Eine neue Vorlage erst, wenn ihr Name feststeht, außer beim Verlassen.
 */
export function autosaveReady(state: AutosaveState, leaving: boolean): boolean {
  if (!state.dirty || state.problem || state.conflict || state.asking) return false
  return leaving || !state.naming
}

/** „Nicht gespeichert“, solange ein leerer Name oder Prompt eine Änderung aufhält; wo, sagt das Feld. */
export const heldWord = (dirty: boolean, problem: ReturnType<typeof draftProblem>, notSaved: string): string =>
  dirty && problem ? notSaved : ''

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

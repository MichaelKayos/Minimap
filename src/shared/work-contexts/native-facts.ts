/**
 * Fakten aus den Ereignissen einer nativen Session (M15, Ticket 62). Nur abgeschlossene Werkzeuge und
 * das Ende eines Laufs zählen; Textteile, Messwerte, laufende Werkzeuge und Rückfragen ergeben nichts.
 * Ein Vorschlag des Agenten (`provenance: 'proposal'`) ist kein ausgeführter Fakt. Ein Ergebnis nennt
 * nur der Exit-Code; fehlt er, bleibt es `unknown`. Ein Test, Merge oder CI-Status (`ci-facts.ts`) wird
 * am Befehl erkannt, ohne Modell und ohne neue Abfrage.
 */
import type { NativeEvent } from '../sessions/native-session'
import type { CompactionDone } from '../sessions/native-compaction'
import { isChecksCommand, type GitFeedback } from './ci-facts'
import { factKey, type FactInput, type FactOutcome, type FactSource } from './events'

type Tool = Extract<NativeEvent, { kind: 'tool' }>['tool']
export type FactDraft = Omit<FactInput, 'text'>

/**
 * Was die Erfassung von einer nativen Session hört: ein Ereignis, ein Commit oder eine Rückmeldung zum
 * Pull Request aus Minimaps Git-Aktion oder ein neu protokollierter Abschluss einer Verdichtung
 * (Ticket 71; doppelte Meldungen zählen einmal).
 */
export type NativeHappening =
  | NativeEvent
  | { kind: 'git-commit'; sessionId: string; hash: string }
  | GitFeedback
  | CompactionDone

/** Befehle, die Tests ausführen; am Anfang des Befehls oder nach `&&`, `;` oder `|`. */
const TEST_COMMAND =
  /(?:^|&&|;|\|\|?)\s*(?:npx\s+|pnpm\s+(?:exec\s+)?|yarn\s+|bunx?\s+)?(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test(?::\S+)?\b|vitest\b|jest\b|playwright\s+test\b|pytest\b|python\d?\s+-m\s+(?:pytest|unittest)\b|go\s+test\b|cargo\s+test\b|dotnet\s+test\b|mvn\s+(?:\S+\s+)*test\b|gradlew?\s+(?:\S+\s+)*test\b|mix\s+test\b|rspec\b|phpunit\b)/
const COMMIT_COMMAND = /^\s*git\s+commit\b/
/** `--auto` merkt den Merge nur vor; der Exit-Code sagt nichts über den Merge selbst. */
const MERGE_COMMAND = /^\s*gh\s+pr\s+merge\b(?!.*\s--auto\b)/
/** Mehrere Befehle: Der Exit-Code gehört dann zur ganzen Zeile, nicht zum einzelnen Befehl. */
const COMPOUND = /[|;&\n]/

export const isTestCommand = (command: string): boolean => TEST_COMMAND.test(command)

/**
 * Das Ergebnis eines Befehls allein aus seinem Exit-Code, und nur bei einem einzelnen Befehl: In
 * `npm test | tail` oder `npm test || true` gehört der Exit-Code nicht zum Test.
 */
export function commandOutcome(tool: Pick<Tool, 'status' | 'exitCode' | 'target'>): FactOutcome {
  if (tool.exitCode === undefined || COMPOUND.test(tool.target ?? '')) return 'unknown'
  if (tool.exitCode !== 0) return 'failed'
  return tool.status === 'completed' ? 'passed' : 'unknown'
}

const sourceOf = (tool: Tool): FactSource => (tool.provenance === 'proposal' ? 'unknown' : tool.provenance)

/** Die Fakten eines Befehls: Test, CI, Commit oder Merge; CI, Commit oder Merge nur mit Exit-Code 0. */
function commandFacts(tool: Tool, base: Pick<FactDraft, 'session' | 'runId' | 'at'>, run: string): FactDraft[] {
  const command = tool.target ?? ''
  const outcome = commandOutcome(tool)
  const source = sourceOf(tool)
  const fact = (kind: 'test' | 'ci' | 'commit' | 'merge', withOutcome: boolean): FactDraft => ({
    ...base,
    key: factKey(base.session ?? '', run, kind, tool.actionId),
    kind,
    subject: command,
    source,
    ...(withOutcome && { outcome })
  })
  if (isTestCommand(command)) return [fact('test', true)]
  if (outcome !== 'passed') return []
  if (isChecksCommand(command)) return [fact('ci', true)]
  if (MERGE_COMMAND.test(command)) return [fact('merge', false)]
  return COMMIT_COMMAND.test(command) ? [fact('commit', false)] : []
}

const RUN_OUTCOMES = { completed: 'completed', failed: 'failed', interrupted: 'interrupted' } as const

/** Die Fakten eines Ereignisses; `at` ist der Zeitpunkt der Beobachtung. */
export function nativeFacts(event: NativeEvent, at: number): FactDraft[] {
  if (!('runId' in event)) return []
  const base = { session: event.sessionId, runId: event.runId, at }
  if (event.kind === 'completed' || event.kind === 'failed' || event.kind === 'interrupted')
    return [
      {
        ...base,
        key: factKey(event.sessionId, event.runId, 'run'),
        kind: 'run',
        outcome: RUN_OUTCOMES[event.kind],
        subject: '',
        source: 'provider'
      }
    ]
  if (event.kind !== 'tool') return []
  const { tool } = event
  if (tool.provenance === 'proposal' || (tool.status !== 'completed' && tool.status !== 'failed')) return []
  if (tool.action === 'command') return commandFacts(tool, base, event.runId)
  if (tool.action !== 'file' || tool.status !== 'completed' || !tool.target) return []
  // Je Datei und Lauf ein Fakt: Wiederholte Änderungen derselben Datei wirken einmal.
  return [
    {
      ...base,
      key: factKey(event.sessionId, event.runId, 'files', tool.target),
      kind: 'files',
      subject: tool.target,
      source: sourceOf(tool)
    }
  ]
}

/** Ob ein Ereignis überhaupt zu Fakten führen kann; alles andere übergeht die Erfassung sofort. */
export const factual = (event: NativeEvent): boolean =>
  event.kind === 'started' ||
  event.kind === 'completed' ||
  event.kind === 'failed' ||
  event.kind === 'interrupted' ||
  (event.kind === 'tool' && (event.tool.status === 'completed' || event.tool.status === 'failed'))

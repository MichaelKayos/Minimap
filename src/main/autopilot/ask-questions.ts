/**
 * Stellt neue Zeilen `**Frage:**` offener Läufe dem Nutzer (agent-inbox/13), bevor die Lesung ihr Ergebnis berechnet:
 * Die Anmeldung muss stehen, sonst endete der Lauf in derselben Lesung mit *Frage offen*. Geht es nicht (keine Inbox,
 * kein Fenster), bleibt es dabei. Geht es nur gerade nicht (`later`), bleibt der Lauf offen und der Wächter fragt bald
 * wieder, bis `MAX_RETRIES`. Welche Zeilen es sind, entscheidet `questionsToAsk`.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { questionsToAsk } from '../../shared/autopilot/question-asks'
import type { AskedQuestion, HeldSession } from '../../shared/autopilot/run-waits'
import type { AskAutopilotQuestion } from '../ports/autopilot-questions'
import type { AutopilotProfile } from '../ports/autopilot-profile'
import type { Look } from './start-selection'

interface Parts {
  runs: Pick<AutopilotProfile['runs'], 'runs'>
  /** Ohne Fenster fehlt sie: Niemand könnte antworten. */
  askQuestion?: AskAutopilotQuestion | undefined
}

/** Der Worktree steht als Text im Verlauf; als Pfad markiert erst nach der Prüfung. */
const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4_096), v.brand('AbsolutePath'))

/** So lange wartet der Wächter bis zur nächsten Frage, wenn es gerade nicht ging. */
const RETRY_MS = 15_000
/** So oft, bis „gerade nicht“ als „geht nicht“ gilt: etwa zehn Minuten. */
const MAX_RETRIES = 40

/** Zählt Fragen, die gerade nicht gingen: je `RETRY_MS` höchstens eine, damit häufige Lesungen die Frist nicht kürzen. */
function retries() {
  const waiting = new Map<string, { count: number; until: number }>()
  return (key: string, now: number): number | undefined => {
    const last = waiting.get(key) ?? { count: 0, until: 0 }
    if (now >= last.until) {
      last.count++
      last.until = now + RETRY_MS
    }
    waiting.set(key, last)
    return last.count > MAX_RETRIES ? undefined : last.until
  }
}

export function questionAsks({ runs, askQuestion }: Parts) {
  const retryAt = retries()
  /** `any`: Eine Frage ging hinaus. `asking`: Sessions, deren Frage noch aussteht, und wann sie wieder dran ist. */
  return async (
    root: AbsolutePath,
    reading: Pick<Look, 'workflow' | 'sessions' | 'seenSince'> & {
      tickets: Look['snapshot']['tickets']
      asked: readonly AskedQuestion[]
    }
  ): Promise<{ any: boolean; asking: HeldSession[] }> => {
    const asking: HeldSession[] = []
    if (!askQuestion) return { any: false, asking }
    const refused = new Set<string>()
    let any = false
    for (const { worktree, ...ask } of questionsToAsk(runs.runs(root), reading)) {
      const cwd = v.safeParse(pathSchema, worktree)
      // Nach einer nicht gestellten Zeile endet oder wartet der Lauf; die weiteren stellt er nicht.
      if (!cwd.success || refused.has(ask.sessionId)) continue
      const answer = await askQuestion(root, { ...ask, cwd: cwd.output })
      if (answer === 'asked') {
        any = true
        continue
      }
      refused.add(ask.sessionId)
      const key = `${ask.sessionId}:${ask.startedAt}:${ask.line}`
      const until = answer === 'later' ? retryAt(key, reading.seenSince) : undefined
      if (until !== undefined) asking.push({ sessionId: ask.sessionId, until })
    }
    return { any, asking }
  }
}

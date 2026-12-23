/**
 * Ein Ticketlauf des Autopiloten wartet auf eine benannte Entscheidung (agent-driven-interactions/22, Q47): das
 * Gegenstück zu `autopilot-questions.ts` mit denselben Schritten und derselben Session-Steuerung.
 *
 * - `active`: Gibt es die Entscheidung (Port da, Interaktion bekannt) und endet der Zug der Session (frei), merkt der
 *   Koordinator den Halt vor und stoppt sie (`holding`). Ohne die Entscheidung arbeitet die Session ungestört weiter.
 *   Bekommt der Agent die Antwort vorher selbst (`answered`, offenes `wait_for_response`), endet der Lauf als
 *   `delivered`.
 * - `holding` → `waiting`, wenn der Stopp bestätigt ist.
 * - `waiting`: Erst eine Freigabe (`decisionVerdict`, ohne verbrauchte Ergebnisse) setzt den Lauf fort; sie steht vor
 *   dem Prozessstart im Speicher (`resuming`), ein Neustart setzt darum höchstens einmal fort; einen Lauf, den ein
 *   früherer Prozess mitten im Fortsetzen verlor, beendet der nächste Takt als `uncertain`. Ablehnung, Ablauf,
 *   Schließen und eine andere Option enden in `refused`, die Session bleibt angehalten. Eigener Text, eine
 *   ausstehende Antwort und eine fehlende Interaktion lassen ihn warten.
 *
 * Nur der Lauf mit seiner Session wartet: Jede Änderung geht mit dem erwarteten Stand an den Speicher, jede
 * Session-Aktion unter ihrer Leihe. Ohne Port der Interaktionsseiten rückt kein Lauf vor.
 */
import { unspent } from '../../shared/interactions/decision-release'
import type { AbsolutePath } from '../../shared/brands'
import type { AttachId } from '../../shared/claude/claude-cli'
import type {
  AutopilotDecisionRequest,
  AutopilotDecisionRun,
  AutopilotDecisionRuns
} from '../ports/autopilot-decisions'
import type { AutopilotQuestionRun } from '../ports/autopilot-questions'
import type { Disposable } from '../ports/disposable'
import type { WorkflowDecisions } from '../ports/workflow-decisions'
import type { AutopilotQuestionSessions } from './autopilot-questions'

type Released = NonNullable<AutopilotDecisionRun['released']>

interface Dependencies {
  runs: AutopilotDecisionRuns
  sessions: AutopilotQuestionSessions
  /** Die Entscheidungen der Interaktionsseiten, bei jeder Frage neu; abgeschaltet keine. */
  decisions: () => WorkflowDecisions | undefined
  /** Der Text, mit dem die Session nach der Freigabe weiterläuft. */
  body: (run: AutopilotDecisionRun, released: Released) => string
}

type BackgroundState = Awaited<ReturnType<AutopilotQuestionSessions['inspect']>>

const OPEN_PHASES: readonly AutopilotDecisionRun['phase'][] = ['active', 'holding', 'waiting']

const sameRun = (left: AutopilotDecisionRun, right: AutopilotDecisionRun) =>
  left.sessionId === right.sessionId && left.interactionId === right.interactionId && left.startedAt === right.startedAt

const runKey = (run: AutopilotDecisionRun) => `${run.sessionId}\n${run.interactionId}\n${run.startedAt}`

/** Die Session-Steuerung kennt nur Fragen: derselbe Lauf mit der Freigabe als Antwort. */
function asQuestion(run: AutopilotDecisionRun, body = ''): AutopilotQuestionRun {
  const { ticket, startedAt, checkout, cwd, sessionId, actor, interactionId, stoppedId, released } = run
  const phase = run.phase === 'refused' || run.phase === 'delivered' ? 'uncertain' : run.phase
  const answer = released && { id: released.eventId, body }
  return {
    ticket,
    startedAt,
    checkout,
    cwd,
    sessionId,
    actor,
    threadId: '',
    questionId: interactionId,
    phase,
    stoppedId,
    answer
  }
}

function confirmedStop(run: AutopilotDecisionRun, observed: BackgroundState): boolean {
  return observed.state === 'stopped' && observed.attachId === run.stoppedId
}

export function createAutopilotDecisions(deps: Dependencies) {
  const { runs, sessions } = deps
  /**
   * Die Läufe, die dieser Koordinator gerade fortsetzt (`resuming`); der Zusammenbau baut ihn einmal je Prozess. Steht
   * ein Lauf als `resuming` im Speicher und nicht hier, endete ein früherer Prozess mitten im Fortsetzen (I8): Ob die
   * Session die Freigabe bekam, weiß niemand. Er endet als `uncertain` und wird nie von selbst fortgesetzt.
   */
  const resumingHere = new Set<string>()

  /** Merkt den Halt vor und stoppt die Session nur, wenn sie danach noch frei ist; sonst zurück nach `active`. */
  async function holdFree(root: AbsolutePath, run: AutopilotDecisionRun, attachId: AttachId, live: () => boolean) {
    const holding = { ...run, phase: 'holding' as const, stoppedId: attachId }
    if (!(await runs.update(root, run, { phase: holding.phase, stoppedId: attachId }))) return
    const observed = await sessions.inspect(root, asQuestion(holding))
    const stillFree = live() && observed.state === 'free' && observed.attachId === attachId
    const stopped = stillFree && (await sessions.stop(asQuestion(holding), attachId).catch(() => false))
    if (!stopped)
      await runs.update(root, holding, stillFree ? { phase: 'uncertain' } : { phase: 'active', stoppedId: undefined })
  }

  /** Setzt mit der Freigabe fort; sie steht vor dem Prozessstart im Speicher (`resuming`). */
  async function resume(root: AbsolutePath, run: AutopilotDecisionRun, released: Released, live: () => boolean) {
    const resuming = { ...run, phase: 'resuming' as const, released }
    const key = runKey(run)
    resumingHere.add(key)
    try {
      if (!(await runs.update(root, run, { phase: resuming.phase, released }))) return
      const sending = asQuestion(resuming, deps.body(run, released))
      const observed = await sessions.inspect(root, sending)
      const ready = live() && confirmedStop(run, observed)
      const continued = ready && (await sessions.resume(root, sending, live).catch(() => false))
      await runs.update(root, resuming, { phase: continued ? 'resumed' : 'uncertain' })
    } finally {
      resumingHere.delete(key)
    }
  }

  async function decide(root: AbsolutePath, run: AutopilotDecisionRun, live: () => boolean) {
    const port = deps.decisions()
    if (!port) return
    const verdict = unspent(await port.verdict(root, run.interactionId, run.release), run.spent ?? [])
    if (!live() || verdict.kind === 'open') return
    if (verdict.kind === 'refused') await runs.update(root, run, { phase: 'refused', refused: verdict.cause })
    else await resume(root, run, { eventId: verdict.eventId, version: verdict.version }, live)
  }

  /** Angehalten wird nur für eine Entscheidung, die es gibt: ohne Port oder Interaktion arbeitet die Session weiter. */
  async function exists(root: AbsolutePath, run: AutopilotDecisionRun) {
    const verdict = await deps.decisions()?.verdict(root, run.interactionId, run.release)
    return verdict !== undefined && !(verdict.kind === 'open' && verdict.cause === 'missing')
  }

  /** `active`: Anhalten erst, wenn es die Entscheidung gibt und der Zug der Session endet. */
  async function holdWhenFree(root: AbsolutePath, run: AutopilotDecisionRun, live: () => boolean) {
    if (!(await exists(root, run))) return
    const observed = await sessions.inspect(root, asQuestion(run))
    if (live() && observed.state === 'free') await holdFree(root, run, observed.attachId, live)
  }

  async function advance(root: AbsolutePath, run: AutopilotDecisionRun, live: () => boolean) {
    if (run.phase === 'active') return holdWhenFree(root, run, live)
    const observed = await sessions.inspect(root, asQuestion(run))
    if (!live() || !confirmedStop(run, observed)) return
    if (run.phase === 'holding') await runs.update(root, run, { phase: 'waiting' })
    else if (run.phase === 'waiting') await decide(root, run, live)
  }

  /**
   * Der Agent bekam ein Ereignis selbst, im offenen `wait_for_response`: Ist die Entscheidung damit gefallen, endet
   * ein noch nicht angehaltener Lauf als `delivered`, ohne Anhalten und ohne zweite Fortsetzung. Die Freigabe bleibt
   * vermerkt und gilt für spätere Läufe als verbraucht.
   */
  async function answered(root: AbsolutePath, sessionId: AutopilotDecisionRun['sessionId'], interactionId: string) {
    const port = deps.decisions()
    if (!port) return
    const mine = (await runs.list(root)).filter(
      (run) => run.phase === 'active' && run.sessionId === sessionId && run.interactionId === interactionId
    )
    for (const run of mine) {
      const verdict = unspent(await port.verdict(root, run.interactionId, run.release), run.spent ?? [])
      if (verdict.kind === 'open') continue
      const released =
        verdict.kind === 'released' ? { released: { eventId: verdict.eventId, version: verdict.version } } : {}
      await runs.update(root, run, { phase: 'delivered', ...released })
    }
  }

  /** Ein Takt für die Umgebung: je offenem Lauf ein Schritt unter der Leihe seiner Session. */
  async function tick(root: AbsolutePath, live: () => boolean = () => true) {
    for (const listed of await runs.list(root)) {
      if (!live()) return
      if (listed.phase === 'resuming' && !resumingHere.has(runKey(listed))) {
        await runs.update(root, listed, { phase: 'uncertain' })
        continue
      }
      if (!OPEN_PHASES.includes(listed.phase)) continue
      await sessions.lease(listed.sessionId, async () => {
        const current = (await runs.list(root)).find((run) => sameRun(run, listed))
        if (current && OPEN_PHASES.includes(current.phase)) await advance(root, current, live)
      })
    }
  }

  return {
    tick,
    /** Meldet einen Ticketlauf auf eine benannte Entscheidung an (wiederholbar, siehe `AutopilotDecisionRuns`). */
    wait: (root: AbsolutePath, request: AutopilotDecisionRequest) => runs.register(root, request),
    answered,
    /** Folgt den Läufen der Umgebung im Takt von 1,5 s, bis das `Disposable` endet. */
    follow(root: AbsolutePath): Disposable {
      let live = true
      let running = false
      const step = async () => {
        if (!live || running) return
        running = true
        await tick(root, () => live).catch(() => undefined)
        running = false
      }
      const timer = setInterval(() => void step(), 1500)
      timer.unref()
      void step()
      return {
        dispose() {
          live = false
          clearInterval(timer)
        }
      }
    }
  }
}

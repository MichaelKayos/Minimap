/**
 * Rückfragen des Autopiloten (agent-inbox/13): Ein Ticketlauf wartet auf die Antwort zu einer veröffentlichten Frage.
 *
 * - `active`: Endet der Zug der Session (frei), merkt der Koordinator den Halt vor und stoppt sie (`holding`). Hängt
 *   ein Terminal der App an ihr, bleibt sie bis zur Antwort stehen; dann trennt Minimap es über den Weg von „Beenden“,
 *   sobald der Nutzer nicht mehr darin tippt (`session-hold.ts`). Ist sie schon beendet, wartet der Lauf gleich.
 * - `holding` → `waiting`, wenn der Stopp bestätigt ist. Scheitert er, versucht der Koordinator es nach einer Minute
 *   noch einmal; die Frage bleibt so lange zu beantworten.
 * - `waiting`: Erst die Antwort des Nutzers setzt den Lauf fort. Sie steht vor dem Veröffentlichen als Beleg und vor
 *   dem Prozessstart als `resuming` im Speicher; einen Lauf, den ein früherer Prozess dabei verlor, beendet der
 *   nächste Takt als `uncertain`. Startete sicher nichts, wartet er weiter. Hat der Nutzer die Session inzwischen
 *   geweckt, geht er zurück nach `active`.
 * - Schließt der Nutzer die Frage ohne Antwort, ist ihre Unterhaltung fort oder der Lauf des Autopiloten zu Ende
 *   (`ended`), endet er als `dismissed`; nichts wird gesendet.
 *
 * Kommt der Lauf nach der Antwort eine Minute nicht weiter, endet er als `uncertain`; nennt Claude die Session ohne
 * Prozess oder gar nicht, nach drei Minuten und mit dem Grund.
 */
import type { ChatWriteResult } from '../../shared/agent-inbox/chat-writes'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AbsolutePath } from '../../shared/brands'
import { finishedQuestion, type AutopilotQuestionRun, type AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { Disposable } from '../ports/disposable'
import { matchesQuestion, missingFrom, questionState } from './autopilot-question-match'
import { questionFailures } from './autopilot-question-failures'
import {
  afterResume,
  confirmedStop,
  sendStopped,
  sessionHold,
  TICK_MS,
  type AutopilotQuestionSessions
} from './session-hold'

/** So viele vollständige Lesungen müssen eine Unterhaltung vermissen, bis sie als gelöscht gilt (etwa 30 s). */
const MISSING_SCANS = 20

/** Was `publish` meldet; `untouched`: Es wurde sicher nichts geschrieben. */
export type Published = ChatWriteResult & { untouched?: true }

type Dependencies = {
  runs: AutopilotQuestionRuns
  sessions: AutopilotQuestionSessions
  inbox: {
    subscribe(
      root: AbsolutePath,
      receive: (snapshot: InboxSnapshot) => void
    ): Disposable & { read(): Promise<InboxSnapshot> }
  }
  /** Ist der Lauf des Autopiloten, der die Frage stellte, zu Ende? Dann rührt Minimap die Session nicht mehr an. */
  ended?: (root: AbsolutePath, run: AutopilotQuestionRun) => boolean
}

export function createAutopilotQuestions({ runs, sessions, inbox, ended = () => false }: Dependencies) {
  const watchers = new Map<AbsolutePath, { count: number; dispose(): void }>()
  /** Fragen, die dieser Prozess gerade beantwortet; je Frage eine Antwort zur Zeit, und der Takt lässt sie liegen. */
  const answering = new Map<string, Promise<unknown>>()
  /** Läufe, die dieser Prozess gerade fortsetzt; ein anderer in `resuming` stammt aus einem früheren. */
  const resumingHere = new Set<string>()
  /** Wie viele vollständige Lesungen die Unterhaltung eines Laufs schon vermissen. */
  const missing = new Map<string, number>()
  const failures = questionFailures(runs)
  const hold = sessionHold<AutopilotQuestionRun>({
    sessions,
    update: (root, run, change) => runs.update(root, run, change),
    asQuestion: (run) => run,
    keyOf: ({ questionId }) => questionId
  })

  /** Beendet den Lauf; die Unterhaltung erfährt einen Grund. */
  async function finish(
    root: AbsolutePath,
    run: AutopilotQuestionRun,
    change: Pick<AutopilotQuestionRun, 'phase' | 'failure'>
  ): Promise<void> {
    await runs.update(root, run, change)
    hold.forget(run)
    missing.delete(run.questionId)
    await failures.changed(root)
  }

  /** `false`: Sicher nichts gesendet, der Lauf wartet weiter. */
  async function sendAnswer(root: AbsolutePath, run: AutopilotQuestionRun, live: () => boolean): Promise<boolean> {
    resumingHere.add(run.questionId)
    try {
      // Vor dem Prozessstart speichern: Ein Absturz darf die Antwort kein zweites Mal einspeisen.
      if (!(await runs.update(root, run, { phase: 'resuming' }))) return true
      const sending = { ...run, phase: 'resuming' as const }
      const after = afterResume(await sendStopped(sessions, root, sending, live))
      await runs.update(root, sending, after)
      await failures.changed(root)
      return after.phase !== 'waiting'
    } finally {
      resumingHere.delete(run.questionId)
    }
  }

  /** Ein Schritt mit der Session; `false`, wenn der Lauf so nicht weiterkommt. */
  async function advance(root: AbsolutePath, run: AutopilotQuestionRun, live: () => boolean): Promise<boolean> {
    const observed = await sessions.inspect(root, run)
    if (!live()) return true
    hold.seen(run, observed)
    if (run.phase === 'active') {
      if (observed.state === 'free') await hold.holdFree(root, run, observed.attachId, live)
      if (observed.state === 'stopped') await runs.update(root, run, { phase: 'waiting', stoppedId: observed.attachId })
      return observed.state !== 'unknown'
    }
    if (!confirmedStop(run, observed)) return hold.revived(root, run, observed)
    if (run.phase !== 'holding') return sendAnswer(root, run, live)
    await runs.update(root, run, { phase: 'waiting' })
    return true
  }

  /** Vermisst eine vollständige Lesung die Unterhaltung, zählt sie; nach `MISSING_SCANS` wartet niemand mehr auf sie. */
  async function miss(root: AbsolutePath, run: AutopilotQuestionRun, snapshot: InboxSnapshot): Promise<void> {
    if (!missingFrom(run, snapshot)) return
    const scans = (missing.get(run.questionId) ?? 0) + 1
    missing.set(run.questionId, scans)
    if (scans >= MISSING_SCANS) await finish(root, run, { phase: 'dismissed' })
  }

  /** Wie der beantwortete Lauf endet, wenn er nicht mehr weiterkommt, statt still zu warten; sonst `undefined`. */
  function stalled(run: AutopilotQuestionRun, moved: boolean) {
    if (moved) hold.moved(run)
    if (run.phase === 'holding') return undefined
    const end = hold.gaveUp(run)
    if (end || hold.isLost(run)) return end
    return !moved && hold.expired(run) ? { phase: 'uncertain' as const } : undefined
  }

  /**
   * Endet der Lauf ohne weiteren Schritt mit der Session, oder wartet er auf die Antwort? Sonst der Stand seiner Frage,
   * auf den der Schritt baut.
   */
  async function toMove(root: AbsolutePath, run: AutopilotQuestionRun, snapshot: InboxSnapshot) {
    const state = questionState(run, snapshot)
    if (ended(root, run)) {
      const unsent = state === 'answered' && { failure: 'run-ended' as const }
      return void (await finish(root, run, { phase: 'dismissed', ...unsent }))
    }
    if (!state) return void (await miss(root, run, snapshot))
    missing.delete(run.questionId)
    if (state === 'closed') return void (await finish(root, run, { phase: 'dismissed' }))
    return run.phase === 'waiting' && state !== 'answered' ? undefined : state
  }

  /** Ein Schritt für einen Lauf, dessen Frage `state` ist; `false`, wenn er so nicht weiterkommt. */
  async function move(
    root: AbsolutePath,
    run: AutopilotQuestionRun,
    state: 'open' | 'answered',
    newest: () => InboxSnapshot | undefined
  ): Promise<boolean> {
    // Es gilt, solange die Frage auf dem neuesten Stand noch so steht; eine andere Nachricht ändert daran nichts.
    const live = () => {
      const now = newest()
      return !!now && questionState(run, now) === state && !ended(root, run)
    }
    const leased = await sessions.lease(run.sessionId, () => advance(root, run, live))
    if (leased !== undefined) return leased
    // Ein Terminal der App hängt an der Session: Bis zur Antwort bleibt es stehen.
    return (state === 'open' && run.phase === 'active') || hold.takeOver(root, run, live)
  }

  async function step(root: AbsolutePath, run: AutopilotQuestionRun, newest: () => InboxSnapshot | undefined) {
    if (run.phase === 'resuming') {
      if (!resumingHere.has(run.questionId)) await finish(root, run, { phase: 'uncertain' })
      return
    }
    const snapshot = newest()
    const state = snapshot && (await toMove(root, run, snapshot))
    if (!state) return
    const moved = await move(root, run, state, newest)
    if (state === 'open') return void (moved && hold.moved(run))
    const end = stalled(run, moved)
    if (!end) return
    // Der Schritt eben kann den Lauf geändert haben, etwa zurück nach `waiting`.
    const current = await runs.find(root, run.questionId)
    if (current && !finishedQuestion(current)) await finish(root, current, end)
  }

  async function tick(root: AbsolutePath, newest: () => InboxSnapshot | undefined) {
    for (const run of await runs.list(root)) {
      if (!newest()) return
      if (!finishedQuestion(run) && !answering.has(run.questionId))
        // Ein unlesbarer Lauf hält die anderen nicht auf; der nächste Takt versucht es wieder.
        await step(root, run, newest).catch(() => undefined)
    }
  }

  function watch(root: AbsolutePath): Disposable {
    let snapshot: InboxSnapshot | undefined
    let live = true
    let reading = false
    const next = async () => {
      if (!live || !snapshot || reading) return
      reading = true
      await tick(root, () => (live ? snapshot : undefined)).catch(() => undefined)
      reading = false
    }
    function receive(received: InboxSnapshot): void {
      if (snapshot && snapshot.revision > received.revision) return
      snapshot = received
      void next()
    }
    const subscription = inbox.subscribe(root, receive)
    const read = () =>
      void subscription
        .read()
        .then(receive)
        .catch(() => undefined)
    read()
    // Fehlt eine Unterhaltung, zählt nur eine neue Lesung der Platte; sie stößt den Takt selbst an.
    const timer = setInterval(() => (missing.size ? read() : void next()), TICK_MS)
    timer.unref()
    return {
      dispose() {
        live = false
        clearInterval(timer)
        subscription.dispose()
      }
    }
  }

  /** Speichert den Beleg vor dem Veröffentlichen. Scheitert es und gab es schon einen, gilt wieder der frühere. */
  async function publishWith(
    root: AbsolutePath,
    run: AutopilotQuestionRun,
    answer: NonNullable<AutopilotQuestionRun['answer']>,
    publish: () => Promise<Published>
  ): Promise<Published> {
    if (run.phase === 'resuming' || !(await runs.update(root, run, { answer }).catch(() => false)))
      return { reason: 'failed' }
    const result = await publish()
    // Kann die Datei doch entstanden sein, bleibt der erste Beleg: Sonst gälte die eigene Antwort als fremd.
    if ('reason' in result && (run.answer || result.untouched))
      await runs.update(root, { ...run, answer }, { answer: run.answer })
    return result
  }

  return {
    failures,

    follow(root: AbsolutePath): Disposable {
      const current = watchers.get(root) ?? { count: 0, ...watch(root) }
      watchers.set(root, current)
      current.count++
      let disposed = false
      return {
        dispose() {
          if (disposed) return
          disposed = true
          if (--current.count !== 0) return
          watchers.delete(root)
          current.dispose()
        }
      }
    },

    /**
     * Beantwortet die Frage eines bekannten Laufs: erst der Beleg, dann `publish`. `run-ended`: Der Lauf wartet nicht
     * mehr, die Antwort käme bei niemandem an. `undefined`: Die Frage gehört zu keinem Lauf. In beiden Fällen lief
     * `publish` nicht.
     */
    async answer(
      root: AbsolutePath,
      snapshot: InboxSnapshot,
      question: InboxMessage,
      answer: NonNullable<AutopilotQuestionRun['answer']>,
      publish: () => Promise<Published>
    ): Promise<Published | undefined> {
      const before = answering.get(question.id)
      const work = (async () => {
        await before
        const run = await runs.find(root, question.id).catch(() => undefined)
        if (!run || !matchesQuestion(run, snapshot, question)) return undefined
        if (finishedQuestion(run) || ended(root, run)) return { reason: 'run-ended' as const }
        return publishWith(root, run, answer, publish)
      })()
      const settled = work.catch(() => undefined)
      answering.set(question.id, settled)
      try {
        return await work
      } finally {
        if (answering.get(question.id) === settled) answering.delete(question.id)
      }
    }
  }
}

export type AutopilotQuestions = ReturnType<typeof createAutopilotQuestions>

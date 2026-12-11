import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { INBOX_OWNER, openQuestions } from '../../shared/agent-inbox/questions'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { AttachId } from '../../shared/claude/claude-cli'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { Disposable } from '../ports/disposable'

type BackgroundState = { state: 'free' | 'stopped'; attachId: AttachId } | { state: 'busy' | 'unknown' }
export interface AutopilotQuestionSessions {
  lease<T>(id: SessionId, operation: () => Promise<T>): Promise<T | undefined>
  inspect(root: AbsolutePath, run: AutopilotQuestionRun): Promise<BackgroundState>
  stop(run: AutopilotQuestionRun, attachId: AttachId): Promise<boolean>
  resume(root: AbsolutePath, run: AutopilotQuestionRun, live: () => boolean): Promise<boolean>
}

function matches(run: AutopilotQuestionRun, snapshot: InboxSnapshot, question: InboxMessage): boolean {
  const claimed = [question.threadId, question.id, snapshot.checkout, question.sessionId, question.from]
  const owned = [run.threadId, run.questionId, run.checkout, run.sessionId, run.actor]
  return owned.every((value, index) => value === claimed[index]) && requestedBy(run, question)
}

function requestedBy(run: AutopilotQuestionRun, question: InboxMessage): boolean {
  return (
    run.actor !== INBOX_OWNER &&
    question.to.includes(INBOX_OWNER) &&
    question.kind === 'question' &&
    Date.parse(question.createdAt) >= run.startedAt &&
    question.references.some((reference) => reference.kind === 'ticket' && reference.path === run.ticket)
  )
}

type Dependencies = {
  runs: AutopilotQuestionRuns
  sessions: AutopilotQuestionSessions
  inbox: {
    subscribe(
      root: AbsolutePath,
      receive: (snapshot: InboxSnapshot) => void
    ): Disposable & { read(): Promise<InboxSnapshot> }
  }
}

type Bound = {
  root: AbsolutePath
  snapshot: InboxSnapshot
  question: InboxMessage
  open: boolean
  live: () => boolean
}

function publishedAnswer(snapshot: InboxSnapshot, run: AutopilotQuestionRun, question: InboxMessage): boolean {
  const answer = run.answer
  if (!answer) return false
  const thread = snapshot.threads.find(({ id }) => id === run.threadId)
  return !!thread?.messages.some(
    (message) => message.id === answer.id && message.body === answer.body && actorAnswered(message, question, run.actor)
  )
}

function actorAnswered(message: InboxMessage, question: InboxMessage, actor: string): boolean {
  return (
    message.from === INBOX_OWNER &&
    message.questionAction === 'answer' &&
    message.kind === 'response' &&
    message.replyTo === question.id &&
    message.correlationId === question.correlationId &&
    message.to.includes(actor)
  )
}

function eligibleRun(run: AutopilotQuestionRun, { snapshot, question, open, live }: Bound): boolean {
  if (!live() || !matches(run, snapshot, question)) return false
  const answered = publishedAnswer(snapshot, run, question)
  if (run.phase === 'waiting') return answered
  return (open || answered) && (run.phase === 'active' || run.phase === 'holding')
}

async function leaseQuestion({ runs, sessions }: Dependencies, target: Bound): Promise<void> {
  const { root, question, live } = target
  const run = await runs.find(root, question.id)
  if (!run || !eligibleRun(run, target)) return
  await sessions.lease(run.sessionId, async () => {
    const current = await runs.find(root, question.id)
    if (!current || !eligibleRun(current, target)) return
    await advance({ runs, sessions }, root, current, live)
  })
}

async function advance(
  { runs, sessions }: Pick<Dependencies, 'runs' | 'sessions'>,
  root: AbsolutePath,
  run: AutopilotQuestionRun,
  live: () => boolean
): Promise<void> {
  const observed = await sessions.inspect(root, run)
  if (!live()) return
  switch (run.phase) {
    case 'active':
      if (observed.state === 'free') await holdFree({ runs, sessions }, root, run, observed.attachId, live)
      break
    case 'holding':
      if (confirmedStop(run, observed)) await runs.update(root, run, { phase: 'waiting' })
      break
    case 'waiting':
      if (run.answer && confirmedStop(run, observed)) await sendAnswer({ runs, sessions }, root, run, live)
      break
    case 'resuming':
    case 'resumed':
    case 'uncertain':
      break
  }
}

function confirmedStop(run: AutopilotQuestionRun, observed: BackgroundState): boolean {
  return observed.state === 'stopped' && observed.attachId === run.stoppedId
}

async function holdFree(
  { runs, sessions }: Pick<Dependencies, 'runs' | 'sessions'>,
  root: AbsolutePath,
  run: AutopilotQuestionRun,
  attachId: AttachId,
  live: () => boolean
): Promise<void> {
  const holding = { ...run, phase: 'holding' as const, stoppedId: attachId }
  // Die Vormerkung bleibt beim Abgleich des Wächters ein offener Lauf.
  if (!(await runs.update(root, run, { phase: holding.phase, stoppedId: attachId }))) return
  const fresh = await sessions.inspect(root, holding)
  if (!live() || fresh.state !== 'free' || fresh.attachId !== attachId) {
    await runs.update(root, holding, { phase: 'active', stoppedId: undefined })
    return
  }
  if (!(await sessions.stop(holding, attachId).catch(() => false))) {
    await runs.update(root, holding, { phase: 'uncertain' })
  }
}

async function sendAnswer(
  { runs, sessions }: Pick<Dependencies, 'runs' | 'sessions'>,
  root: AbsolutePath,
  run: AutopilotQuestionRun,
  live: () => boolean
): Promise<void> {
  // Vor dem Prozessstart speichern: Ein Absturz darf die Antwort kein zweites Mal einspeisen.
  if (!(await runs.update(root, run, { phase: 'resuming' }))) return
  const sending = { ...run, phase: 'resuming' as const }
  const fresh = await sessions.inspect(root, sending)
  const continued =
    live() && confirmedStop(sending, fresh) && (await sessions.resume(root, sending, live).catch(() => false))
  await runs.update(root, sending, { phase: continued ? 'resumed' : 'uncertain' })
}

function* watchedQuestions(snapshot: InboxSnapshot) {
  for (const thread of snapshot.threads) {
    if (thread.lifecycle !== 'open') continue
    const open = new Set(openQuestions(thread.messages).map(({ id }) => id))
    for (const question of thread.messages) {
      if (question.kind === 'question' && question.sessionId) yield { question, open: open.has(question.id) }
    }
  }
}

export function createAutopilotQuestions(deps: Dependencies) {
  const watchers = new Map<AbsolutePath, { count: number; dispose(): void }>()

  function watch(root: AbsolutePath): Disposable {
    let snapshot: InboxSnapshot | undefined
    let live = true
    let reading = false
    const tick = async () => {
      if (!live || !snapshot || reading) return
      reading = true
      try {
        const current = snapshot
        const unchanged = () =>
          live && snapshot?.checkout === current.checkout && snapshot?.revision === current.revision
        for (const item of watchedQuestions(current)) {
          if (!unchanged()) break
          await leaseQuestion(deps, { root, snapshot: current, ...item, live: unchanged })
        }
      } catch {
        // Ein unlesbarer Lauf kann weder angehalten noch fortgesetzt werden.
      } finally {
        reading = false
      }
    }
    function receive(next: InboxSnapshot): void {
      if (snapshot && snapshot.revision > next.revision) return
      snapshot = next
      void tick()
    }
    const subscription = deps.inbox.subscribe(root, receive)
    void subscription
      .read()
      .then(receive)
      .catch(() => undefined)
    const timer = setInterval(() => void tick(), 1500)
    timer.unref()
    return {
      dispose() {
        live = false
        clearInterval(timer)
        subscription.dispose()
      }
    }
  }

  return {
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

    async owns(root: AbsolutePath, snapshot: InboxSnapshot, question: InboxMessage): Promise<boolean> {
      const run = await deps.runs.find(root, question.id).catch(() => undefined)
      return !!run && matches(run, snapshot, question)
    },

    async prepareAnswer(
      root: AbsolutePath,
      snapshot: InboxSnapshot,
      question: InboxMessage,
      answer: { id: string; body: string }
    ): Promise<boolean> {
      for (let attempt = 0; attempt < 2; attempt++) {
        const run = await deps.runs.find(root, question.id).catch(() => undefined)
        if (!run || !matches(run, snapshot, question)) return false
        if (run.answer) return run.answer.id === answer.id && run.answer.body === answer.body
        if (await deps.runs.update(root, run, { answer }).catch(() => false)) return true
      }
      return false
    }
  }
}

export type AutopilotQuestions = ReturnType<typeof createAutopilotQuestions>

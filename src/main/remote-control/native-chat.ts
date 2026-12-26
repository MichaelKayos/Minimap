/**
 * Ein nativer Chat eines offenen Projekts vom Handy: was es davon sieht, und was der Rechner von ihm annimmt. Jede
 * Eingabe ist an den Stand gebunden, den das Handy zeigte.
 */
import type { RemoteAction, RemoteReceipt, RemoteView } from '../../shared/remote'
import { attachmentsOf, type RemoteAttached } from '../../shared/remote/images'
import { contextOf, endingOf, messageVersion, runningState } from '../../shared/remote/native-state'
import type { NativeReason } from '../../shared/sessions/native-reason'
import { allowsAll } from '../../shared/sessions/native-grants'
import { nativeStatus } from '../../shared/sessions/native-session'
import { archiveTree, startNative, type NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import { treePage } from './branches'
import { ideaDraft } from './idea-draft'
import { goesOn } from './resting'
import { optionsFor } from './run-options'
import { startWaiting } from './waiting-start'
import type { WaitingMessages } from './waiting-messages'
import type { IdeaPublisher } from './idea-publisher'
import type { ReadsImages } from './image-models'
import type { NativeItem, RemoteSources } from './sources'

/** Wie lange der laufende Auftrag schon dauert; nach einem Neustart der App ist sein Beginn unbekannt. */
function runningFor({ snapshot, entry }: NativeItem): number | undefined {
  const turn = snapshot.phase === 'active' ? entry.conversation.history.at(-1) : undefined
  const started = turn?.events.find(({ kind }) => kind === 'started')
  const at = started && turn?.observed?.[started.sequence]
  return at === undefined ? undefined : Math.max(0, Date.now() - at)
}

/** Warum der Chat etwas nicht annahm, in den Gründen des Handys. */
function receipt(result: { value: unknown } | { reason: NativeReason }): RemoteReceipt {
  if ('value' in result) return { value: true }
  const { reason } = result
  if (reason === 'busy' || reason === 'folder-busy') return { reason: 'busy' }
  return { reason: reason === 'wrong-run' || reason === 'wrong-request' ? 'changed' : 'failed' }
}

export function nativeAccess(
  sessions: NativeSessions,
  item: NativeItem,
  current: () => boolean,
  {
    promptText,
    files,
    publisher,
    readsImages,
    waiting,
    held,
    authorized
  }: Pick<RemoteSources, 'promptText' | 'files'> & {
    publisher: IdeaPublisher
    readsImages: ReadsImages
    waiting: WaitingMessages
    /** Der Autopilot arbeitet inzwischen in ihrem Pull Request. */
    held: () => Promise<boolean>
    /** Das Gerät ist noch gekoppelt und die Freigabe an. */
    authorized: () => boolean
  },
  gate?: ContextGate
) {
  /** Beendet, aber nur bis zur nächsten Nachricht: was im Gesprächsbaum steht oder eine Idee ist (`goesOn`). */
  const resting = () => item.snapshot.phase === 'ended' && goesOn(item)
  const status = () => (resting() ? 'free' : nativeStatus(item.snapshot))
  /** Ein Auftrag läuft, und niemand hat schon sein Ende verlangt. */
  const working = () => status() === 'running' && item.snapshot.phase === 'active' && !item.snapshot.control
  const steers = () => !!sessions.providerFor(item.snapshot.providerId)?.steer
  const writable = () => status() === 'free' || (working() && steers())
  /** Der Anbieter nimmt im Lauf nichts an: Die Nachricht wartet hier auf sein Ende. */
  const queues = () => working() && !steers()
  return {
    async read(): Promise<RemoteView | undefined> {
      const { idea, cwd } = item.entry
      const draft = idea && (await ideaDraft(files, cwd, idea))
      const before = messageVersion(item)
      const options = await optionsFor(item, sessions)
      const provider = sessions.providerFor(item.snapshot.providerId)
      const images = options && (await readsImages(provider, options.model, item.snapshot.sessionId))
      if (!current()) return
      const ending = endingOf(item.snapshot)
      const runMs = runningFor(item)
      return {
        sequence: before,
        ...runningState(item.snapshot),
        ...(draft && { draft, publication: publisher.stateOf(item) }),
        status: status(),
        history: treePage(sessions, item, promptText),
        ...(ending && { ending }),
        ...(runMs !== undefined && { runMs }),
        ...contextOf(item.snapshot),
        ...(options?.profile === 'approval' && options.shell && { allowsAll: allowsAll(item.grants()) }),
        ...(images !== undefined && { images }),
        ...(resting() && { restarts: true as const }),
        ...(options && queues() && { queues: true as const }),
        ...waiting.viewOf(item),
        writable: !!options && writable() && before === messageVersion(item)
      }
    },
    async act(input: RemoteAction): Promise<RemoteReceipt> {
      const state = item.snapshot
      if (input.decision === 'key' || input.decision === 'type') return { reason: 'unsuited' }
      if (!current()) return { reason: 'gone' }
      // Eine Einstellung des Chats, keine Antwort: Sie hängt nicht am gezeigten Stand.
      if (input.decision === 'archive') return receipt(await archiveTree(sessions, item))
      if (input.decision === 'withdraw') return waiting.withdraw(item, input.message)
      if (input.decision === 'go-on') return waiting.goOn(item)
      if (input.decision === 'allow-all') return receipt(item.allowAll(input.on))
      if (state.phase !== 'active' || state.runId !== input.runId) return { reason: 'changed' }
      // Der Lauf genügt als Bindung: Was er inzwischen schrieb, ändert nichts daran, dass er anhalten soll.
      if (input.decision === 'interrupt')
        return receipt(await item.interrupt({ sessionId: state.sessionId, runId: state.runId }))
      if (messageVersion(item) !== input.sequence) return { reason: 'changed' }
      const request = state.pending.find(
        (value) => value.requestId === input.requestId && value.actionId === input.actionId
      )
      if (!request) return { reason: 'changed' }
      const { subject, actionId, requestId } = request
      const target = { sessionId: state.sessionId, runId: state.runId, subject, actionId, requestId }
      const answer = await item.answer(
        input.decision === 'reply'
          ? { ...target, decision: input.decision, text: input.text }
          : { ...target, decision: input.decision },
        current
      )
      return receipt(answer)
    },
    async send(
      prompt: string,
      sequence: number,
      mayStart = () => true,
      attached?: RemoteAttached
    ): Promise<RemoteReceipt> {
      const state = item.snapshot
      if (!current()) return { reason: 'gone' }
      if (messageVersion(item) !== sequence) return { reason: 'changed' }
      if (queues()) {
        if (!(await optionsFor(item, sessions))) return { reason: 'unsuited' }
        if (!current() || messageVersion(item) !== sequence || !queues()) return { reason: 'changed' }
        const start = startWaiting(item, {
          sessions,
          prompt,
          attached,
          current,
          held,
          authorized,
          mayStart,
          gate,
          promptText
        })
        return waiting.add(item, { text: prompt, attached, start })
      }
      // In einen laufenden Auftrag lässt sich nur Text nachreichen.
      if (!writable() || (resting() && !mayStart()) || (attached && state.phase === 'active'))
        return { reason: 'unsuited' }
      const options = await optionsFor(item, sessions)
      const valid = () => current() && messageVersion(item) === sequence && writable()
      if (!options) return { reason: 'unsuited' }
      if (!valid()) return { reason: current() ? 'changed' : 'gone' }
      if (state.phase === 'active')
        return receipt(await item.steer({ sessionId: state.sessionId, runId: state.runId, text: prompt }))
      const start = async (expectedSequence: number, still: () => boolean): Promise<RemoteReceipt> => {
        const started = await startNative(
          item,
          {
            sessionId: state.sessionId,
            commandId: crypto.randomUUID(),
            expectedSequence,
            options,
            prompt,
            ...attachmentsOf(attached ?? {})
          },
          { gate, current: still, permission: still, promptText }
        )
        // Vor der Übergabe abgelehnt: ein Anhang, das der Anbieter oder das Modell nicht nimmt.
        const refused = 'reason' in started && (started.reason === 'unsupported' || started.reason === 'invalid')
        return attached && refused ? { reason: 'unsuited' } : receipt(started)
      }
      if (!resting()) return start(sequence, valid)
      const resumed = await item.resume()
      if ('reason' in resumed) return receipt(resumed)
      const version = messageVersion(item)
      return start(version, () => current() && mayStart() && messageVersion(item) === version && writable())
    }
  }
}

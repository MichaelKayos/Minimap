/**
 * Aus einer Idee wird ein Draft-PR (remote-control/22): erst auf Antippen, genau einer. Danach führt Minimap ihn nach,
 * sobald der Agent etwas fragt oder fertig ist, auch wenn die Freigabe inzwischen aus ist. Je Idee läuft nur ein Auftrag.
 */
import type { SessionId } from '../../shared/brands'
import { processLanguage } from '../../shared/i18n/current'
import { remoteText } from '../../shared/i18n/remote'
import type { HandoverRefusal } from '../../shared/pull-request-handover'
import type { IdeaPlace, PublishReason, RemotePublication } from '../../shared/remote/publish'
import { draftSection } from '../../shared/remote/pull-body'
import { nativeStatus } from '../../shared/sessions/native-session'
import { nativeName } from '../../shared/sessions/native-name'
import { startOf } from '../../shared/util/cut-text'
import type { PublishReply } from '../ports/idea-publish'
import type { NativeSessions } from '../sessions'
import { ideaFiles } from './idea-draft'
import type { NativeItem, RemoteSources } from './sources'

const TITLE_CHARS = 200
/** Danach steht im Worktree vielleicht ein neuer Stand des Entwurfs. */
const settled: readonly string[] = ['completed', 'failed', 'interrupted']

export type IdeaPublisher = ReturnType<typeof ideaPublisher>

export function ideaPublisher(
  sessions: Pick<NativeSessions, 'observe' | 'find' | 'overview'>,
  sources: Pick<RemoteSources, 'files' | 'publish'>
) {
  /** Der letzte Auftrag je Idee; der nächste beginnt erst danach. */
  const last = new Map<SessionId, Promise<unknown>>()
  const waiting = new Set<SessionId>()
  const running = new Map<SessionId, number>()
  const problems = new Map<SessionId, PublishReason>()
  const listeners = new Set<() => void>()
  const tell = () => {
    for (const listener of listeners) listener()
  }

  async function perform(
    item: NativeItem,
    place: IdeaPlace,
    create: boolean,
    allowed: () => boolean
  ): Promise<PublishReply<number>> {
    const { files, publish: port } = sources
    const { idea, cwd, environment, title, conversation } = item.entry
    if (!idea || !port || cwd === environment) return { reason: 'gone' }
    const { draft, title: planned, paths } = await ideaFiles(files, cwd, idea)
    const t = remoteText(processLanguage()).idea
    const name = startOf(
      (planned ?? nativeName(title, conversation.history[0]?.prompt) ?? idea.area).replace(/\s+/g, ' ').trim(),
      TITLE_CHARS
    )
    const { repository, isPublic } = place
    const done = await port.publish(cwd, {
      repository,
      isPublic,
      area: idea.area,
      title: name,
      message: t.commit(name),
      section: draftSection(draft, paths, t),
      create,
      allowed
    })
    if ('value' in done && done.value !== idea.pull?.number)
      // Scheitert das Sichern, findet der nächste Versuch ihn an seinem Branch wieder.
      sessions.overview.linkPull(environment, item.snapshot.sessionId, { number: done.value, repository, isPublic })
    return done
  }

  /** Reiht den Auftrag ein und merkt sich, woran er scheiterte. */
  function queue(id: SessionId, work: () => Promise<PublishReply<number>>): Promise<PublishReply<number>> {
    const before = last.get(id) ?? Promise.resolve()
    running.set(id, (running.get(id) ?? 0) + 1)
    const own = before.then(work).catch((): PublishReply<number> => ({ reason: 'github' }))
    const ended = own.then((result) => {
      const left = (running.get(id) ?? 1) - 1
      if (left) running.set(id, left)
      else running.delete(id)
      if ('reason' in result) problems.set(id, result.reason)
      else problems.delete(id)
      if (last.get(id) === ended) last.delete(id)
      tell()
      return result
    })
    last.set(id, ended)
    tell()
    return ended
  }

  /** Führt den Pull Request nach. Wartet schon ein solcher Auftrag, nimmt er den neuen Stand mit. */
  function follow(item: NativeItem): void {
    const { sessionId } = item.snapshot
    const pull = item.entry.idea?.pull
    if (!pull || waiting.has(sessionId)) return
    waiting.add(sessionId)
    void queue(sessionId, () => {
      waiting.delete(sessionId)
      return perform(item, pull, false, () => true)
    })
  }
  const observing = sessions.observe(({ environment }, happening) => {
    const { kind } = happening
    const asks = kind === 'requested' && happening.request.kind === 'question'
    if (!asks && !settled.includes(kind)) return
    const found = sessions.find(environment, happening.sessionId as SessionId)
    if ('value' in found) follow(found.value)
  })

  return {
    async place({ entry }: NativeItem): Promise<PublishReply<IdeaPlace>> {
      return entry.idea && sources.publish ? sources.publish.place(entry.cwd) : { reason: 'no-remote' }
    },
    /** `place`: was der Nutzer sah, als er zustimmte. */
    publish: (item: NativeItem, place: IdeaPlace, allowed: () => boolean) =>
      queue(item.snapshot.sessionId, () => perform(item, place, true, allowed)),
    stateOf({ entry, snapshot: { sessionId } }: NativeItem): RemotePublication {
      const number = entry.idea?.pull?.number
      const problem = problems.get(sessionId)
      if (running.has(sessionId)) return { ...(number && { number }), running: true }
      return { ...(number && { number }), ...(problem && { problem }) }
    },
    /** Führt den Pull Request ein letztes Mal nach, bevor ihn der Autopilot bekommt; auch, was vorher scheiterte. */
    async renew(item: NativeItem, pull: IdeaPlace): Promise<HandoverRefusal | undefined> {
      const { snapshot } = item
      const status = nativeStatus(snapshot)
      if (status === 'running' || status === 'needs-you' || running.has(snapshot.sessionId)) return 'busy'
      const done = await queue(snapshot.sessionId, () => perform(item, pull, false, () => true))
      // `handed`: Er ist schon übergeben, und das zweite Mal schadet nicht.
      if ('value' in done || done.reason === 'handed') return undefined
      return done.reason === 'signed-out' || done.reason === 'github' ? done.reason : 'unpushed'
    },
    onChanged(listener: () => void) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    dispose: () => observing.dispose()
  }
}

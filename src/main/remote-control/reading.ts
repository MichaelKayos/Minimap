/**
 * Sessions, in die das Handy nicht schreiben kann (remote-control/09): ihr Stand, worauf sie warten und ihr Verlauf.
 * Jedes Lesen prüft neu, ob das Handy die Session noch sehen darf. Zum Schreiben gibt es hier keinen Weg. Die Regeln für
 * Anbieter (`permitted`) sperren nur Start und Eingabe, nicht den Verlauf, wie in der App (`providers/policy.ts`).
 */
import type { RemoteHistory, RemoteView } from '../../shared/remote'
import type { HistoryEntry, Session } from '../../shared/session'
import { nativeStatus } from '../../shared/sessions/native-session'
import { historyInEnvironment, type NativeSessions } from '../sessions'
import { treePage } from './branches'
import { historyPage } from '../../shared/remote/history-page'
import { steadyHistory } from './history'
import { goesOn } from './resting'
import type { NativeItem, RemoteSources } from './sources'
import { stateOf } from '../../shared/remote/rows'
import type { remoteSessions, RemoteTarget } from './visible-sessions'

/**
 * Abstand zwischen zwei Lesungen derselben Session: ein Vielfaches ihrer Dauer, in diesen Grenzen. Eine Session, die
 * ständig schreibt, meldet sich mehrmals je Sekunde; ihr Transkript jedes Mal ganz zu lesen, belegte den Prozess.
 */
const REST_FACTOR = 4
const REST_MS = { least: 1_000, most: 3_000 }

export function remoteReading(
  sessions: NativeSessions,
  { list, promptText, clock }: RemoteSources,
  remote: Pick<ReturnType<typeof remoteSessions>, 'isOpen' | 'latest'>
) {
  const sessionHistory = steadyHistory((...args) => list.sessionHistory(...args))
  const rests = new Map<string, number>()
  /** Laufende Lesungen von Transkripten, je Session und Stand. */
  const running = new Map<string, Promise<HistoryEntry[] | undefined>>()

  /** Wartet, bis die Session wieder gelesen werden darf. Vor jeder Prüfung, damit danach nichts veraltet. */
  async function rest(id: string): Promise<void> {
    const wait = (rests.get(id) ?? 0) - clock.now()
    if (wait > 0) await clock.wait(wait)
  }
  function tire(id: string, began: number): void {
    const now = clock.now()
    for (const [known, until] of rests) if (until < now) rests.delete(known)
    rests.set(id, now + Math.min(REST_MS.most, Math.max(REST_MS.least, REST_FACTOR * (now - began))))
  }

  /** Der ganze Verlauf aus dem Transkript. Nichts, wenn er leer ist oder sich gerade nicht lesen lässt. */
  async function transcript(target: RemoteTarget): Promise<HistoryEntry[] | undefined> {
    const { id } = target.session
    const read = target.open
      ? historyInEnvironment(
          { cwdInEnvironment: list.cwdInEnvironment, historyOf: sessionHistory },
          target.environment.path,
          id
        )
      : sessionHistory(id, async () => !!(await remote.latest(target)))
    const history = await read.catch(() => undefined)
    return history && 'value' in history && history.value.length ? history.value : undefined
  }

  /**
   * Wer dieselbe Session liest, wartet auf das laufende Lesen. Schrieb sie seit dessen Beginn weiter (`latest`), liest er
   * selbst: Sonst fehlte ihm, was die Änderungsmeldung ankündigte. Ob ein Gerät die Antwort noch bekommt, prüft danach
   * der Server je Gerät.
   */
  function known(target: RemoteTarget, latest: Session): Promise<HistoryEntry[] | undefined> {
    const { open, environment } = target
    const key = JSON.stringify([latest.id, open, environment.path, latest.lastActivity, latest.status])
    const shared = running.get(key)
    if (shared) return shared
    const read = transcript(target).finally(() => running.delete(key))
    running.set(key, read)
    return read
  }

  /** Der native Chat hinter einer Session; nach seinem Ende nur noch, was weitergeht (`goesOn`), wie beim Schreiben. */
  function chatOf({ environment, session }: RemoteTarget): NativeItem | undefined {
    const found = sessions.find(environment.path, session.id)
    if ('reason' in found) return
    return found.value.snapshot.phase === 'ended' && !goesOn(found.value) ? undefined : found.value
  }

  /** Ein nativer Chat, dessen Projekt kein Fenster hat. */
  function closedChat(target: RemoteTarget): NativeItem | undefined {
    const item = remote.isOpen(target.environment.path) ? undefined : chatOf(target)
    return item?.snapshot.phase === 'ended' ? undefined : item
  }

  function chatView(target: RemoteTarget): RemoteView | undefined {
    const item = closedChat(target)
    if (!item) return
    const { environment, session } = target
    const latest = sessions.overview.list(environment.path).sessions.find(({ id }) => id === session.id) ?? session
    return {
      sequence: item.snapshot.sequence,
      status: nativeStatus(item.snapshot),
      ...stateOf(latest),
      closed: true,
      writable: false,
      history: treePage(sessions, item, promptText)
    }
  }

  async function read(target: RemoteTarget): Promise<RemoteView | undefined> {
    if (target.session.kind === 'native') return chatView(target)
    const { id } = target.session
    await rest(id)
    const began = clock.now()
    const latest = await remote.latest(target)
    if (!latest) return
    const history = await known(target, latest)
    tire(id, began)
    return {
      sequence: 0,
      status: latest.status ?? 'running',
      ...stateOf(latest),
      ...(!target.open && { closed: true }),
      writable: false,
      ...(history && { history: historyPage(history) })
    }
  }

  /** Die Seite vor dem Eintrag `before`, auf Antippen. */
  async function earlier(target: RemoteTarget, before: number): Promise<RemoteHistory | undefined> {
    if (target.session.kind === 'native') {
      const item = chatOf(target)
      return item && treePage(sessions, item, promptText, before)
    }
    const latest = await remote.latest(target)
    if (!latest) return
    const history = await known(target, latest)
    return history && historyPage(history, before)
  }

  return { read, earlier }
}

/**
 * Der Gesprächsbaum fürs Handy (remote-control/67, 68): der Verlauf eines Zweigs samt dem geerbten Teil, und die erste
 * Nachricht eines neuen. Das Handy nennt nur Kennungen; das Gespräch liest der Rechner, und es geht nur in den neuen Chat.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { composeBranch } from '../../shared/prompts/handover'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { RemoteOrigin, RemoteHistory, RemoteStartRefusal } from '../../shared/remote'
import { chatHistory } from '../../shared/remote/chat-history'
import { gistOfText } from '../../shared/remote/gist'
import { historyPage } from '../../shared/remote/history-page'
import type { HistoryEntry } from '../../shared/session'
import type { NativeOrigin } from '../../shared/sessions/native-branch'
import { nativeName } from '../../shared/sessions/native-name'
import { inheritedTalks, knownTalks, type KnownTalk, type NativeSessions } from '../sessions'
import type { FirstMessage } from './session-start'
import type { NativeItem } from './sources'
import type { RemoteTarget } from './visible-sessions'

type Find = Pick<NativeSessions, 'find'>

const entryIn = (sessions: Find, root: AbsolutePath) => (id: SessionId) => {
  const found = sessions.find(root, id)
  return 'value' in found ? found.value.entry : undefined
}

/** Ob der letzte Auftrag noch läuft. Er steht schon im Verlauf, bevor der Anbieter den Beginn meldet. */
const answering = (item: NativeItem): boolean =>
  item.snapshot.phase === 'active' || (item.running() && !item.entry.conversation.history.at(-1)?.events.length)

/** Die Aufträge, die zu Ende sind; der laufende zählt noch nicht. */
function finished(item: NativeItem) {
  const { history } = item.entry.conversation
  return answering(item) ? history.slice(0, -1) : history
}

const saidIn = ({ entry, turns }: KnownTalk, text: PromptTextOf): HistoryEntry[] =>
  chatHistory({ entry: { cwd: entry.cwd, conversation: { history: turns } } }, text)

/** Eine Seite des Verlaufs, bei einem Zweig mit dem geerbten Teil davor. */
export function treePage(sessions: Find, item: NativeItem, text: PromptTextOf, before?: number): RemoteHistory {
  const { entry } = item
  const inherited = inheritedTalks(entryIn(sessions, entry.environment), entry)
  const own: KnownTalk = { entry, turns: entry.conversation.history }
  const done = new Set(finished(item))
  const entries: HistoryEntry[] = []
  const turns: { at: number; turn: string }[] = []
  let begins = 0
  for (const talk of [...inherited, own]) {
    if (talk === own) begins = entries.length
    for (const turn of talk.turns) {
      entries.push(...saidIn({ entry: talk.entry, turns: [turn] }, text))
      if (talk !== own || done.has(turn)) turns.push({ at: entries.length, turn: turn.commandId })
    }
  }
  const page = historyPage(entries, before)
  const end = page.from + page.entries.length
  const ends = turns.filter(({ at }) => at > page.from && at <= end)
  return { ...page, ...(ends.length && { turns: ends }), ...(begins && { own: begins }) }
}

/** Der erste Satz der letzten Antwort ohne Auszeichnung, für den Knoten der Mindmap. */
export function gistOf(item: NativeItem, text: PromptTextOf): string | undefined {
  const last = item.entry.conversation.history.findLast((turn) => turn.events.some(({ kind }) => kind === 'text-delta'))
  if (!last) return undefined
  const said = saidIn({ entry: item.entry, turns: [last] }, text)
  const answer = said.findLast((entry) => entry.kind === 'message' && entry.role === 'assistant')
  return answer?.kind === 'message' ? gistOfText(answer.text) : undefined
}

/** Die erste Nachricht eines neuen Chats aus einem oder mehreren Chats im Projekt `root`, sonst der Grund. */
export function remoteBranches(
  sessions: Find,
  text: PromptTextOf,
  /** Die Session, die der Rechner diesem Handy unter der Kennung gezeigt hat. */
  targetOf: (id: string) => RemoteTarget | undefined
) {
  /** Eine frühere Stelle kann einem Vorgänger gehören: Dann zweigt der neue Chat dort ab. */
  function originAt(root: AbsolutePath, { session, turn }: RemoteOrigin): NativeOrigin | undefined {
    const target = targetOf(session)
    if (!target || target.environment.path !== root || target.session.kind !== 'native') return undefined
    const found = sessions.find(root, target.session.id)
    if ('reason' in found) return undefined
    const item = found.value
    const { sessionId } = item.snapshot
    if (turn === undefined) {
      const last = finished(item).at(-1)
      return { sessionId, ...(last && { turn: last.commandId }) }
    }
    if (finished(item).some(({ commandId }) => commandId === turn)) return { sessionId, turn }
    const owner = inheritedTalks(entryIn(sessions, root), item.entry).find(({ turns }) =>
      turns.some(({ commandId }) => commandId === turn)
    )
    return owner && { sessionId: owner.entry.conversation.snapshot.sessionId, turn }
  }

  /** Die Frage, an der ein Chat gerade arbeitet: Der Zweig kennt sie, die Antwort noch nicht. */
  function askedNow(root: AbsolutePath, { session, turn }: RemoteOrigin) {
    const target = turn === undefined ? targetOf(session) : undefined
    const found = target && sessions.find(root, target.session.id)
    if (!found || 'reason' in found || !answering(found.value)) return undefined
    const { entry } = found.value
    return { entry, turns: entry.conversation.history.slice(-1) }
  }

  return (branches: readonly RemoteOrigin[], root: AbsolutePath, prompt: string): FirstMessage | RemoteStartRefusal => {
    const origins = branches.flatMap((branch) => originAt(root, branch) ?? [])
    if (origins.length !== branches.length) return { reason: 'changed' }
    const open = branches.flatMap((branch) => askedNow(root, branch) ?? [])
    const talks = knownTalks(entryIn(sessions, root), origins).map((talk) => {
      const asked = open.filter(({ entry }) => entry === talk.entry).flatMap((item) => saidIn(item, text))
      const said = [
        ...saidIn(talk, text),
        ...asked.filter((entry) => entry.kind === 'message' && entry.role === 'user')
      ]
      return {
        title: nativeName(talk.entry.title, said.find((entry) => entry.kind === 'message')?.text) ?? '',
        said: said.flatMap((entry) =>
          entry.kind === 'message' && entry.text.trim() ? [{ own: entry.role === 'user', text: entry.text }] : []
        )
      }
    })
    const first = composeBranch(prompt, talks, text, branches.length > 1)
    return 'reason' in first ? first : { ...first, origins }
  }
}

/** Der Ordner, in dem ein Zweig arbeitet: der seines Vorgängers. */
export function folderOf(sessions: Find, target: RemoteTarget | undefined): AbsolutePath | undefined {
  if (target?.session.kind !== 'native') return undefined
  const found = sessions.find(target.environment.path, target.session.id)
  return 'value' in found ? found.value.entry.cwd : undefined
}

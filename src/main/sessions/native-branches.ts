import { sessionControl } from './session-control'
/**
 * Der Gesprächsbaum nativer Chats (remote-control/67, 68): was ein Zweig von seinen Vorgängern kennt, und das Archivieren
 * eines Chats mit allem, was aus ihm abzweigte. Kein Chat ist ein Sonderfall; auch der frühere Hauptchat ist einer.
 */
import type { SessionId } from '../../shared/brands'
import type { NativeOrigin } from '../../shared/sessions/native-branch'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeConversation } from './native-conversation'
import type { NativeSessions } from './native-sessions'
import type { NativeEntry } from './native-store'

/** Ein Chat und die Aufträge daraus, die ein anderer kennt. */
export interface KnownTalk {
  entry: NativeEntry
  turns: NativeEntry['conversation']['history']
}
type Find = (id: SessionId) => NativeEntry | undefined

/** Woraus der Chat entstand; bei älteren und am Rechner abgezweigten steht nur, aus welchem. */
export function originsOf({ branch, parentLink }: Pick<NativeEntry, 'branch' | 'parentLink'>): NativeOrigin[] {
  if (branch) return branch.from
  const linked = parentLink?.kind === 'handoff' || parentLink?.kind === 'fork'
  return linked ? [{ sessionId: parentLink.sessionId }] : []
}

/** So viele Aufträge reichen bis einschließlich `turn`. */
const reach = ({ conversation }: NativeEntry, turn: string | undefined): number =>
  turn === undefined ? 0 : conversation.history.findIndex(({ commandId }) => commandId === turn) + 1

/**
 * Jeder Chat, den Zweige an diesen Stellen kennen, vom ältesten zum jüngsten und jeder nur einmal, so weit der Zweig
 * reicht, der am meisten von ihm kennt.
 */
export function knownTalks(find: Find, origins: readonly NativeOrigin[]): KnownTalk[] {
  const reached = new Map<SessionId, number>()
  const found = new Map<SessionId, NativeEntry>()
  function add({ sessionId, turn }: NativeOrigin): void {
    const entry = find(sessionId)
    if (!entry) return
    const before = reached.get(sessionId)
    reached.set(sessionId, Math.max(before ?? 0, reach(entry, turn)))
    if (before !== undefined) return
    originsOf(entry).forEach(add)
    found.set(sessionId, entry)
  }
  origins.forEach(add)
  return [...found].map(([id, entry]) => ({
    entry,
    turns: entry.conversation.history.slice(0, reached.get(id))
  }))
}

/** Was der Verlauf eines Zweigs vor seinem eigenen zeigt; ein Zusammengeführter beginnt mit sich selbst. */
export function inheritedTalks(find: Find, entry: NativeEntry): KnownTalk[] {
  const origins = originsOf(entry)
  if (origins.length !== 1) return []
  const known: KnownTalk[] = []
  const seen = new Set<NativeEntry>([entry])
  for (let next: NativeOrigin | undefined = origins[0]; next;) {
    const parent = find(next.sessionId)
    if (!parent || seen.has(parent)) break
    seen.add(parent)
    known.unshift({ entry: parent, turns: parent.conversation.history.slice(0, reach(parent, next.turn)) })
    const above = originsOf(parent)
    next = above.length === 1 ? above[0] : undefined
  }
  return known
}

/** Der Chat und was aus ihm abzweigte. Ein Konzept steht für sich, und hinter schon Archiviertem ist Schluss, wie es das Handy zeigt. */
function withBranches(entries: readonly NativeEntry[], from: SessionId): Set<SessionId> {
  const ids = new Set([from])
  for (let size = 0; size !== ids.size;) {
    size = ids.size
    for (const entry of entries) {
      if (entry.idea || entry.archived) continue
      const [origin, ...more] = originsOf(entry)
      if (origin && !more.length && ids.has(origin.sessionId)) ids.add(entry.conversation.snapshot.sessionId)
    }
  }
  return ids
}

/** Legt einen Chat mit seinen Zweigen ins Archiv; arbeitet einer davon, bleibt alles stehen. */
export async function archiveTree(
  sessions: Pick<NativeSessions, 'relations' | 'find' | 'archive'>,
  { entry, snapshot }: Pick<NativeConversation, 'entry' | 'snapshot'>
): Promise<NativeReply<true>> {
  const root = entry.environment
  const all = sessions.relations(root)
  if ('reason' in all) return all
  const items = [...withBranches(all.value, snapshot.sessionId)].flatMap((id) => {
    const found = sessions.find(root, id)
    return 'value' in found && !found.value.entry.archived ? [found.value] : []
  })
  if (items.some((item) => item.running())) return { reason: 'busy' }
  // Die Zweige zuerst: Bricht es ab, steht nie ein Zweig ohne seinen Ursprung da.
  for (const item of items.reverse()) {
    const closed = item.snapshot.phase === 'ended' ? undefined : await sessionControl.stop('native', item)
    if (closed && 'reason' in closed) return closed
    const done = sessions.archive(root, item.snapshot.sessionId)
    if ('reason' in done) return { reason: done.reason === 'busy' ? 'busy' : 'storage' }
  }
  return { value: true }
}

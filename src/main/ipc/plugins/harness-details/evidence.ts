import { defaultPolicy, excluded, type LogPolicy } from '../../../../shared/sessions/log-policy'
import type { NativeSessions } from '../../../sessions'
import type { NativeEntry } from '../../../ports/native-history'
import type { AbsolutePath } from '../../../../shared/brands'
import type { Turn } from '../../../../shared/harness/turns'
import { diffLimit, previewDiff, type SavedDiff } from '../../../../shared/sessions/native-diff'
import type { ChangeFile } from '../../../../shared/sessions/native-changes'

function projection(files: ChangeFile[], stored: SavedDiff | undefined) {
  let remaining = diffLimit
  let archivedDiffs = 0
  const changes = files.map((file) => {
    const live = previewDiff(file, remaining)
    const saved = stored?.files.find((item) => item.sequence === live.sequence && item.path === live.path)
    if (saved) archivedDiffs++
    const chosen = saved ?? live
    const patch = chosen.patch.slice(0, remaining)
    remaining -= patch.length
    return { ...chosen, patch, clipped: chosen.clipped || patch.length < chosen.patch.length }
  })
  return { changes, archivedDiffs }
}
export async function attachEvidence(
  sessions: Pick<NativeSessions, 'find'>,
  root: AbsolutePath,
  entries: NativeEntry[],
  detail: Turn,
  policy: LogPolicy = defaultPolicy()
) {
  const session = entries.find((item) => item.conversation.snapshot.sessionId === detail.session)
  if (!session) return
  const turn = session.conversation.history[detail.ordinal - 1]
  if (!turn || !detail.tools) return
  const current = sessions.find(root, session.conversation.snapshot.sessionId)
  if ('reason' in current) return
  const evidence = await current.value.evidence(turn.commandId, detail.revision)
  if (!evidence) return
  const stored = session.verifiedDiffs?.find((item) => item.commandId === turn.commandId)
  const files = evidence.files.filter(
    (file) => !excluded(policy, file.entry) && !session.omittedDiffs?.some((seq) => seq === file.sequence)
  )
  detail.omitted = files.length !== evidence.files.length
  Object.assign(detail, projection(files, stored))
  detail.incomplete = evidence.partial
}

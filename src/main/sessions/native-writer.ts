import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { SessionOwnership, WriterLease } from '../providers'
import type { NativeReply, NativeAgentProvider } from '../ports/native-agent-provider'
import type { NativeFolders } from '../ports/native-folders'
import type { NativeEntry } from './native-store'
import type { Disposable } from '../ports/disposable'

export async function claimConversationFolder(
  folders: NativeFolders,
  entry: NativeEntry,
  writer: boolean,
  attended: boolean,
  closing: () => boolean
): Promise<NativeReply<Disposable>> {
  const { environment, folder, cwd } = entry
  const canShare = () => {
    const state = entry.conversation.snapshot
    return !closing() && state.phase === 'active' && !state.control
  }
  const claim =
    writer && attended
      ? await folders.claim(environment, folder, true, {
          kind: 'chat',
          label: entry.conversation.snapshot.sessionId,
          attended: true,
          canShare
        })
      : await folders.claim(environment, folder, writer)
  if ('reason' in claim) return claim
  if (claim.value.path === cwd) return claim
  claim.value.dispose()
  return { reason: 'missing-folder' }
}

/** Das native Profil hat je Anbieter und Konto einen eigenen Speicher. Es ist nicht das CLI-Profil. */
export function nativeWriter(ownership: SessionOwnership, current: () => NativeSnapshot) {
  const { sessionId } = current()
  let lease: WriterLease | undefined
  let retiring = false
  // Ein abgebrochener Transport ist keine Bestätigung des Prozessendes.
  // Der Aufrufer wartet begrenzt, die Belegung selbst bleibt bis zur Bestätigung bestehen.
  async function retire(provider: NativeAgentProvider, folder: Disposable) {
    retiring = true
    const result = await provider.close(sessionId)
    if ('reason' in result) return
    folder.dispose()
    closed()
    retiring = false
  }
  function reserve() {
    const { providerId, accountId, threadId } = current()
    lease ??= ownership.reserve(sessionId, {
      provider: providerId,
      instance: providerId,
      scope: 'native',
      account: accountId,
      thread: threadId
    })
    return !!lease
  }
  function closed() {
    lease?.release(true)
    lease = undefined
  }
  /** Der Anbieter führt das Gespräch auf einem neuen Thread: Die Belegung folgt ihm. Ob er frei war. */
  function follow() {
    closed()
    return reserve()
  }
  // Ein fehlgeschlagener Wiederanbindungsversuch belegt kein Ende einer zuvor verlorenen Quelle.
  async function bind<T>(run: () => Promise<NativeReply<T>>): Promise<NativeReply<T>> {
    if (retiring) return { reason: 'busy' }
    const previous = lease
    if (!reserve()) return { reason: 'busy' }
    const reply = await run()
    if (
      'reason' in reply &&
      !previous &&
      !['connection-lost', 'unclear', 'timeout', 'invalid-result', 'storage'].includes(reply.reason)
    )
      closed()
    return reply
  }
  return { reserve, closed, follow, bind, retire, retiring: () => retiring }
}

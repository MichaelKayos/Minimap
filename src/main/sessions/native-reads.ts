/**
 * Die lesenden Anfragen einer nativen Session: Skills, Prüfung eines Ereignisses und die Dateien des
 * Arbeitsordners. Jede liest nur mit Freigabe und einem Lesezugriff auf den Ordner; entfällt die Freigabe
 * während des Lesens, verwirft sie das Ergebnis.
 */
import type { NativeReply, SkillCatalog, NativeAgentProvider } from '../ports/native-agent-provider'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { Disposable } from '../ports/disposable'
import type { NativeEntry } from './native-store'
import type { createReview } from './native-review'
import { workspaceFiles, type ContextFiles } from './native-context'

interface ReadParts {
  entry: NativeEntry
  provider: NativeAgentProvider
  contextFiles: ContextFiles | undefined
  inspection: Pick<ReturnType<typeof createReview>, 'read'>
  current: () => NativeSnapshot
  attached: () => boolean
  permitted: () => boolean
  claim: () => Promise<NativeReply<Disposable>>
  resume: () => Promise<NativeReply<unknown>>
}

export function nativeReads(parts: ReadParts) {
  const { entry, provider, inspection, current, permitted } = parts
  async function readBound<T extends NativeReply<unknown>>(read: () => Promise<T>) {
    if (!permitted()) return { reason: 'permission-required' } as const
    const lease = await parts.claim()
    if ('reason' in lease) return lease
    try {
      const data = await read()
      return permitted() ? data : ({ reason: 'permission-required' } as const)
    } finally {
      lease.value.dispose()
    }
  }
  async function skills(): Promise<SkillCatalog> {
    if (!provider.skills) return { reason: 'unsupported' }
    if (!parts.attached()) {
      if (current().phase !== 'free') return { reason: 'connection-lost' }
      const restored = await parts.resume()
      if ('reason' in restored) return restored
    }
    return readBound(() => provider.skills!(current().sessionId))
  }
  async function review(sequence: number) {
    const event = entry.conversation.history.flatMap((turn) => turn.events).find((item) => item.sequence === sequence)
    return event ? readBound(() => inspection.read(event)) : ({ reason: 'missing' } as const)
  }
  return { skills, review, files: () => readBound(() => workspaceFiles(entry.cwd, parts.contextFiles)) }
}

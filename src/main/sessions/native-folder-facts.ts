import type { NativeFolderFacts } from '../../shared/sessions/native-folder-facts'
import type { NativeReply } from '../ports/native-agent-provider'
import type { FolderFactsReader } from '../ports/native-folder-facts'
import type { NativeConversation } from './native-conversation'

/**
 * Repository und Gedächtnis des Ordners einer Session für den Reiter „Umgebung“ (native-agent-sessions/57). Ohne
 * Leser `unsupported`; sonst die Antwort des Lesers, dessen Gründe schon die einer nativen Session sind.
 */
export function folderFactsOf(reader: FolderFactsReader | undefined) {
  async function folderFacts(item: NativeConversation): Promise<NativeReply<NativeFolderFacts>> {
    if (!reader) return { reason: 'unsupported' }
    return reader.facts(item.snapshot.providerId, item.entry.cwd)
  }
  async function openMemory(item: NativeConversation): Promise<NativeReply<true>> {
    if (!reader) return { reason: 'unsupported' }
    return reader.openMemory(item.snapshot.providerId, item.entry.cwd)
  }
  return { folderFacts, openMemory }
}

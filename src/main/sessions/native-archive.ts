import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeArchiveReply } from '../../shared/contract/native'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'

/** Was das Archiv von einer Session im Register braucht. */
export interface ArchiveItem {
  entry: Pick<NativeEntry, 'environment' | 'archived'>
  readonly snapshot: Pick<NativeSnapshot, 'phase'>
  running(): boolean
  canDelete(): boolean
  dispose(): void
}

function mark(entry: ArchiveItem['entry'], archived: boolean) {
  if (archived) entry.archived = true
  else delete entry.archived
}

/**
 * Was mit einer beendeten Agenten-Session geschieht (native-agent-sessions/81): archivieren,
 * wiederherstellen, den Verlauf lokal löschen. Jede Änderung gilt erst mit gespeichertem
 * Register; scheitert das Speichern, bleibt der vorige Stand.
 */
export function nativeArchive<T extends ArchiveItem>(
  registry: () => NativeReply<Map<SessionId, T>>,
  save: () => NativeReply<true>,
  changed: (root: AbsolutePath) => void,
  /** Nach dem Löschen des Verlaufs: was der Anbieter selbst zur Session hält, mit vergessen (ollama-integration/10). */
  forgotten?: (id: SessionId, item: T) => void
) {
  function owned(root: AbsolutePath, id: SessionId) {
    const all = registry()
    if ('reason' in all) return all
    const item = all.value.get(id)
    return item?.entry.environment === root ? { value: { all: all.value, item } } : { reason: 'missing' as const }
  }

  function shelve(root: AbsolutePath, id: SessionId, archived: boolean): NativeArchiveReply {
    const found = owned(root, id)
    if ('reason' in found) return { reason: found.reason === 'missing' ? 'gone' : 'storage' }
    const { item } = found.value
    if (!!item.entry.archived === archived) return { value: true }
    // Nur eine beendete Session; ein offenes Feld in einem anderen Fenster hindert nicht.
    if (archived && (item.snapshot.phase !== 'ended' || item.running())) return { reason: 'busy' }
    mark(item.entry, archived)
    if ('reason' in save()) {
      mark(item.entry, !archived)
      return { reason: 'storage' }
    }
    changed(root)
    return { value: true }
  }

  function deleteHistory(root: AbsolutePath, id: SessionId): NativeReply<true> {
    const found = owned(root, id)
    if ('reason' in found) return found
    const { all, item } = found.value
    if (!item.canDelete()) return { reason: 'busy' }
    all.delete(id)
    const saved = save()
    if ('reason' in saved) {
      all.set(id, item)
      return saved
    }
    item.dispose()
    forgotten?.(id, item)
    changed(root)
    return saved
  }

  return {
    archive: (root: AbsolutePath, id: SessionId) => shelve(root, id, true),
    unarchive: (root: AbsolutePath, id: SessionId) => shelve(root, id, false),
    /**
     * Wer eine archivierte Session fortsetzt, holt sie zurück; sonst liefe sie unsichtbar.
     * Scheitert das Speichern, bleibt sie im Speicher nicht archiviert: Sie läuft ja, und
     * das nächste Speichern hält den Stand fest, statt sie nach dem Lauf still zurückzulegen.
     */
    revive(item: T) {
      if (!item.entry.archived) return
      mark(item.entry, false)
      save()
      changed(item.entry.environment)
    },
    deleteHistory
  }
}

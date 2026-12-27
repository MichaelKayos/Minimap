import type { AbsolutePath } from '../../shared/brands'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'

/** Eine Sicherung schreibt das ganze Register. Nur erhaltene, noch nicht
 * gesicherte Ereignisse lösen eine Verlustwarnung aus. */
export function nativeCheckpoints(write: () => NativeReply<true>, changed: (root: AbsolutePath) => void) {
  const pending = new Map<NativeEntry, number>()
  let revision = 0
  const failed = new Set<NativeEntry>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function save(later = false, entry?: NativeEntry): NativeReply<true> {
    if (entry) pending.set(entry, ++revision)
    if (later) {
      timer ??= setTimeout(() => save(), 250)
      return { value: true }
    }
    clearTimeout(timer)
    timer = undefined
    const result = write()
    const roots = new Set<AbsolutePath>()
    for (const item of pending.keys()) {
      if ('reason' in result) {
        if (!failed.has(item)) roots.add(item.environment)
        failed.add(item)
      } else if (failed.delete(item)) roots.add(item.environment)
    }
    if ('value' in result) pending.clear()
    for (const root of roots) changed(root)
    return result
  }
  /** Jede Änderung erhält eine eigene Nummer, auch weitere Textteile derselben Antwort. */
  function historyRevision(root?: AbsolutePath) {
    return [...pending]
      .filter(([entry]) => !root || entry.environment === root)
      .map(([, number]) => number)
      .join(',')
  }
  function outstanding(root?: AbsolutePath) {
    return root ? !!historyRevision(root) : pending.size > 0
  }
  function discard(entry: NativeEntry) {
    pending.delete(entry)
    failed.delete(entry)
    if (!pending.size) {
      clearTimeout(timer)
      timer = undefined
    }
  }
  function flushHistory(root?: AbsolutePath) {
    return !outstanding(root) || 'value' in save()
  }
  return {
    save,
    discard,
    flushHistory,
    outstanding,
    historyRevision,
    unsaved: (entry: NativeEntry) => failed.has(entry)
  }
}

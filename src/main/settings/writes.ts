import type { SettingChange } from '../../shared/settings'
import type { SettingsStore } from '../ports/settings-store'
import type { Logger } from '../ports/logger'

/** Der erste Auftrag beginnt sofort. Nur bei asynchronem Speichern entsteht eine Warteschlange. */
export function settingsWrites(store: SettingsStore, log: Pick<Logger, 'error'>) {
  let pending: Promise<void> | undefined
  let closed = false
  function report(result: Awaited<ReturnType<SettingsStore['save']>>) {
    if (result) log.error('settings.write', result.reason)
  }
  function save(change: SettingChange) {
    const result = store.save(change)
    if (result instanceof Promise) return result.then(report, () => report({ reason: 'io' }))
    report(result)
    return undefined
  }
  function write(change: SettingChange) {
    if (closed) return
    const copy = structuredClone(change)
    const next = pending ? pending.then(() => save(copy)) : save(copy)
    if (!next) return
    pending = next
    void next.then(() => {
      if (pending === next) pending = undefined
    })
  }
  return {
    write,
    shutdown() {
      closed = true
      return pending
    }
  }
}

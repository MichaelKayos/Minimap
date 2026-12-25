import type { AutopilotProfile } from '../ports/autopilot-profile'
import type { AutopilotLocks } from '../ports/autopilot-locks'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotConfig } from '../../shared/autopilot/config'

/** Eine Sperre pro aktivem Wächter. Ein fremder Wächter darf auch bei gespeichertem „an“ nie starten. */
export function guardStore(
  store: AutopilotProfile['store'],
  locks: AutopilotLocks | undefined,
  keyOf: (path: string) => string
) {
  const writes = new Map<string, number>()
  const pending = new Set<string>()
  async function writing<T>(path: string, work: () => Promise<T>) {
    const key = keyOf(path)
    writes.set(key, (writes.get(key) ?? 0) + 1)
    try {
      return await work()
    } finally {
      const left = (writes.get(key) ?? 1) - 1
      if (left) writes.set(key, left)
      else {
        writes.delete(key)
        if (pending.delete(key)) release(path)
      }
    }
  }
  const held = new Set<string>()
  /** Ordner, deren Sperre bei der letzten Prüfung ein anderer Prozess hielt. */
  const foreign = new Set<string>()
  function note(path: string, other: boolean) {
    if (other) foreign.add(keyOf(path))
    else foreign.delete(keyOf(path))
    return other
  }
  const busy = (path: string) => !!locks && !held.has(keyOf(path)) && locks.busy(path)
  function take(path: string) {
    if (pending.has(keyOf(path))) return false
    if (!locks || held.has(keyOf(path))) return true
    if (!locks.acquire(path)) return false
    held.add(keyOf(path))
    foreign.delete(keyOf(path))
    return true
  }
  function release(path: string) {
    if (writes.has(keyOf(path))) {
      pending.add(keyOf(path))
      return
    }
    if (held.delete(keyOf(path))) locks?.release(path)
  }
  /** Gibt die Sperre ab, wenn kein anderer Vorgang sie braucht; läuft einer (PR-Auftrag, „Erneut starten“), gibt er sie am Ende selbst ab. */
  function releaseUnused(path: string) {
    if (!writes.has(keyOf(path))) release(path)
  }
  function activate(path: string, on: boolean) {
    if (on) return take(path)
    release(path)
    return true
  }
  function watch(path: AbsolutePath, changed: () => void) {
    if (!locks) return
    const update = () => activate(path, store.config(path).on)
    update()
    let last = note(path, busy(path))
    if (last) changed()
    const timer = setInterval(() => {
      if (held.has(keyOf(path))) return
      const next = busy(path)
      // Nach dem Neuladen des Fensters hielt noch ein Vorgang des alten Wächters die Sperre und gab sie danach ab.
      const regained = !next && store.config(path).on && take(path)
      if (next === last && !regained) return
      last = note(path, next)
      update()
      changed()
    }, 2000)
    return () => {
      clearInterval(timer)
      foreign.delete(keyOf(path))
      release(path)
    }
  }
  return {
    ...store,
    writing,
    watch,
    /** Hielt ein anderer Prozess die Sperre bei der letzten Prüfung? Fragt sie nicht selbst: Das nähme sie kurz weg. */
    elsewhere: (path: string) => foreign.has(keyOf(path)),
    busy,
    take,
    release,
    releaseUnused,
    config(path: string) {
      const config = store.config(path)
      return locks && (!held.has(keyOf(path)) || pending.has(keyOf(path))) ? { ...config, on: false } : config
    },
    saveConfig(path: string, config: AutopilotConfig) {
      if (!activate(path, config.on) || busy(path)) return
      return store.saveConfig(path, config)
    }
  }
}

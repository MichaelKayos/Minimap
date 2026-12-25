/**
 * Das Gedächtnis des Wächters mit dem Limit seines Kontos (mehrere-konten/10): `memory` gleicht das gespeicherte Warten
 * mit dem ab, was über das Konto bekannt ist, und fragt dafür nichts ab. Dazu der Wecker, der danach weitermacht.
 */
import type { AccountLimits } from '../../shared/accounts/limit'
import { limitWait, type LimitWait } from '../../shared/autopilot/limit-wait'
import type { AutopilotConfig } from '../../shared/autopilot/config'
import type { AutopilotMemory } from '../../shared/autopilot/watch'
import type { guardStore } from './guard-store'

/**
 * Welches Konto der Autopilot in diesem Ordner mit dieser Konfiguration nimmt und was über dessen Limit bekannt ist.
 * `undefined`: Das Standardkonto ist nicht lesbar; das gespeicherte Warten bleibt dann, wie es ist.
 */
export type LimitOfStart = (root: string, config: AutopilotConfig) => ({ instance: string } & AccountLimits) | undefined

/** So oft vergleicht der Wecker die Uhr: Ein Timer steht im Ruhezustand des Rechners still, die Uhr nicht. */
const CHECK_MS = 60_000

export function limitStore(
  store: ReturnType<typeof guardStore>,
  limitOf: LimitOfStart | undefined,
  now: () => number,
  keyOf: (root: string) => string
) {
  const refused = new Set<string>()
  const refusal = (root: string, ticket: string) => JSON.stringify([keyOf(root), ticket])

  function memory(root: string): AutopilotMemory {
    const stored = store.memory(root)
    const known = limitOf?.(root, store.config(root))
    if (!known) return stored
    const { instance, ...limits } = known
    const { limit: before, ...rest } = stored
    const limit = limitWait(stored, instance, limits, now())
    if (JSON.stringify(limit) === JSON.stringify(before)) return stored
    const next = { ...rest, ...(limit && { limit }) }
    // Hält ein anderer Prozess den Ordner, speichert nur er.
    if (!store.busy(root)) store.saveMemory(root, next)
    return next
  }

  return {
    ...store,
    memory,
    /** Liest Minimap das Kontingent gerade, wartet der nächste Start auf die Antwort. */
    reading: (root: string) => limitOf?.(root, store.config(root))?.reading ?? false,
    /** Ein Turn des Autopiloten endete am Limit. Meldete der Anbieter dazu eine Zeit, ergänzt sie `memory`. */
    reached(root: string) {
      const instance = limitOf?.(root, store.config(root))?.instance
      if (instance) store.saveMemory(root, { ...memory(root), limit: { instance, at: now() } })
    },
    /** Ob das Limit den vorbereiteten Start noch anhält; `wasRefused` nennt es danach einmal. */
    refuses(root: string, ticket: string) {
      if (!memory(root).limit) return false
      refused.add(refusal(root, ticket))
      return true
    },
    wasRefused: (root: string, ticket: string) => refused.delete(refusal(root, ticket))
  }
}

/** Ruft `due`, sobald die Uhr das Ende des Wartens erreicht. Ohne Zeitpunkt kein Wecker; `close` sagt ihn ab. */
export function limitAlarm(now: () => number, later: (ms: number, run: () => void) => () => void, due: () => void) {
  let cancel: (() => void) | undefined
  function close() {
    cancel?.()
    cancel = undefined
  }
  function set(wait: Pick<LimitWait, 'until'> | undefined) {
    close()
    const until = wait?.until
    if (until === undefined) return
    const check = () => (now() >= until ? due() : set(wait))
    cancel = later(Math.max(0, Math.min(CHECK_MS, until - now())), check)
  }
  return { set, close }
}

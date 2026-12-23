/**
 * Angeheftete Favoriten und gespeicherte Werkzeuge (agent-driven-interactions/23; Q59, Q69) in den App-Daten
 * (`interaction-pins.json`, je Interaktion ihre Art). Nichts davon schreibt ins Projekt. Gelesen wird geprüft
 * (`readPin`), ein unlesbarer Speicher gilt als leer und nimmt keinen neuen Eintrag an (`unavailable`).
 */
import { MAX_PINS, readPin, type PinKind } from '../../shared/interactions/pins'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { isRecord } from '../../shared/util/as-object'
import type { ProfileDocument } from '../ports/interaction-profile'

function readSafely(saved: Pick<ProfileDocument, 'read'>): unknown {
  try {
    return saved.read()
  } catch {
    return undefined
  }
}

export function createInteractionPins(saved: ProfileDocument) {
  /**
   * Der gespeicherte Stand, einmal gelesen und nach jedem Schreiben neu: Nur dieses Modul schreibt die Datei, und
   * der Rahmen fragt beim Auflisten je geschlossener Frage (`has`). Ein unlesbarer Stand gilt als leer.
   */
  let cached: Record<string, unknown> | undefined
  const stored = (): Record<string, unknown> => {
    if (cached) return cached
    const raw = readSafely(saved)
    cached = isRecord(raw) ? raw : {}
    return cached
  }

  /** Die Art je angehefteter Interaktion, nur für die genannten IDs. */
  function list(ids: readonly string[]): Record<string, PinKind> {
    const all = stored()
    return Object.fromEntries(
      ids.flatMap((id) => {
        const kind = Object.hasOwn(all, id) ? readPin(all[id]) : undefined
        return kind ? [[id, kind]] : []
      })
    )
  }

  const has = (id: string): boolean => Object.hasOwn(list([id]), id)

  /**
   * Heftet an (`favorite`, `tool`) oder löst (`undefined`). Eine neue über `MAX_PINS` ist `limit_exceeded`, ein
   * nicht schreibbarer Speicher `unavailable`. Das Ergebnis ist der neue Stand der Interaktion.
   */
  function set(id: string, kind: PinKind | undefined): { kind?: PinKind } | Refusal<'limit_exceeded' | 'unavailable'> {
    let result: { kind?: PinKind } | Refusal<'limit_exceeded'> = {}
    try {
      saved.update((current) => {
        const all = isRecord(current) ? current : {}
        const { [id]: _old, ...others } = all
        if (kind === undefined) return others
        const known = Object.values(others).filter((entry) => readPin(entry) !== undefined).length
        if (readPin(_old) === undefined && known >= MAX_PINS) {
          result = refuse('limit_exceeded')
          return undefined
        }
        result = { kind }
        return { ...others, [id]: { kind } }
      })
    } catch {
      return refuse('unavailable')
    } finally {
      cached = undefined
    }
    return result
  }

  return { list, has, set }
}

export type InteractionPins = ReturnType<typeof createInteractionPins>

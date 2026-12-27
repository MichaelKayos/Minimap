/**
 * Ereignisse während einer Wiederanbindung: Der Anbieter kann schon vor deren Nachweis das Ende des Laufs melden. Bis
 * `release` bleiben sie hier, danach gehen sie direkt weiter.
 */
import type { NativeEvent } from '../../shared/sessions/native-session'

/** Unabhängig vom Puffer für die Ansicht. */
const recoveryBufferSize = 128

/** `version`: die Verbindung, für die sie gelten; `current` nennt die heutige. `lost` meldet einen vollen Puffer. */
export function heldEvents(
  version: number,
  current: () => number,
  receive: (event: NativeEvent, version: number) => void,
  lost: () => void
) {
  let held: NativeEvent[] | undefined = []
  return {
    emit(event: NativeEvent) {
      if (version !== current()) return
      if (!held) receive(event, version)
      else if (held.length < recoveryBufferSize) held.push(event)
      else lost()
    },
    release() {
      const queued = held ?? []
      held = undefined
      for (const event of queued) receive(event, version)
    }
  }
}

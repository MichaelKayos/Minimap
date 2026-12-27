/** Der falsche Hauptprozess der CLI-Aufrufe, einmal eingerichtet in `main.ts` und vom Rahmen `Aufruf.vue` gesteuert. */
import type { FakeCliCalls } from './daten'

let fake: FakeCliCalls | undefined

export const setFake = (next: FakeCliCalls): void => {
  fake = next
}

export const useFake = (): FakeCliCalls => {
  if (!fake) throw new Error('Der Clickdummy richtet den falschen Hauptprozess in main.ts ein.')
  return fake
}

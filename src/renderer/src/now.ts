import { readonly, ref, type Ref } from 'vue'

/** Wie oft die gemeinsame Uhr weitergeht. „vor 5 Min.“ hinkt höchstens so lange nach. */
export const NOW_INTERVAL = 30_000

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

/**
 * Eine Uhr für relative Zeitangaben („jetzt“, „vor 5 Min.“): Sie gehen auch weiter,
 * wenn sich an der Session nichts ändert (app-rahmen/21, F8). Eine für alle Kacheln
 * und Listen, damit zwanzig Kacheln nicht zwanzig Timer stellen.
 */
export function useNow(): Readonly<Ref<number>> {
  timer ??= setInterval(() => (now.value = Date.now()), NOW_INTERVAL)
  return readonly(now)
}

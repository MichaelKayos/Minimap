import { readonly, ref } from 'vue'

/**
 * Ein Riegel für Abläufe einer Komponente, die auf eine Antwort warten (infrastructure/24): `busy` ist
 * wahr, solange ein Ablauf läuft; ein zweiter Start in dieser Zeit tut nichts und liefert
 * `undefined`. Mehrere Abläufe einer Komponente teilen sich einen Riegel. `blocked` sperrt den
 * Start zusätzlich, etwa nach dem Abbau oder für eine andere Session. `busy` fällt zurück, wie
 * der Ablauf auch endet: mit einem Wert, einem Ergebnis mit `reason` oder einer Ausnahme; die
 * Ausnahme geht an den Aufrufer weiter. Ob eine Antwort noch die letzte ist, sagt `latest` aus
 * `util/latest.ts`.
 */
export function createBusy(blocked: () => boolean = () => false) {
  const busy = ref(false)

  async function run<T>(task: () => Promise<T>): Promise<T | undefined> {
    if (busy.value || blocked()) return undefined
    busy.value = true
    try {
      return await task()
    } finally {
      busy.value = false
    }
  }

  return { busy: readonly(busy), run }
}

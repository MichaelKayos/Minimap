/**
 * Die Preise für die geschätzten Kosten im Hauptprozess (kosten/03): die eingebaute
 * Tabelle (`src/shared/costs/prices.ts`) und darüber die eigenen Preise aus
 * `userData/prices.json` (Format und Prüfung in `src/shared/costs/price-file.ts`).
 * Gelesen wird erst, wenn jemand fragt, und dann einmal. Ist die Datei kaputt, von
 * einer neueren Fassung oder sind Einträge ungültig, gelten die eingebauten Preise
 * (für diese Einträge) mit `invalid`, und das Protokoll sagt es. Ist sie nur gerade
 * nicht lesbar, gilt die eingebaute Tabelle ohne Hinweis, und der nächste Aufruf
 * liest erneut; ein Schreiber (kosten/08) darf dann nicht schreiben.
 *
 * `write` (Dialog „Preise konfigurieren“, kosten/08) ändert die Datei in einem Zug über
 * den Preisport und liest danach neu. Ist sie nicht lesbar, wirft `update`, und es
 * bleibt beim Fehler `io`; ist sie von einer neueren Fassung, läuft die Änderung nicht
 * (`newer`). Eine kaputte Datei sichert der Port und schreibt dann neu.
 */
import type { PriceEdit } from '../../shared/costs/price-edit'
import { builtInPrices, type PriceRead } from '../../shared/costs/price-file'
import type { CostProfile, PriceWrite } from '../ports/cost-profile'
import type { Logger } from '../ports/logger'

export function createPrices({
  costProfile,
  log
}: {
  costProfile: Pick<CostProfile, 'readPrices' | 'editPrices'>
  log: Pick<Logger, 'info' | 'warn'>
}) {
  let read: PriceRead | undefined

  function load(): PriceRead {
    const stored = costProfile.readPrices()
    if (!stored.ok && stored.reason === 'io') {
      log.warn('prices.read', { reason: stored.reason })
      return builtInPrices()
    }
    if (!stored.ok) {
      log.info('prices.invalid', { reason: stored.reason })
      read = builtInPrices({ invalid: true })
      return read
    }
    read = stored.value
    if (read.invalid) log.info('prices.invalid', { reason: 'entries' })
    return read
  }

  function write(edit: PriceEdit): PriceWrite {
    const written = costProfile.editPrices(edit)
    if (written.kind === 'failed') log.warn('prices.write', { reason: written.reason })
    read = undefined
    return written
  }

  return {
    write,
    /** Die Preistabelle und ob `prices.json` ungültig war (für den Hinweis der Ansicht, kosten/06). */
    current: (): PriceRead => read ?? load()
  }
}

/** Das Ergebnis von `write`, wie `costs.setPrices` es meldet. */

export type Prices = ReturnType<typeof createPrices>

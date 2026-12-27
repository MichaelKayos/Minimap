/**
 * „CSV exportieren“ (kosten/06, 07): Die Oberfläche baut den Text und schlägt einen Namen aus dem Katalog vor
 * (`costs.page.export.fileName`); hier fragt der Speichern-Dialog des Systems nach dem Ort und schreibt den Text
 * dorthin. Abbrechen ist kein Fehler; was scheitert, kommt als Grund aus einer geschlossenen Menge zurück.
 */
import type { OutputOf } from '../../shared/contract/define'
import type { costs } from '../../shared/contract/costs'
import { messages } from '../../shared/i18n/current'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { WindowConnection } from '../ports/connection'

type CsvExported = OutputOf<typeof costs.exportCsv>

interface CsvExportParts {
  dialog: Pick<DialogHost, 'chooseSaveFile' | 'writeChosenFile'>
  log: Pick<Logger, 'error'>
  /** Heute als `JJJJ-MM-TT`, für den Namen aus dem Katalog, wenn vom Vorschlag keiner bleibt. */
  today(): string
}

/**
 * Nur ein Dateiname, ohne Ordner und Steuerzeichen, mit `.csv` am Ende. Bleibt vom Vorschlag nichts,
 * gilt `fallback` (der Name aus dem Katalog), ebenso bereinigt.
 */
export function csvFileName(suggested: string, fallback: string): string {
  return nameOf(suggested) || nameOf(fallback)
}

function nameOf(suggested: string): string {
  const last = suggested.split(/[\\/]/).at(-1) ?? ''
  // Steuerzeichen und, was Windows in Namen verbietet, fallen weg.
  const name = [...last]
    .filter((char) => char.charCodeAt(0) >= 32 && !'<>:"|?*'.includes(char))
    .join('')
    .trim()
  const base = name.replace(/\.csv$/i, '')
  return base ? `${base}.csv` : ''
}

/** Fragt über dem Fenster nach dem Ort und schreibt `text` dorthin. */
export function createCsvExport({ dialog, log, today }: CsvExportParts) {
  return async (page: WindowConnection, { suggestedName, text }: { suggestedName: string; text: string }) => {
    try {
      const name = csvFileName(suggestedName, messages().costs.page.export.fileName(today()))
      const path = await dialog.chooseSaveFile(page, { suggestedName: name, extension: 'csv' })
      if (path === null) return { kind: 'cancelled' } satisfies CsvExported
      const written = await dialog.writeChosenFile(path, text)
      return (written.ok ? { kind: 'saved' } : { kind: 'failed', reason: written.reason }) satisfies CsvExported
    } catch (error) {
      log.error('Kosten als CSV speichern', error)
      return { kind: 'failed', reason: 'io' } satisfies CsvExported
    }
  }
}

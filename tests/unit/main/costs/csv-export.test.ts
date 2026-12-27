/**
 * „CSV exportieren“ (kosten/06): nur ein Dateiname als Vorschlag, der Name aus dem Katalog, wenn vom Vorschlag
 * nichts bleibt, und Ergebnisse aus einer geschlossenen Menge statt eines Wurfs.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useLanguage } from '@src/shared/i18n/current'
import { createCsvExport, csvFileName } from '@src/main/costs/csv-export'
import { fakePage } from '@tests/fakes/connection'
import { fakeSystemHost } from '@tests/unit/fake-system-host'

afterEach(() => useLanguage('de'))

function setUp() {
  const { dialog } = fakeSystemHost()
  const log = { error: vi.fn() }
  return { dialog, log, exportCsv: createCsvExport({ dialog, log, today: () => '2026-12-19' }) }
}

describe('„CSV exportieren“', () => {
  it('schlägt nur einen Dateinamen vor, ohne Ordner und Steuerzeichen, immer mit `.csv`', () => {
    expect(csvFileName('../../etc/kosten.CSV', 'x.csv')).toBe('kosten.csv')
    expect(csvFileName('C:\\temp\\a\u0007b:c', 'x.csv')).toBe('abc.csv')
    expect(csvFileName('///', 'ersatz')).toBe('ersatz.csv')
  })

  it('nimmt ohne brauchbaren Vorschlag den Namen aus dem Katalog, in der Sprache der App', async () => {
    const { dialog, exportCsv } = setUp()
    const page = fakePage(1)
    await exportCsv(page, { suggestedName: '///', text: 'a' })
    expect(dialog.chooseSaveFile).toHaveBeenLastCalledWith(page, {
      suggestedName: 'kosten-2026-12-19.csv',
      extension: 'csv'
    })
    useLanguage('en')
    await exportCsv(page, { suggestedName: '///', text: 'a' })
    expect(dialog.chooseSaveFile).toHaveBeenLastCalledWith(page, {
      suggestedName: 'costs-2026-12-19.csv',
      extension: 'csv'
    })
  })

  it('meldet Abbrechen, Gründe beim Schreiben und einen geworfenen Dialog als Ergebnis', async () => {
    const { dialog, log, exportCsv } = setUp()
    const input = { suggestedName: 'kosten', text: 'a' }
    expect(await exportCsv(fakePage(1), input)).toEqual({ kind: 'cancelled' })
    dialog.chooseSaveFile.mockResolvedValue('/ziel/kosten.csv')
    dialog.writeChosenFile.mockResolvedValue({ ok: false, reason: 'denied' })
    expect(await exportCsv(fakePage(1), input)).toEqual({ kind: 'failed', reason: 'denied' })
    dialog.chooseSaveFile.mockRejectedValue(new Error('kaputt'))
    expect(await exportCsv(fakePage(1), input)).toEqual({ kind: 'failed', reason: 'io' })
    expect(log.error).toHaveBeenCalledTimes(1)
  })
})

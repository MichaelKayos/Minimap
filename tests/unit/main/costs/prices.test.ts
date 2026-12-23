import { jsonCosts } from '@src/main/adapters/app-data/cost-profile'
import { describe, expect, it, vi } from 'vitest'
import { createPrices } from '@src/main/costs'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { findPrice } from '@src/shared/costs/estimate'
import { builtInPrices } from '@src/shared/costs/price-file'
import { failingAppData, fakeAppData, memoryAppData } from '@tests/fakes/app-data'

const log = () => ({ info: vi.fn(), warn: vi.fn() })
const full = { input: 1, output: 2, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 0.5 }

describe('Preise im Hauptprozess', () => {
  it('ohne prices.json gelten die eingebauten Preise, ohne Hinweis', () => {
    const prices = createPrices({ costProfile: jsonCosts(memoryAppData().appData, 'posix'), log: log() })
    expect(prices.current()).toEqual(builtInPrices())
  })

  it('liest eigene Preise aus prices.json im Benutzerdatenordner', () => {
    const { appData } = memoryAppData({ [APP_FILES.prices]: { models: { 'claude-neu-1': full } } })
    const read = createPrices({ costProfile: jsonCosts(appData, 'posix'), log: log() }).current()
    expect(read.invalid).toBe(false)
    expect(findPrice(read.table, 'claude-neu-1', 'anthropic')?.own).toBe(true)
  })

  it('liest die Datei erst, wenn jemand fragt, und dann nur einmal', () => {
    const readChecked = vi.fn<AppData['readChecked']>(() => ({ ok: true, value: undefined }))
    const prices = createPrices({ costProfile: jsonCosts(fakeAppData({ readChecked }), 'posix'), log: log() })
    expect(readChecked).not.toHaveBeenCalled()
    prices.current()
    prices.current()
    expect(readChecked).toHaveBeenCalledTimes(1)
    expect(readChecked).toHaveBeenCalledWith('prices.json')
  })

  it('meldet ungültige Einträge und schreibt sie ins Protokoll, ohne Inhalte', () => {
    const { appData } = memoryAppData({ [APP_FILES.prices]: { models: { 'claude-neu-1': { input: -1 } } } })
    const logger = log()
    expect(createPrices({ costProfile: jsonCosts(appData, 'posix'), log: logger }).current()).toEqual(
      builtInPrices({ invalid: true })
    )
    expect(logger.info).toHaveBeenCalledWith('prices.invalid', { reason: 'entries' })
  })

  it.each(['corrupt', 'unsupported-version'] as const)(
    'eine Datei mit Grund %s gibt die eingebauten Preise mit Hinweis',
    (reason) => {
      const logger = log()
      const appData = fakeAppData({ readChecked: () => ({ ok: false, reason }) })
      expect(createPrices({ costProfile: jsonCosts(appData, 'posix'), log: logger }).current()).toEqual(
        builtInPrices({ invalid: true })
      )
      expect(logger.info).toHaveBeenCalledWith('prices.invalid', { reason })
    }
  )

  it('eine gerade nicht lesbare Datei gilt nicht als ungültig und wird beim nächsten Mal neu gelesen', () => {
    const logger = log()
    const appData = failingAppData({ read: new Error('EACCES') })
    const readChecked = vi.spyOn(appData, 'readChecked')
    const prices = createPrices({ costProfile: jsonCosts(appData, 'posix'), log: logger })
    expect(prices.current()).toEqual(builtInPrices())
    prices.current()
    expect(readChecked).toHaveBeenCalledTimes(2)
    expect(logger.warn).toHaveBeenCalledWith('prices.read', { reason: 'io' })
  })

  describe('Schreiben aus dem Dialog „Preise konfigurieren“ (kosten/08)', () => {
    it('schreibt nur die geänderten Werte und liest danach neu', () => {
      const { appData, files } = memoryAppData()
      const prices = createPrices({ costProfile: jsonCosts(appData, 'posix'), log: log() })
      expect(prices.current().table.own).toEqual([])
      const written = prices.write({ set: [{ model: 'claude-opus-5-5', prices: { input: 3 } }], reset: [] })
      expect(written).toEqual({ kind: 'saved' })
      expect(files.get(APP_FILES.prices)).toEqual({ models: { 'claude-opus-5-5': { input: 3 } } })
      expect(findPrice(prices.current().table, 'claude-opus-5-5', 'anthropic')).toMatchObject({
        own: true,
        prices: { input: 3 }
      })
    })

    it('„Eingebaute Werte“ nimmt die eigenen Werte zurück', () => {
      const { appData, files } = memoryAppData({ [APP_FILES.prices]: { models: { 'claude-neu-1': full } } })
      const prices = createPrices({ costProfile: jsonCosts(appData, 'posix'), log: log() })
      expect(prices.write({ set: [], reset: ['claude-neu-1'] })).toEqual({ kind: 'saved' })
      expect(files.get(APP_FILES.prices)).toEqual({ models: {} })
      expect(prices.current()).toEqual(builtInPrices())
    })

    it('ein ungültiger Eintrag schreibt nichts und meldet `invalid`', () => {
      const { appData, files } = memoryAppData()
      const logger = log()
      const written = createPrices({ costProfile: jsonCosts(appData, 'posix'), log: logger }).write({
        set: [{ model: 'claude-neu-1', prices: { input: 1 } }],
        reset: []
      })
      expect(written).toEqual({ kind: 'failed', reason: 'invalid' })
      expect(files.has(APP_FILES.prices)).toBe(false)
      expect(logger.warn).toHaveBeenCalledWith('prices.write', { reason: 'invalid' })
    })

    it('eine Datei einer neueren Fassung bleibt (`newer`), ein Fehler beim Lesen oder Schreiben gibt `io`', () => {
      const newer = createPrices({ costProfile: jsonCosts(fakeAppData(), 'posix'), log: log() })
      expect(newer.write({ set: [], reset: ['claude-neu-1'] })).toEqual({ kind: 'failed', reason: 'newer' })
      const failing = createPrices({
        costProfile: jsonCosts(failingAppData({ write: new Error('EACCES') }), 'posix'),
        log: log()
      })
      expect(failing.write({ set: [], reset: ['claude-neu-1'] })).toEqual({ kind: 'failed', reason: 'io' })
    })
  })
})

import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// Jeder Fall bekommt ein frisches Modul: Vor `initAppFiles` ist nichts gesetzt.
async function fresh() {
  vi.resetModules()
  return import('../../../src/main/app-files')
}

describe('Ordner und Angaben der App', () => {
  it('wirft, solange initAppFiles nicht aufgerufen wurde', async () => {
    const files = await fresh()

    expect(() => files.appFile('settings.json')).toThrow(/initAppFiles/)
    expect(() => files.logFolder()).toThrow(/initAppFiles/)
    expect(() => files.appInfo()).toThrow(/initAppFiles/)
    expect(() => files.bundledFile('build', 'icon.png')).toThrow(/initAppFiles/)
  })

  it('liefert nach initAppFiles die Pfade und Angaben', async () => {
    const files = await fresh()
    files.initAppFiles({ userData: 'daten', logs: join('daten', 'logs'), appPath: 'app', version: '1.2.3', packaged: true, runtime: '40.0.0' })

    expect(files.appFile('settings.json')).toBe(join('daten', 'settings.json'))
    expect(files.logFolder()).toBe(join('daten', 'logs'))
    expect(files.bundledFile('build', 'icon.png')).toBe(join('app', 'build', 'icon.png'))
    expect(files.appInfo()).toEqual({ version: '1.2.3', packaged: true, runtime: '40.0.0' })
  })
})

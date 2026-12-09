import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createAppFiles } from '../../../../src/main/host/app-files'

describe('Ordner und Angaben der App', () => {
  it('liefert die Pfade und Angaben aus den Angaben der Hülle', () => {
    const files = createAppFiles({
      userData: 'daten',
      logs: join('daten', 'logs'),
      appPath: 'app',
      version: '1.2.3',
      packaged: true,
      runtime: '40.0.0'
    })

    expect(files.file('settings.json')).toBe(join('daten', 'settings.json'))
    expect(files.logFolder()).toBe(join('daten', 'logs'))
    expect(files.bundled('build', 'icon.png')).toBe(join('app', 'build', 'icon.png'))
    expect(files.info()).toEqual({ version: '1.2.3', packaged: true, runtime: '40.0.0' })
  })
})

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'

const electron = vi.hoisted(() => ({ userData: '', system: ['de-DE'] }))
vi.mock('electron', () => ({
  app: {
    getPreferredSystemLanguages: () => electron.system
  }
}))
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Ein frisches Objekt: wie ein neuer Start der App. */
const fresh = async () => {
  const { createLanguage } = await import('../../../../src/main/i18n/language')
  return createLanguage(
    createAppData((name) => `${electron.userData}/${name}`),
    log
  )
}

describe('Sprache merken und wieder lesen (app-rahmen/06)', () => {
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-sprache-'))
    electron.system = ['de-DE']
    vi.stubEnv('MINIMAP_LANGUAGE', '')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(electron.userData, { recursive: true, force: true })
  })

  it('folgt ohne Wahl dem System', async () => {
    electron.system = ['en-US', 'de-DE']
    const language = await fresh()
    expect(language.languageSetting()).toBe('system')
    expect(language.chosenLanguage()).toBe('en')
  })

  it('merkt die Wahl in settings.json, ohne andere Einträge zu verlieren, und liest sie nach dem Neustart', async () => {
    const file = join(electron.userData, 'settings.json')
    writeFileSync(file, JSON.stringify({ anderes: 1 }))
    const first = await fresh()
    const heard: string[] = []
    first.onLanguageChanged((next) => heard.push(next))
    first.setLanguageSetting('en')
    expect(heard).toEqual(['en'])
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ version: 1, anderes: 1, language: 'en' })

    const restarted = await fresh()
    expect(restarted.languageSetting()).toBe('en')
    expect(restarted.chosenLanguage()).toBe('en')
  })

  it('MINIMAP_LANGUAGE geht vor', async () => {
    writeFileSync(join(electron.userData, 'settings.json'), JSON.stringify({ language: 'de' }))
    vi.stubEnv('MINIMAP_LANGUAGE', 'en')
    expect((await fresh()).chosenLanguage()).toBe('en')
  })

  it('nimmt bei kaputter Datei oder fremdem Wert das System', async () => {
    writeFileSync(join(electron.userData, 'settings.json'), '{ kaputt')
    expect((await fresh()).languageSetting()).toBe('system')
    writeFileSync(join(electron.userData, 'settings.json'), JSON.stringify({ language: 'fr' }))
    expect((await fresh()).languageSetting()).toBe('system')
  })

  it('meldet jedem Zuhörer den Wechsel, auch bei gleicher Sprache, bis er sich abmeldet', async () => {
    const language = await fresh()
    const first: string[] = []
    const second: string[] = []
    const stopFirst = language.onLanguageChanged((next) => first.push(next))
    language.onLanguageChanged((next) => second.push(next))
    language.setLanguageSetting('en')
    language.setLanguageSetting('en')
    stopFirst()
    language.setLanguageSetting('de')
    expect(first).toEqual(['en', 'en'])
    expect(second).toEqual(['en', 'en', 'de'])
  })

  it('"system" meldet die Sprache des Systems', async () => {
    electron.system = ['en-GB']
    const language = await fresh()
    const heard: string[] = []
    language.onLanguageChanged((next) => heard.push(next))
    language.setLanguageSetting('system')
    expect(heard).toEqual(['en'])
  })
})

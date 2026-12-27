import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createLanguage } from '@src/main/i18n'
import type { Language } from '@src/shared/i18n'
import { createSettings } from '@src/main/settings'

/** Ordner der App-Daten und die Sprachen des Systems, wie die Hülle sie meldet. */
const profile = { userData: '', system: ['de-DE'] }
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Ein frisches Objekt: wie ein neuer Start der App. `fixed`: was `MINIMAP_LANGUAGE` sagt (`host-parts.ts`). */
const fresh = async (fixed?: () => Language | undefined) =>
  createLanguage(
    createSettings({
      store: jsonSettings(createAppData((name) => `${profile.userData}/${name}`)),
      broadcast: vi.fn(),
      log
    }),
    () => profile.system,
    fixed
  )

describe('Sprache merken und wieder lesen (app-rahmen/06)', () => {
  beforeEach(() => {
    profile.userData = mkdtempSync(join(tmpdir(), 'minimap-sprache-'))
    profile.system = ['de-DE']
  })
  afterEach(() => {
    rmSync(profile.userData, { recursive: true, force: true })
  })

  it('folgt ohne Wahl dem System', async () => {
    profile.system = ['en-US', 'de-DE']
    const language = await fresh()
    expect(language.languageSetting()).toBe('system')
    expect(language.chosenLanguage()).toBe('en')
  })

  it('merkt die Wahl in settings.json, ohne andere Einträge zu verlieren, und liest sie nach dem Neustart', async () => {
    const file = join(profile.userData, 'settings.json')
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
    writeFileSync(join(profile.userData, 'settings.json'), JSON.stringify({ language: 'de' }))
    expect((await fresh(() => 'en')).chosenLanguage()).toBe('en')
  })

  it('fragt MINIMAP_LANGUAGE bei jedem Mal: Die E2E-Suite setzt und löscht sie im laufenden Prozess', async () => {
    writeFileSync(join(profile.userData, 'settings.json'), JSON.stringify({ language: 'de' }))
    let fixed: Language | undefined = 'en'
    const language = await fresh(() => fixed)
    expect(language.chosenLanguage()).toBe('en')
    fixed = undefined
    expect(language.chosenLanguage()).toBe('de')
  })

  it('nimmt bei kaputter Datei oder fremdem Wert das System', async () => {
    writeFileSync(join(profile.userData, 'settings.json'), '{ kaputt')
    expect((await fresh()).languageSetting()).toBe('system')
    writeFileSync(join(profile.userData, 'settings.json'), JSON.stringify({ language: 'fr' }))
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
    profile.system = ['en-GB']
    const language = await fresh()
    const heard: string[] = []
    language.onLanguageChanged((next) => heard.push(next))
    language.setLanguageSetting('system')
    expect(heard).toEqual(['en'])
  })
})

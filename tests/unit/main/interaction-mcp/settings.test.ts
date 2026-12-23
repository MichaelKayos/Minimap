import { describe, expect, it, vi } from 'vitest'
import { APP_FILES } from '@src/main/ports/app-data'
import { createInteractionSettings, interactionAccessOf } from '@src/main/interaction-mcp'
import { memoryAppData } from '../../../fakes/app-data'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

describe('Einstellungen der Interaktionen je Umgebung (Ticket 10)', () => {
  it('die Umgebung überschreibt die globale Vorgabe in beide Richtungen', () => {
    let globalDefault = true
    const { appData } = memoryAppData()
    const settings = createInteractionSettings(
      interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings,
      () => globalDefault
    )
    expect(settings.activation('/a')).toEqual({ active: true, source: 'default' })
    expect(settings.setChoice('/a', 'off')).toEqual({ ok: true })
    expect(settings.activation('/a')).toEqual({ active: false, source: 'environment' })
    globalDefault = false
    expect(settings.enabled('/b')).toBe(false)
    settings.setChoice('/b', 'on')
    expect(settings.activation('/b')).toEqual({ active: true, source: 'environment' })
  })

  it('„Vorgabe“ entfernt den Eintrag, die Datei hält nur die eigene Wahl', () => {
    const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/x': { enabled: true } } })
    const settings = createInteractionSettings(
      interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings,
      () => true
    )
    settings.setChoice('/a', 'off')
    settings.setChoice('/x', 'default')
    expect(files.get(APP_FILES.interactionSettings)).toEqual({ '/a': { enabled: false } })
    expect(settings.choice('/x')).toBe('default')
    expect(settings.enabled('/x')).toBe(true)
  })

  it('liest die dokumentierte Saat { enabled: true } als ein, gleich wie die Vorgabe steht', () => {
    const { appData } = memoryAppData({ [APP_FILES.interactionSettings]: { '/saat': { enabled: true } } })
    const settings = createInteractionSettings(interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings)
    expect(settings.activation('/saat')).toEqual({ active: true, source: 'environment' })
  })

  it('meldet `unsaved`, wenn das Schreiben scheitert, und lässt die Wahl, wie sie war', () => {
    const { appData } = memoryAppData()
    const error = vi.fn()
    const broken = {
      ...appData,
      update: () => {
        throw new Error('voll')
      }
    }
    const settings = createInteractionSettings(interactionProfileOf(broken, { error }, 'posix').settings)
    expect(settings.setChoice('/a', 'on')).toEqual({ reason: 'unsaved' })
    expect(settings.choice('/a')).toBe('default')
    expect(error).toHaveBeenCalledWith('interaction-settings.write', expect.any(Error))
  })
})

describe('Stand für das Fenster (Ticket 10)', () => {
  it('nennt Wahl, Vorgabe, was gilt und ob dieser Build Läufe vorbereiten kann; Wählen meldet die Änderung', () => {
    const { appData } = memoryAppData()
    const changed = vi.fn()
    const settings = createInteractionSettings(
      interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings,
      () => true
    )
    const access = interactionAccessOf(settings, { available: true, globalDefault: () => true, changed })
    expect(access.state('/a')).toEqual({
      choice: 'default',
      globalDefault: true,
      active: true,
      source: 'default',
      available: true
    })
    expect(access.choose('/a', 'off')).toMatchObject({ choice: 'off', active: false, source: 'environment' })
    expect(changed).toHaveBeenCalledOnce()
  })

  it('ohne Server in diesem Build gilt nichts als aktiv, auch wenn gewählt', () => {
    const { appData } = memoryAppData()
    const settings = createInteractionSettings(interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings)
    const access = interactionAccessOf(settings, { available: false, globalDefault: () => false, changed: vi.fn() })
    expect(access.choose('/a', 'on')).toMatchObject({ choice: 'on', active: false, available: false })
  })

  it('eine nicht gespeicherte Wahl meldet `unsaved` und keine Änderung', () => {
    const { appData } = memoryAppData()
    const broken = {
      ...appData,
      update: () => {
        throw new Error('voll')
      }
    }
    const changed = vi.fn()
    const settings = createInteractionSettings(interactionProfileOf(broken, { error: vi.fn() }, 'posix').settings)
    const access = interactionAccessOf(settings, { available: true, globalDefault: () => false, changed })
    expect(access.choose('/a', 'on')).toEqual({ reason: 'unsaved' })
    expect(changed).not.toHaveBeenCalled()
  })
})

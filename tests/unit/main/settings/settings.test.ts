import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createSettings } from '@src/main/settings'
import type { AppData } from '@src/main/ports/app-data'
import { settings as settingsContract } from '@src/shared/contract/settings'
import { settingDefaults } from '@src/shared/settings'
import { failingAppData, fakeAppData } from '@tests/fakes/app-data'

/** Eine settings.json, wie die App sie vor app-rahmen/50 schrieb (Stand 1d08ee9e), mit jedem damaligen Schlüssel. */
const fixture = join(import.meta.dirname, '../../../../fixtures/app-settings/settings-2026-12.json')

let folder = ''
const file = () => join(folder, 'settings.json')
const onDisk = (): Record<string, unknown> => JSON.parse(readFileSync(file(), 'utf8'))
const log = { error: vi.fn(), info: vi.fn() }
const broadcast = vi.fn()

/** Ein frisches Objekt: wie ein neuer Start der App. */
const fresh = (appData: AppData = createAppData((name) => join(folder, name))) =>
  createSettings({ store: jsonSettings(appData), broadcast, log })

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-einstellungen-'))
  vi.clearAllMocks()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe('Einstellungen im Hauptprozess (app-rahmen/50)', () => {
  it('liest eine settings.json des heutigen Stands unverändert, ohne Eintrag im Protokoll', () => {
    copyFileSync(fixture, file())
    const { version: _version, ...stored } = JSON.parse(readFileSync(fixture, 'utf8')) as Record<string, unknown>
    // Schlüssel, die jünger sind als die Datei, haben ihre Vorgabe.
    expect(fresh().all()).toEqual({
      ...stored,
      gitBar: {},
      projectMapView: {},
      requirementsImport: {},
      rightSidebarWidth: null,
      markdownImageAccess: {},
      markdownPositions: {},
      contextThresholds: [70, 85, 95],
      markdownHistory: { enabled: true, days: 30, perFile: 50, mib: 250 },
      markdownFolds: {},
      markdownSelection: true,
      markdownLinkPreview: true,
      markdownShortCode: true,
      markdownShare: 50,
      markdownMode: 'read',
      markdownDoubleClick: true,
      markdownReader: settingDefaults().markdownReader,
      sessionTreeCollapsed: {},
      sessionTreeGrouping: {},
      studioDesignSystemsCollapsed: {},
      worktreeSections: {},
      remoteControlAutoStart: false,
      agentApiAccess: {},
      nativeCompanions: {},
      defaultProvider: 'claude',
      preferredSessionKind: 'terminal',
      providerActions: {},
      claudeSafeMode: false,
      recentSessionTemplates: [],
      workflowLibraryLayout: 'gallery',
      sessionsLayout: 'cards',
      ribbonExpanded: false,
      closeHintShown: false,
      closeButton: 'tray',
      ribbonOrder: [],
      ribbonHidden: [],
      pluginSwitches: {},
      mcpEndpointAutoStart: false,
      mcpEndpointPort: 47615,
      mcpServerExtensions: true,
      mcpServerInbox: true,
      alwaysSaveLogs: false,
      harnessRules: { global: [], projects: [] },
      mcpServerMinimap: true,
      interactionsDefault: false,
      interactionsSkill: false,
      pullRequestsAtOnce: 3,
      pullRequestsInterval: 5,
      ollamaPort: 11434,
      ollamaModel: null,
      ollamaFolderModels: {},
      ollamaContexts: {},
      ollamaMcpServers: [],
      ollamaFolderMcpServers: {}
    })
    expect(log.info).not.toHaveBeenCalled()
    expect(log.error).not.toHaveBeenCalled()
  })

  it('schreibt nur den geänderten Schlüssel; alle anderen, auch fremde, bleiben', () => {
    copyFileSync(fixture, file())
    writeFileSync(file(), JSON.stringify({ ...onDisk(), fremd: 1 }))
    const before = onDisk()
    fresh().set('workflowLayout', 'board')
    expect(onDisk()).toEqual({ ...before, workflowLayout: 'board' })
  })

  it('ein altes disabledPlugins bleibt in der Datei; eingeschaltet bleibt die Erweiterung über einen Neustart an (erweiterungen/37)', () => {
    writeFileSync(file(), JSON.stringify({ disabledPlugins: ['inbox', 'canvas'] }))
    const settings = fresh()
    expect(settings.get('pluginSwitches')).toEqual({ inbox: 'off', canvas: 'off' })
    settings.set('pluginSwitches', { ...settings.get('pluginSwitches'), inbox: 'on' })
    expect(onDisk()).toMatchObject({
      disabledPlugins: ['inbox', 'canvas'],
      pluginSwitches: { inbox: 'on', canvas: 'off' }
    })
    expect(fresh().get('pluginSwitches')).toEqual({ inbox: 'on', canvas: 'off' })
  })

  it('merkt die Wahl im Lesemenü über einen Neustart', () => {
    const choice = { ...settingDefaults().markdownReader, font: 'mono', size: 13, metadata: true } as const
    fresh().set('markdownReader', choice)
    expect(fresh().get('markdownReader')).toEqual(choice)
  })

  it('ohne Datei gelten die Vorgaben', () => {
    expect(fresh().all()).toEqual(settingDefaults())
  })

  it('ein Wert außerhalb des Schemas fällt auf die Vorgabe und steht im Protokoll, mit dem Schlüssel', () => {
    writeFileSync(
      file(),
      JSON.stringify({ autoSave: 'ja', sidebarWidth: 9000, language: 'fr', sidebarCollapsed: true })
    )
    const settings = fresh()
    expect(settings.get('autoSave')).toBe(false)
    expect(settings.get('sidebarWidth')).toBeNull()
    expect(settings.get('language')).toBe('system')
    expect(settings.get('sidebarCollapsed')).toBe(true)
    expect(log.info).toHaveBeenCalledExactlyOnceWith('settings.invalid', {
      keys: ['autoSave', 'language', 'sidebarWidth']
    })
  })

  it('aus Listen und Objekten je Ordner fallen nur die fremden Einträge', () => {
    writeFileSync(
      file(),
      JSON.stringify({
        sidebarTabs: { '/a': 'sessions', '/b': 'unbekannt', '': 'explorer' },
        backlogCollapsed: { '/a': ['epics', 'fremd'], '/b': 'kaputt' },
        setupOffered: ['/a', 3, null]
      })
    )
    const settings = fresh()
    expect(settings.get('sidebarTabs')).toEqual({ '/a': 'sessions' })
    expect(settings.get('backlogCollapsed')).toEqual({ '/a': ['epics'] })
    expect(settings.get('setupOffered')).toEqual(['/a'])
    expect(log.info).not.toHaveBeenCalled()
  })

  it('eine kaputte Datei gilt als leer', () => {
    writeFileSync(file(), '{ kaputt')
    expect(fresh().all()).toEqual(settingDefaults())
  })

  it('liest die Datei einmal, erst bei der ersten Frage', () => {
    const read = vi.fn(() => ({ autoSave: true }))

    const settings = fresh(fakeAppData({ read: () => ({ ok: true, value: read() }) }))
    expect(read).not.toHaveBeenCalled()
    expect(settings.get('autoSave')).toBe(true)
    expect(settings.get('language')).toBe('system')
    expect(read).toHaveBeenCalledOnce()
  })

  it('ist die Datei nicht lesbar, gelten die Vorgaben und der Fehler steht im Protokoll', () => {
    expect(fresh(failingAppData({ read: 'io' })).all()).toEqual(settingDefaults())
    expect(log.error).toHaveBeenCalledWith('settings.read', 'io')
  })

  it('meldet eine Änderung allen Fenstern; ohne Änderung schreibt und meldet es nichts', () => {
    const settings = fresh()
    settings.set('sidebarWidth', 300)
    expect(broadcast).toHaveBeenCalledExactlyOnceWith(settingsContract.changed, { key: 'sidebarWidth', value: 300 })
    expect(onDisk()).toEqual({ version: 1, sidebarWidth: 300 })
    settings.set('sidebarWidth', 300)
    settings.set('sidebarTabs', {})
    expect(broadcast).toHaveBeenCalledOnce()
    expect(onDisk()).toEqual({ version: 1, sidebarWidth: 300 })
  })

  it('nach dem Neustart gilt, was gesetzt wurde; ohne Wahl entfällt der Schlüssel', () => {
    fresh().set('workflowTicketSession', true)
    const restarted = fresh()
    expect(restarted.get('workflowTicketSession')).toBe(true)
    restarted.set('workflowTicketSession', undefined)
    expect(onDisk()).toEqual({ version: 1 })
  })

  it('hört jedes Setzen mit dem Schlüssel, auch ohne Änderung, bis zum Abmelden', () => {
    const settings = fresh()
    const heard: string[] = []
    const stop = settings.onSet((key) => heard.push(key))
    settings.set('sidebarCollapsed', false)
    settings.change({ key: 'sidebarCollapsed', value: true })
    stop()
    settings.set('autoSave', true)
    expect(heard).toEqual(['sidebarCollapsed', 'sidebarCollapsed'])
  })

  it('scheitert das Schreiben, gilt die Wahl bis zum Beenden und der Fehler steht im Protokoll', () => {
    const settings = fresh(failingAppData({ write: 'io' }))
    settings.set('autoSave', true)
    expect(settings.get('autoSave')).toBe(true)
    expect(log.error).toHaveBeenCalledWith('settings.write', 'io')
    expect(broadcast).toHaveBeenCalledOnce()
  })
})
it('behält die bevorzugte Session-Art auch nach Neustart und verwirft ungültige Werte', () => {
  writeFileSync(file(), JSON.stringify({ preferredSessionKind: 'unknown' }))
  expect(fresh().get('preferredSessionKind')).toBe('terminal')
  fresh().set('preferredSessionKind', 'native')
  expect(fresh().get('preferredSessionKind')).toBe('native')
  expect(broadcast).toHaveBeenCalledWith(settingsContract.changed, { key: 'preferredSessionKind', value: 'native' })
})

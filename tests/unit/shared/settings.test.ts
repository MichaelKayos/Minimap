import { describe, expect, it } from 'vitest'
import { readSettings, settingChange, settingDefaults } from '@src/shared/settings'
import { STORED_RIBBON_AREAS } from '@src/shared/ribbon-areas'
import sidebarTabs from '../../../fixtures/app-settings/sidebar-tabs-2026-12.json'

describe('Liste der Einstellungen (app-rahmen/50)', () => {
  it('Vorgaben: alles aus, ohne Wahl, Board, Sprache des Systems, Angebot der Einrichtung an', () => {
    expect(settingDefaults()).toEqual({
      autoSave: false,
      markdownImageAccess: {},
      markdownPositions: {},
      markdownHistory: { enabled: true, days: 30, perFile: 50, mib: 250 },
      markdownFolds: {},
      markdownSelection: true,
      markdownLinkPreview: true,
      markdownShortCode: true,
      markdownShare: 50,
      markdownMode: 'read',
      markdownDoubleClick: true,
      markdownReader: {
        font: 'sans',
        size: 15,
        leading: 'workspace',
        width: 'full',
        metadata: false,
        theme: 'minimap'
      },
      language: 'system',
      sidebarWidth: null,
      rightSidebarWidth: null,
      sidebarCollapsed: false,
      ribbonExpanded: false,
      ribbonOrder: [],
      ribbonHidden: [],
      sidebarTabs: {},
      projectMapView: {},
      nativeCompanions: {},
      defaultProvider: 'claude',
      preferredSessionKind: 'terminal',
      providerActions: {},
      claudeSafeMode: false,
      recentSessionTemplates: [],
      sessionsLayout: 'cards',
      backlogCollapsed: {},
      gitBar: {},
      requirementsImport: {},
      sessionTreeCollapsed: {},
      sessionTreeGrouping: {},
      studioDesignSystemsCollapsed: {},
      worktreeSections: {},
      workflowOpenOnly: false,
      workflowLibraryLayout: 'gallery',
      workflowLayout: 'board',
      workflowTicketSession: undefined,
      workflowBugSession: undefined,
      setupHintDismissed: [],
      setupOffered: [],
      setupAutoOffer: true,
      contextThresholds: [70, 85, 95],
      closeHintShown: false,
      closeButton: 'tray',
      remoteControlAutoStart: false,
      pluginSwitches: {},
      mcpEndpointAutoStart: false,
      mcpEndpointPort: 47615,
      mcpServerExtensions: true,
      mcpServerInbox: true,
      alwaysSaveLogs: false,
      harnessRules: { global: [], projects: [] },
      mcpServerMinimap: true,
      agentApiAccess: {},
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
  })

  it('vorab erteilte Zugriffe der Agenten-API (agenten-zugriff/07): ungültige Teile fallen weg und gelten als Aus', () => {
    const { values, invalid } = readSettings({
      agentApiAccess: {
        '/u': { 'agent:minimap': 'see', 'client:codex-1': 'admin', 'human:owner': 'view', 'client:c2': 'off' },
        '/v': 'see'
      }
    })
    expect(invalid).toEqual([])
    expect(values.agentApiAccess).toEqual({ '/u': { 'agent:minimap': 'see', 'client:c2': 'off' } })
    expect(readSettings({ agentApiAccess: ['see'] })).toMatchObject({ values: { agentApiAccess: {} } })
  })

  it('MCP-Server für Ollama (ollama-integration/11): aus beiden Listen fallen nur die ungültigen Server', () => {
    const docs = { name: 'docs', transport: { type: 'http', url: 'http://127.0.0.1:3000/mcp' } }
    const files = { name: 'files', transport: { type: 'stdio', command: 'node', args: ['server.js'], env: { A: '1' } } }
    const { values, invalid } = readSettings({
      ollamaMcpServers: [docs, { name: 'kaputt', transport: { type: 'shell', command: 'x' } }, { name: '' }],
      ollamaFolderMcpServers: { '/a': [files, { ...docs, transport: { type: 'http', url: 'ftp://x' } }], '/b': 'nein' }
    })
    expect(invalid).toEqual([])
    expect(values.ollamaMcpServers).toEqual([docs])
    expect(values.ollamaFolderMcpServers).toEqual({ '/a': [files] })
  })

  it('Ollama (ollama-integration/09): ein ungültiger Port oder ein ungültiges Modell gilt als Vorgabe', () => {
    expect(readSettings({ ollamaPort: 11500, ollamaModel: 'qwen3:1.7b' }).values).toMatchObject({
      ollamaPort: 11500,
      ollamaModel: 'qwen3:1.7b'
    })
    expect(readSettings({ ollamaPort: 70000, ollamaModel: '' })).toMatchObject({
      values: { ollamaPort: 11434, ollamaModel: null },
      invalid: ['ollamaPort', 'ollamaModel']
    })
    expect(settingChange('ollamaPort', 1.5)).toBeUndefined()
  })

  it('Ollama (ollama-integration/09): aus Kontext je Modell und Modell je Ordner fallen nur die fremden Einträge', () => {
    const { values, invalid } = readSettings({
      ollamaContexts: { 'qwen3:1.7b': 16384, 'llama3.2:1b': 100, 'gemma3:1b': 'viel', '': 8192 },
      ollamaFolderModels: { '/a': 'llama3.2:1b', '/b': 7 }
    })
    expect(invalid).toEqual([])
    expect(values.ollamaContexts).toEqual({ 'qwen3:1.7b': 16384 })
    expect(values.ollamaFolderModels).toEqual({ '/a': 'llama3.2:1b' })
  })

  it('Port des MCP-Endpunkts (mcp-server/03): außerhalb von 1024 bis 65535 gilt die Vorgabe', () => {
    expect(readSettings({ mcpEndpointPort: 50000 }).values.mcpEndpointPort).toBe(50000)
    expect(readSettings({ mcpEndpointPort: 80 })).toMatchObject({
      values: { mcpEndpointPort: 47615 },
      invalid: ['mcpEndpointPort']
    })
    expect(settingChange('mcpEndpointPort', 70000)).toBeUndefined()
    expect(settingChange('mcpEndpointPort', 1024)).toEqual({ key: 'mcpEndpointPort', value: 1024 })
  })

  it('eine Änderung aus einem Feld ohne Typ gilt nur mit bekanntem Schlüssel und Wert nach dem Schema (erweiterungen/07)', () => {
    expect(settingChange('autoSave', true)).toEqual({ key: 'autoSave', value: true })
    expect(settingChange('autoSave', 'ja')).toBeUndefined()
    expect(settingChange('markdownShare', 5000)).toBeUndefined()
    expect(settingChange('unbekannt', true)).toBeUndefined()
  })

  it('abgeschaltete Erweiterungen (erweiterungen/07): eine fremde Kennung fällt weg, die übrigen bleiben', () => {
    const { values, invalid } = readSettings({ disabledPlugins: ['system-monitor', 'Kein Name', 7, 'inbox'] })
    expect(invalid).toEqual([])
    expect(values.pluginSwitches).toEqual({ 'system-monitor': 'off', inbox: 'off' })
    expect(readSettings({ disabledPlugins: 'system-monitor' })).toMatchObject({
      values: { pluginSwitches: {} },
      invalid: []
    })
  })

  it('Schalter mit Vorgabe (erweiterungen/37): ohne Eintrag leer, eine fremde Kennung oder ein fremder Zustand fällt weg', () => {
    expect(readSettings({}).values.pluginSwitches).toEqual({})
    const { values, invalid } = readSettings({
      pluginSwitches: { inbox: 'off', canvas: 'on', 'Kein Name': 'off', worktrees: 'vielleicht' }
    })
    expect(invalid).toEqual([])
    expect(values.pluginSwitches).toEqual({ inbox: 'off', canvas: 'on' })
  })

  it('ein gespeichertes disabledPlugins gilt als „aus“, ein ausdrücklicher Schalter gewinnt (erweiterungen/37)', () => {
    const stored = { disabledPlugins: ['inbox', 'canvas'], pluginSwitches: { inbox: 'on' } }
    expect(readSettings(stored).values.pluginSwitches).toEqual({ inbox: 'on', canvas: 'off' })
    expect(readSettings(stored).values).not.toHaveProperty('disabledPlugins')
  })

  it('ausdrücklich gewinnt auch an der Grenze von 200 Einträgen; die alten füllen nur auf (erweiterungen/37)', () => {
    const ids = Array.from({ length: 200 }, (_, index) => `alt-${index}`)
    const explicit = { 'alt-199': 'on', neu: 'on' } as const
    const switches = readSettings({ disabledPlugins: ids, pluginSwitches: explicit }).values.pluginSwitches
    expect(Object.keys(switches)).toHaveLength(200)
    expect(switches).toMatchObject(explicit)
    expect(switches['alt-0']).toBe('off')
  })

  it('merkt den Reiter Umgebung der Begleitfläche je Session (native-agent-sessions/57)', () => {
    const { values } = readSettings({ nativeCompanions: { a: 'environment', b: 'team', c: 'unbekannt' } })
    expect(values.nativeCompanions).toEqual({ a: 'environment', b: 'team' })
  })

  it('behält gültige Faltungen, wenn ein anderer Dateieintrag beschädigt ist', () => {
    const { values } = readSettings({ markdownFolds: { plan: ['ziel'], alt: false } })
    expect(values.markdownFolds).toEqual({ plan: ['ziel'] })
  })

  it.each([
    { size: 12 },
    { size: 23 },
    { size: 15.5 },
    { width: 'breit' },
    { font: 'url()' },
    { leading: 2 },
    { metadata: 'ja' }
  ])('verwirft ungültige Leserwerte %j', (invalid) => {
    const defaults = settingDefaults()
    const result = readSettings({ markdownReader: { ...defaults.markdownReader, ...invalid } })
    expect(result.invalid).toEqual(['markdownReader'])
    expect(result.values.markdownReader).toEqual(defaults.markdownReader)
  })

  it('jede Vorgabe ist ein neues Objekt: Ändern an einer Stelle ändert keine andere', () => {
    const first = settingDefaults()
    first.setupOffered.push('/a')
    expect(settingDefaults().setupOffered).toEqual([])
  })

  it('ein ungültiger Knopf Schließen fällt auf „in den Tray“ und zählt als ungültig (app-rahmen/80)', () => {
    expect(readSettings({ closeButton: 'quit' }).values.closeButton).toBe('quit')
    expect(readSettings({ closeButton: 'verbergen' })).toMatchObject({
      values: { closeButton: 'tray' },
      invalid: ['closeButton']
    })
  })

  it('unbekannte Schlüssel lesen sich nicht mit und zählen nicht als ungültig', () => {
    const { values, invalid } = readSettings({ fremd: 1, autoSave: true })
    expect(values).not.toHaveProperty('fremd')
    expect(values.autoSave).toBe(true)
    expect(invalid).toEqual([])
  })

  it('eine Liste, die keine ist, fällt auf die Vorgabe und zählt als ungültig', () => {
    expect(readSettings({ setupOffered: '/a', sidebarTabs: 'explorer' })).toEqual({
      values: settingDefaults(),
      invalid: ['sidebarTabs', 'setupOffered']
    })
  })

  it('liest den Standard-Anbieter und fällt bei unbekanntem Wert auf claude zurück', () => {
    expect(readSettings({ defaultProvider: 'gemini' })).toEqual({
      values: { ...settingDefaults(), defaultProvider: 'gemini' },
      invalid: []
    })
    expect(readSettings({ defaultProvider: 'unbekannt' })).toEqual({
      values: settingDefaults(),
      invalid: ['defaultProvider']
    })
  })

  it('aus Reihenfolge und Ausgeblendeten des Ribbons fallen nur fremde Bereiche (app-rahmen/77)', () => {
    const { values, invalid } = readSettings({ ribbonOrder: ['studio', 'fremd'], ribbonHidden: ['inbox', 7] })
    expect(invalid).toEqual([])
    expect(values).toMatchObject({ ribbonOrder: ['studio'], ribbonHidden: ['inbox'] })
  })

  it('ein gemerktes „sessions“ fällt aus Reihenfolge und Ausgeblendeten, seit es im Workspace aufgegangen ist', () => {
    const { values, invalid } = readSettings({
      ribbonOrder: ['workspace', 'sessions', 'studio'],
      ribbonHidden: ['sessions', 'inbox']
    })
    expect(invalid).toEqual([])
    expect(values).toMatchObject({ ribbonOrder: ['workspace', 'studio'], ribbonHidden: ['inbox'] })
  })

  describe('gemerkter Ribbon-Bereich in `sidebarTabs` (app-rahmen/64, Entscheidung 14)', () => {
    it('die alten Reiter lesen sich unverändert; ein fremder Wert fällt nur für seinen Ordner weg', () => {
      const { values, invalid } = readSettings(sidebarTabs)
      expect(values.sidebarTabs).toEqual({
        '/projekte/dateien': 'explorer',
        '/projekte/work': 'sessions',
        'C:\\Projekte\\worktrees': 'worktrees',
        '/projekte/studio': 'studio'
      })
      expect(invalid).toEqual([])
    })

    it('ein Bereich einer entfernten Erweiterung fällt still auf die Vorgabe zurück (erweiterungen/18)', () => {
      // `probe` gab es, solange die Probe-Erweiterung in der Liste stand (`plugins/ribbon-probe.test.ts`).
      const { values, invalid } = readSettings({
        sidebarTabs: { '/a': 'probe', '/b': 'inbox' },
        ribbonOrder: ['probe', 'studio'],
        ribbonHidden: ['probe']
      })
      expect(invalid).toEqual([])
      expect(values).toMatchObject({ sidebarTabs: { '/b': 'inbox' }, ribbonOrder: ['studio'], ribbonHidden: [] })
    })

    it('ein Bereich einer Nutzer-Erweiterung bleibt gemerkt, auch wenn sie fehlt; andere Formen fallen weg (erweiterungen/29)', () => {
      const { values, invalid } = readSettings({
        sidebarTabs: { '/a': 'weg.liste', '/b': 'a.b.c', '/c': 'Weg.liste' },
        ribbonOrder: ['studio', 'weg.liste', 'fremd', 'a.b.c'],
        ribbonHidden: ['weg.liste', 'Weg.liste']
      })
      expect(invalid).toEqual([])
      expect(values).toMatchObject({
        sidebarTabs: { '/a': 'weg.liste' },
        ribbonOrder: ['studio', 'weg.liste'],
        ribbonHidden: ['weg.liste']
      })
    })

    it('nimmt jeden der sieben Ribbon-Bereiche und die früheren „worktrees“ und „sessions“ an', () => {
      const stored = Object.fromEntries(STORED_RIBBON_AREAS.map((area) => [`/projekte/${area}`, area]))
      expect(readSettings({ sidebarTabs: stored }).values.sidebarTabs).toEqual(stored)
    })

    it('Arbeitsstände (M15, 53) lassen sich merken; ein gemerktes „worktrees“ bleibt in allen drei Werten lesbar (74)', () => {
      const { values, invalid } = readSettings({
        sidebarTabs: { '/a': 'workContexts', '/b': 'worktrees' },
        ribbonOrder: ['workspace', 'features', 'inbox', 'workflows', 'explorer', 'workContexts', 'worktrees', 'studio'],
        ribbonHidden: ['worktrees']
      })
      expect(invalid).toEqual([])
      expect(values.sidebarTabs).toEqual({ '/a': 'workContexts', '/b': 'worktrees' })
      expect(values.ribbonOrder).toHaveLength(8)
      expect(values.ribbonHidden).toEqual(['worktrees'])
    })
  })

  it('Anzeige des Session-Baums je Ordner (app-rahmen/73): ein fremder Wert fällt nur für seinen Ordner weg', () => {
    const { values, invalid } = readSettings({
      sessionTreeGrouping: { '/a': 'flat', '/b': 'grouped', '/c': 'tabelle', '/d': 1 }
    })
    expect(values.sessionTreeGrouping).toEqual({ '/a': 'flat', '/b': 'grouped' })
    expect(invalid).toEqual([])
  })

  it('Abschnitt „Designsysteme“ je Ordner (design-systems/05): nur ein Wahrheitswert gilt', () => {
    const { values } = readSettings({ studioDesignSystemsCollapsed: { '/a': true, '/b': false, '/c': 'ja' } })
    expect(values.studioDesignSystemsCollapsed).toEqual({ '/a': true, '/b': false })
  })

  it('Abschnitte der Ansicht eines Worktrees (worktree-management/29): ein fremder fällt weg, die anderen bleiben', () => {
    const { values, invalid } = readSettings({
      worktreeSections: { commits: false, ended: true, files: 'zu', archiv: true }
    })
    expect(values.worktreeSections).toEqual({ commits: false, ended: true })
    expect(invalid).toEqual([])
  })
})

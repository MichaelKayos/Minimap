import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import SettingsMcpServer from '@src/renderer/src/components/mcp-server/SettingsMcpServer.vue'
import { serverRows } from '@src/renderer/src/settings/mcp-server-rows'
import type { McpEndpointState } from '@src/shared/mcp/endpoint'
import { MCP_CALL_LOG_SIZE, type McpCallEntry, type McpMonitorSnapshot } from '@src/shared/mcp/monitor'

const AT = new Date(2026, 11, 18, 10, 42, 7).getTime()

/** Die letzten Aufrufe, neueste zuerst; der dritte abgelehnt, der zehnte fehlgeschlagen. */
const calls = (count: number): McpCallEntry[] =>
  Array.from({ length: count }, (_, index) => ({
    tool: index % 2 ? 'extension_status' : 'build_extension',
    at: AT - index * 1000,
    durationMs: 12.4 + index,
    outcome: index === 2 ? 'folder-not-open' : index === 9 ? 'tool-failed' : 'ok'
  }))

function snapshot(count: number): McpMonitorSnapshot {
  return {
    clients: [
      { id: 1, server: 'extensions', name: 'claude-code', version: '2.4.1', since: AT, calls: 11 },
      { id: 2, server: 'extensions', name: null, version: null, since: AT, calls: 0 },
      { id: 3, server: 'inbox', name: 'codex-cli', version: '0.48.0', since: AT, calls: 2 }
    ],
    servers: {
      extensions: {
        mounted: true,
        tools: ['build_extension', 'extension_status'],
        callCount: 4000,
        calls: calls(count)
      },
      inbox: { mounted: true, tools: ['register_agent'], callCount: 2, calls: [] },
      minimap: { mounted: true, tools: [], callCount: 0, calls: [] }
    }
  }
}

function group(
  more: {
    endpoint?: McpEndpointState
    count?: number
    inbox?: boolean
    open?: 'extensions' | 'studio'
    stdio?: readonly object[]
  } = {}
) {
  return mountWithApp(SettingsMcpServer, {
    attach: true,
    props: {
      endpoint: more.endpoint ?? { state: 'running', port: 47615 },
      withApp: false,
      port: 47615,
      token: `mm_${'A'.repeat(43)}`,
      windows: false,
      servers: serverRows(snapshot(more.count ?? 14), { extensions: true, inbox: more.inbox ?? true, minimap: true }),
      initiallyOpen: more.open,
      folder: undefined,
      project: { reason: 'folder-not-open' as const },
      applyProject: async () => ({ ok: true as const }),
      stdio: more.stdio
    }
  }).wrapper
}

const row = (wrapper: ReturnType<typeof group>, id: string) => wrapper.get(`[data-server="${id}"]`)

describe('Gruppe „MCP-Server“: Abschnitte Endpunkt und Server (mcp-server/07)', () => {
  it('zeigt Endpunkt, Server und Im Projekt in dieser Reihenfolge, je Server eine Zeile: extensions, inbox, minimap, studio', () => {
    const wrapper = group()
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual(['Endpunkt', 'Server', 'Im Projekt'])
    expect(wrapper.findAll('.server-row').map((one) => one.attributes('data-server'))).toEqual([
      'extensions',
      'inbox',
      'minimap',
      'studio'
    ])
  })

  it('Zeile mit Schalter, Pfad, Zustand als Wort und den Zahlen; studio nur lesend ohne Schalter (Q2)', () => {
    const wrapper = group({ inbox: false })
    const extensions = row(wrapper, 'extensions')
    expect(extensions.get('.name').text()).toBe('extensions')
    expect(extensions.get('.meta').text()).toBe('/mcp/extensions')
    expect(extensions.get('.state').text()).toBe('an · 2 Clients · 4000 Aufrufe')
    expect(extensions.get<HTMLInputElement>('input[name="mcp-server-extensions"]').element.checked).toBe(true)
    expect(row(wrapper, 'inbox').get('.state').text()).toBe('aus')
    const studio = row(wrapper, 'studio')
    expect(studio.find('input').exists()).toBe(false)
    expect(studio.find('.meta').exists()).toBe(false)
    expect(studio.get('.state').text()).toBe('nur intern')
  })

  it('ohne laufenden Endpunkt nur an oder aus, ohne Zahlen', () => {
    const wrapper = group({ endpoint: { state: 'stopped' } })
    expect(row(wrapper, 'extensions').get('.state').text()).toBe('an')
  })

  it('der Schalter meldet Server und Wert und bleibt, bis die Einstellung folgt', async () => {
    const wrapper = group()
    const box = row(wrapper, 'inbox').get<HTMLInputElement>('input[name="mcp-server-inbox"]')
    await box.setValue(false)
    expect(wrapper.emitted('toggle')).toEqual([['inbox', false]])
    expect(box.element.checked).toBe(true)
  })

  it('Details: Werkzeuge nur lesend, Clients mit Namen oder „unbekannter Client“, „Verbindungen trennen“ je Server (Q25)', async () => {
    const wrapper = group()
    const extensions = row(wrapper, 'extensions')
    expect(extensions.find('.details').exists()).toBe(false)
    await extensions.get('.actions button').trigger('click')
    expect(extensions.get('.actions button').attributes('aria-expanded')).toBe('true')
    expect(extensions.get('.tools').text()).toBe('build_extension · extension_status')
    expect(extensions.find('.tools input').exists()).toBe(false)
    expect(extensions.findAll('.client-name').map((name) => name.text())).toEqual([
      'claude-code 2.4.1',
      'unbekannter Client'
    ])
    expect(extensions.get('.client-meta').text()).toMatch(/^seit 10:42 · 11 Aufrufe$/)
    await extensions.get('.details-head button').trigger('click')
    expect(wrapper.emitted('disconnect')).toEqual([['extensions']])
  })

  it('die letzten Aufrufe: Zeit, Werkzeug, Dauer, ok oder Grund als Wort; rot nur ein Fehlschlag (Q27)', () => {
    const wrapper = group({ open: 'extensions' })
    const rows = row(wrapper, 'extensions').findAll('tbody tr')
    expect(rows).toHaveLength(14)
    expect(rows[0]!.findAll('td').map((cell) => cell.text())).toEqual(['10:42:07', 'build_extension', '12 ms', 'ok'])
    const refused = rows[2]!.findAll('td')[3]!
    expect(refused.text()).toBe('Ordner nicht offen')
    expect(refused.classes()).toEqual(['refused'])
    const failed = rows[9]!.findAll('td')[3]!
    expect(failed.text()).toBe('fehlgeschlagen')
    expect(failed.classes()).toContain('failed')
  })

  it('mit 200 Aufrufen stehen alle in der Liste fester Höhe, der Kopf bleibt', () => {
    const wrapper = group({ open: 'extensions', count: MCP_CALL_LOG_SIZE })
    const list = row(wrapper, 'extensions').get('.calls')
    expect(list.findAll('tbody tr')).toHaveLength(200)
    expect(list.attributes('tabindex')).toBe('0')
    expect(list.attributes('aria-label')).toBe('Letzte Aufrufe')
  })

  it('studio aufgeklappt zeigt nur seine Werkzeuge, ohne Clients und Aufrufe', () => {
    const wrapper = group({ open: 'studio' })
    const studio = row(wrapper, 'studio')
    expect(studio.get('.tools').text()).toContain('report_result')
    expect(studio.find('.clients').exists()).toBe(false)
    expect(studio.find('.calls').exists()).toBe(false)
  })

  it('„Token erneuern“ nennt alle Verbindungen aller Server', async () => {
    const wrapper = group()
    await wrapper.get('[aria-haspopup="dialog"]').trigger('click')
    expect(wrapper.get('#renew-dialog-title').text()).toBe('Token erneuern und 3 Verbindungen trennen?')
  })
})

/** Ein Beitrag einer Erweiterung zum Abschnitt *Ohne laufende App (stdio)*, wie die Inbox ihn bringt. */
const StdioProbe = defineComponent(() => () => h('p', { class: 'stdio-probe' }, 'stdio der Probe'))

describe('Gruppe „MCP-Server“: Abschnitt Ohne laufende App (stdio) (mcp-server/09)', () => {
  it('steht zuletzt und ist ab Werk zugeklappt; „Anzeigen“ zeigt die Beiträge, „Ausblenden“ klappt zu', async () => {
    const wrapper = group({ stdio: [StdioProbe] })
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      'Endpunkt',
      'Server',
      'Im Projekt',
      'Ohne laufende App (stdio)'
    ])
    const section = wrapper.get('[data-section="stdio"]')
    const toggle = section.get('button[aria-expanded]')
    expect(toggle.text()).toBe('Anzeigen')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(section.find('.stdio-probe').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.text()).toBe('Ausblenden')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(section.get(`#${toggle.attributes('aria-controls')}`).text()).toBe('stdio der Probe')

    await toggle.trigger('click')
    expect(section.find('.stdio-probe').exists()).toBe(false)
  })

  it('ohne Beitrag (die Inbox ist aus) fehlt der Abschnitt', () => {
    expect(group({ stdio: [] }).find('[data-section="stdio"]').exists()).toBe(false)
    expect(group().find('[data-section="stdio"]').exists()).toBe(false)
  })
})

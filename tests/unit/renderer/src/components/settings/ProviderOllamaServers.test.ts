import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { settings as settingsContract } from '@src/shared/contract/settings'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'
import { settingDefaults } from '@src/shared/settings'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ProviderOllamaServers from '@src/renderer/src/components/settings/ProviderOllamaServers.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

const docs: McpServer = { name: 'docs', transport: { type: 'http', url: 'http://127.0.0.1:3000/mcp' } }
const files: McpServer = { name: 'files', transport: { type: 'stdio', command: 'npx', args: ['-y', 'files'] } }

async function entry(
  options: { folder?: string; stored?: Partial<ReturnType<typeof settingDefaults>>; language?: 'de' | 'en' } = {}
) {
  const api = createFakeApi()
  api.answer(settingsContract.all, () => ({ ...settingDefaults(), ...options.stored }))
  const mounted = mountWithApp(ProviderOllamaServers, { api, language: options.language ?? 'de' })
  if (options.folder) useEnvironmentStore().environment = { name: 'demo', path: absolutePath(options.folder) }
  useSettingsStore().follow()
  await flushPromises()
  const rows = () =>
    mounted.wrapper.findAll('[data-setting^="ollama-server-"].settings-row').map((row) => ({
      name: row.get('.settings-row-label > span').text(),
      scope: row.get('.settings-row-scope').text(),
      summary: row.get('.summary').text()
    }))
  return { ...mounted, rows }
}

describe('Einstellungen › Anbieter › Ollama: MCP-Server (ollama-integration/11, G12, G23)', () => {
  it('nennt die Server dieses Ordners vor denen für alle Ordner, mit Geltung als Wort', async () => {
    const stored = { ollamaMcpServers: [docs], ollamaFolderMcpServers: { '/demo': [files], '/anders': [docs] } }
    const { wrapper, rows } = await entry({ folder: '/demo', stored })
    expect(wrapper.get('[data-setting="ollama-servers"]').text()).toContain('MCP-Server')
    expect(rows()).toEqual([
      { name: 'files', scope: 'Dieser Ordner', summary: 'npx -y files' },
      { name: 'docs', scope: 'Alle Ordner', summary: 'http://127.0.0.1:3000/mcp' }
    ])
  })

  it('fügt einen stdio-Server für diesen Ordner hinzu, Argumente je Zeile', async () => {
    const { wrapper, api } = await entry({ folder: '/demo' })
    await wrapper.get('.add-server').trigger('click')
    await wrapper.get('.server-name').setValue('files')
    expect((wrapper.get('.server-scope').element as HTMLSelectElement).value).toBe('folder')
    await wrapper.get('.server-command').setValue('npx')
    await wrapper.get('.server-args').setValue('-y\nfiles')
    await wrapper.get('.server-env').setValue('TOKEN=abc')
    await wrapper.get('.save').trigger('click')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({
      key: 'ollamaFolderMcpServers',
      value: { '/demo': [{ ...files, transport: { ...files.transport, env: { TOKEN: 'abc' } } }] }
    })
    expect(wrapper.find('.server-form').exists()).toBe(false)
  })

  it('fügt einen HTTP-Server für alle Ordner hinzu; ohne Ordner gibt es keine Wahl der Geltung', async () => {
    const { wrapper, api } = await entry()
    await wrapper.get('.add-server').trigger('click')
    expect(wrapper.find('.server-scope').exists()).toBe(false)
    await wrapper.get('.server-name').setValue('docs')
    await wrapper.get('.server-type').setValue('http')
    expect(wrapper.find('.server-command').exists()).toBe(false)
    await wrapper.get('.server-url').setValue('http://127.0.0.1:3000/mcp')
    await wrapper.get('.save').trigger('click')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'ollamaMcpServers', value: [docs] })
  })

  it('ein ungültiger Eintrag oder ein vergebener Name schreibt nichts und sagt es als Wort', async () => {
    const { wrapper, api } = await entry({ stored: { ollamaMcpServers: [docs] } })
    await wrapper.get('.add-server').trigger('click')
    await wrapper.get('.server-name').setValue('mit leer')
    await wrapper.get('.server-command').setValue('node')
    await wrapper.get('.save').trigger('click')
    const invalid = () => wrapper.findAll('[aria-invalid="true"]').map((field) => field.classes()[0])
    expect(wrapper.get('.server-form .state.error').text()).toBe('Name ungültig')
    expect(invalid()).toEqual(['server-name'])
    await wrapper.get('.server-name').setValue('docs')
    await wrapper.get('.save').trigger('click')
    expect(wrapper.get('.server-form .state.error').text()).toBe('Name schon vergeben')
    expect(invalid()).toEqual(['server-name'])
    await wrapper.get('.server-name').setValue('neu')
    await wrapper.get('.server-env').setValue('OHNE_WERT')
    await wrapper.get('.save').trigger('click')
    expect(wrapper.get('.server-form .state.error').text()).toBe('Variable ungültig')
    expect(invalid()).toEqual(['server-env'])
    await wrapper.get('.server-env').setValue('')
    await wrapper.get('.server-command').setValue('')
    await wrapper.get('.save').trigger('click')
    expect(wrapper.get('.server-form .state.error').text()).toBe('Befehl ungültig')
    expect(invalid()).toEqual(['server-command'])
    await wrapper.get('.server-type').setValue('http')
    await wrapper.get('.server-url').setValue('ftp://a')
    await wrapper.get('.save').trigger('click')
    expect(wrapper.get('.server-form .state.error').text()).toBe('Adresse ungültig')
    expect(invalid()).toEqual(['server-url'])
    expect(api.settings.set).not.toHaveBeenCalled()
    await wrapper.get('.cancel').trigger('click')
    expect(wrapper.find('.server-form').exists()).toBe(false)
  })

  it('nennt den Fehler auch auf Englisch mit dem Feld', async () => {
    const { wrapper } = await entry({ language: 'en' })
    await wrapper.get('.add-server').trigger('click')
    await wrapper.get('.server-name').setValue('x')
    await wrapper.get('.server-args').setValue('a'.repeat(5000))
    await wrapper.get('.server-command').setValue('node')
    await wrapper.get('.save').trigger('click')
    expect(wrapper.get('.server-form .state.error').text()).toBe('Invalid arguments')
    expect(wrapper.get('.server-args').attributes('aria-invalid')).toBe('true')
  })

  it('bearbeitet einen Server an seiner Stelle und verschiebt ihn mit der Geltung', async () => {
    const stored = { ollamaMcpServers: [docs, files] }
    const { wrapper, api } = await entry({ folder: '/demo', stored })
    await wrapper.findAll('.edit')[1]!.trigger('click')
    expect((wrapper.get('.server-command').element as HTMLInputElement).value).toBe('npx')
    await wrapper.get('.server-name').setValue('dateien')
    await wrapper.get('.save').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'ollamaMcpServers',
      value: [docs, { ...files, name: 'dateien' }]
    })
    await wrapper.findAll('.edit')[0]!.trigger('click')
    await wrapper.get('.server-scope').setValue('folder')
    await wrapper.get('.save').trigger('click')
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'ollamaMcpServers', value: [{ ...files, name: 'dateien' }] })
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ollamaFolderMcpServers', value: { '/demo': [docs] } })
  })

  it('entfernt einen Server', async () => {
    const { wrapper, api } = await entry({ stored: { ollamaMcpServers: [docs, files] } })
    await wrapper.findAll('.remove')[0]!.trigger('click')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'ollamaMcpServers', value: [files] })
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await entry({ language: 'en', stored: { ollamaMcpServers: [docs] } })
    expect(wrapper.get('.add-server').text()).toBe('Add server')
    expect(wrapper.get('.remove').text()).toBe('Remove')
  })
})

import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import McpEndpoint from '@src/renderer/src/components/mcp-server/McpEndpoint.vue'
import type { McpEndpointState } from '@src/shared/mcp/endpoint'

const TOKEN = `mm_7Qf2${'x'.repeat(39)}`

function endpoint(
  state: McpEndpointState,
  more: { token?: string | undefined; windows?: boolean; port?: number } = {}
) {
  return mountWithApp(McpEndpoint, {
    attach: true,
    api: {
      host: { id: more.windows ? 'win32' : 'linux' },
      clipboard: { writeText: () => Promise.resolve({ ok: true }) }
    },
    props: {
      endpoint: state,
      withApp: false,
      port: more.port ?? 47615,
      token: 'token' in more ? more.token : TOKEN,
      connections: 3,
      windows: more.windows ?? false
    }
  })
}

describe('Abschnitt Endpunkt der Gruppe „MCP-Server“ (mcp-server/07)', () => {
  it.each([
    [{ state: 'off' }, 'aus', 'Starten', false],
    [{ state: 'starting', port: 47615 }, 'startet', 'Stoppen', false],
    [{ state: 'running', port: 47615 }, 'läuft auf Port 47615', 'Stoppen', false],
    [{ state: 'port-in-use', port: 47615 }, 'Port belegt', 'Erneut versuchen', true],
    [{ state: 'bind-failed', port: 47615 }, 'fehlgeschlagen', 'Erneut versuchen', true],
    [{ state: 'stopped' }, 'gestoppt', 'Starten', false]
  ] as const)(
    'Zustand %j als Wort mit seinem Knopf; rot nur Port belegt und fehlgeschlagen',
    (state, word, button, red) => {
      const { wrapper } = endpoint(state)
      const shown = wrapper.get('.state')
      expect(shown.text()).toBe(word)
      expect(shown.attributes('role')).toBe('status')
      expect(shown.classes('failed')).toBe(red)
      expect(wrapper.get('.control-row button').text()).toBe(button)
      // Die Adresse nur, solange er läuft; der Port nur gestoppt änderbar (Q26).
      expect(wrapper.find('code.value').exists()).toBe(state.state === 'running')
      const portLocked = state.state === 'running' || state.state === 'starting'
      expect(wrapper.get<HTMLInputElement>('input[name="mcp-port"]').element.disabled).toBe(portLocked)
      expect(wrapper.get<HTMLButtonElement>('.control-row button').element.disabled).toBe(state.state === 'starting')
    }
  )

  it('läuft: die Adresse auf 127.0.0.1 mit Port; Stoppen meldet stop, Starten meldet start', async () => {
    const { wrapper } = endpoint({ state: 'running', port: 47615 })
    expect(wrapper.get('code.value').text()).toBe('http://127.0.0.1:47615')
    await wrapper.get('.control-row button').trigger('click')
    expect(wrapper.emitted('stop')).toHaveLength(1)
    const off = endpoint({ state: 'port-in-use', port: 47615 }).wrapper
    await off.get('.control-row button').trigger('click')
    expect(off.emitted('start')).toHaveLength(1)
  })

  it('„Mit der App starten“ meldet den Schalter', async () => {
    const { wrapper } = endpoint({ state: 'off' })
    await wrapper.get('input[name="mcp-with-app"]').setValue(true)
    expect(wrapper.emitted('update:withApp')).toEqual([[true]])
  })

  it('Port: ein gültiger Wert geht nach oben, ein ungültiger zeigt eine rote Zeile und geht nicht (Q26)', async () => {
    const { wrapper } = endpoint({ state: 'stopped' })
    const port = wrapper.get('input[name="mcp-port"]')
    // `setValue` löst `change` aus, wie das Verlassen des Felds.
    await port.setValue('80')
    expect(wrapper.get('.field-hint').text()).toBe('Port zwischen 1024 und 65535')
    expect(port.attributes('aria-invalid')).toBe('true')
    expect(wrapper.emitted('update:port')).toBeUndefined()
    await port.setValue('50000')
    expect(wrapper.find('.field-hint').exists()).toBe(false)
    expect(wrapper.emitted('update:port')).toEqual([[50000]])
  })

  it('Token: gekürzt auf dem Bildschirm, vollständig in der Zwischenablage (Q9, Q24)', async () => {
    const { wrapper, api } = endpoint({ state: 'off' })
    expect(wrapper.get('.token-line').text()).toBe('export MINIMAP_MCP_TOKEN=mm_7Qf2••••••••••')
    expect(wrapper.text()).not.toContain(TOKEN)
    await wrapper.get('.token button').trigger('click')
    await flushPromises()
    expect(api.clipboard.writeText).toHaveBeenCalledWith(`export MINIMAP_MCP_TOKEN=${TOKEN}`)
    expect(wrapper.get('.token button').text()).toBe('Kopiert')
  })

  it('unter Windows die Form für PowerShell', async () => {
    const { wrapper, api } = endpoint({ state: 'off' }, { windows: true })
    expect(wrapper.get('.token-line').text()).toBe('$env:MINIMAP_MCP_TOKEN = "mm_7Qf2••••••••••"')
    await wrapper.get('.token button').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(`$env:MINIMAP_MCP_TOKEN = "${TOKEN}"`)
  })

  it('mit einem anderen Port kopiert die Zeile auch MINIMAP_MCP_PORT, beim Lauf den gebundenen', async () => {
    const { wrapper, api } = endpoint({ state: 'running', port: 50123 }, { port: 50123 })
    expect(wrapper.get('.token-line').text()).toBe('export MINIMAP_MCP_TOKEN=mm_7Qf2•••••••••• MINIMAP_MCP_PORT=50123')
    await wrapper.get('.token button').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(`export MINIMAP_MCP_TOKEN=${TOKEN} MINIMAP_MCP_PORT=50123`)
  })

  it('ohne gelesenen Token wartet „Kopieren“', () => {
    const { wrapper } = endpoint({ state: 'off' }, { token: undefined })
    expect(wrapper.get<HTMLButtonElement>('.token button').element.disabled).toBe(true)
  })

  it('„Token erneuern …“ fragt erst und nennt die Verbindungen; erst „Erneuern“ meldet renew', async () => {
    const { wrapper } = endpoint({ state: 'running', port: 47615 })
    await wrapper.get('[aria-haspopup="dialog"]').trigger('click')
    expect(wrapper.emitted('renew')).toBeUndefined()
    expect(wrapper.get('#renew-dialog-title').text()).toBe('Token erneuern und 3 Verbindungen trennen?')
    await wrapper.get('.renew-dialog .actions .button.quiet').trigger('click')
    expect(wrapper.emitted('renew')).toBeUndefined()
    expect(wrapper.find('.renew-dialog').exists()).toBe(false)
    await wrapper.get('[aria-haspopup="dialog"]').trigger('click')
    await wrapper.get('.renew-dialog .button.danger').trigger('click')
    expect(wrapper.emitted('renew')).toHaveLength(1)
    expect(wrapper.find('.renew-dialog').exists()).toBe(false)
  })

  it('nach Esc in „Token erneuern“ steht der Fokus wieder auf dem Knopf', async () => {
    // happy-dom gibt den Fokus beim Schließen nicht zurück; ein Browser tut es (HTML, „close the dialog“).
    let before: Element | null = null
    vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) {
      before = document.activeElement
      this.open = true
      this.querySelector<HTMLElement>('[autofocus]')?.focus()
    })
    vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) {
      this.open = false
      if (before instanceof HTMLElement) before.focus()
    })
    try {
      const { wrapper } = endpoint({ state: 'running', port: 47615 })
      const renew = wrapper.get<HTMLButtonElement>('[aria-haspopup="dialog"]')
      renew.element.focus()
      await renew.trigger('click')
      const dialog = wrapper.get('.renew-dialog')
      expect(dialog.element.contains(document.activeElement)).toBe(true)
      dialog.element.dispatchEvent(new Event('cancel', { cancelable: true }))
      await flushPromises()
      expect(wrapper.find('.renew-dialog').exists()).toBe(false)
      expect(document.activeElement).toBe(renew.element)
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('Englisch aus dem Katalog', () => {
    const { wrapper } = mountWithApp(McpEndpoint, {
      language: 'en',
      props: {
        endpoint: { state: 'running', port: 1234 },
        withApp: false,
        port: 1234,
        token: TOKEN,
        connections: 0,
        windows: false
      }
    })
    expect(wrapper.get('.state').text()).toBe('running on port 1234')
    expect(wrapper.get('.control-row button').text()).toBe('Stop')
  })
})

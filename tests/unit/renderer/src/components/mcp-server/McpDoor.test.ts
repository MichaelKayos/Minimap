/** Die Zeile „Lokale Tür“ im Abschnitt Endpunkt (agenten-zugriff/16): der Zustand als Wort, geschlossen mit Grund. */
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import McpDoor from '@src/renderer/src/components/mcp-server/McpDoor.vue'
import type { AgentDoorState } from '@src/shared/agent-api/door-state'

const line = (door: AgentDoorState) => mountWithApp(McpDoor, { props: { door } }).wrapper

describe('Zeile „Lokale Tür“', () => {
  it('nennt öffnet und offen als ruhiges Wort', () => {
    expect(line({ state: 'opening' }).get('[data-setting="agent-door"]').text()).toBe('Lokale Türöffnet')
    const open = line({ state: 'open' })
    expect(open.get('.door').text()).toBe('offen')
    expect(open.get('.door').attributes('data-state')).toBe('open')
  })

  it.each([
    ['access-list-failed', 'geschlossen · Zugriffsliste'],
    ['listen-failed', 'geschlossen · Lauschen'],
    ['file-failed', 'geschlossen · Datei']
  ] as const)('geschlossen mit Grund %s: „%s“', (reason, text) => {
    const closed = line({ state: 'closed', reason })
    const status = closed.get('.door')
    expect(status.text()).toBe(text)
    expect(status.attributes('data-state')).toBe('closed')
    expect(status.attributes('data-reason')).toBe(reason)
    expect(status.classes()).not.toContain('failed')
  })
})

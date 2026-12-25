/** Wann die Seite „Azure DevOps“ liest, und was sie zu einer unbestätigten Verbindung zeigt (Entscheidungen 24 und 25). */
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import AzureDevOpsPage from '@src/renderer/src/components/azure-devops/AzureDevOpsPage.vue'
import type { ConnectionState } from '@src/shared/azure-devops/state'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const sued = { ...nord, organization: 'suedwind' }
const connected: ConnectionState = { kind: 'connected', connection: nord }
const unconfirmed: ConnectionState = { kind: 'unconfirmed', connection: nord }

// Sonst liest beim Fokus auch die Seite des vorigen Falls.
enableAutoUnmount(afterEach)

async function page(state: ConnectionState) {
  const service = { state }
  const api = createFakeApi()
  api.answer(azureDevOps.state, () => service.state)
  api.answer(azureDevOps.connect, () => ({ value: connected }))
  api.answer(azureDevOps.disconnect, () => ({ value: { kind: 'none' } }))
  api.answer(azureDevOps.items, () => [{ id: 1, title: 'Eins', edited: false }])
  api.answer(azureDevOps.backlog, () => ({ items: 1, edited: 0 }))
  const mounted = mountWithApp(AzureDevOpsPage, { api, attach: true })
  await flushPromises()
  const { wrapper } = mounted
  const click = async (name: string, within = '') => {
    const buttons = wrapper.findAll(`${within} button`)
    await buttons.find((one) => one.text().startsWith(name))?.trigger('click')
    await flushPromises()
  }
  const focus = async () => {
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
  }
  /** Wie oft die Seite seit dem letzten Mal Work Items und Stand las. */
  const reads = () => {
    const { items, backlog } = api.azureDevOps
    const counts = [items.mock.calls.length, backlog.mock.calls.length]
    items.mockClear()
    backlog.mockClear()
    return counts
  }
  return { ...mounted, api, service, click, focus, reads }
}

describe('Lesen', () => {
  it.each([connected, unconfirmed, { kind: 'none' } as const])('beim ersten Öffnen einmal: %o', async (state) => {
    expect((await page(state)).reads()).toEqual([1, 1])
  })

  it('beim Verbinden einmal, erst nach der Prüfung', async () => {
    const { api, click, reads } = await page(unconfirmed)
    let end!: () => void
    api.answer(azureDevOps.connect, () => new Promise((done) => (end = () => done({ value: connected }))))
    reads()
    await click('Verbindung bestätigen')
    await click('Verbinden', '[role="alertdialog"]')
    expect(reads()).toEqual([0, 0])
    end()
    await flushPromises()
    expect(reads()).toEqual([1, 1])
  })

  it('kommt das Fenster nach vorn, einmal, gleich ob die Verbindung dieselbe ist', async () => {
    const { service, focus, reads } = await page(connected)
    reads()
    await focus()
    expect(reads()).toEqual([1, 1])
    service.state = { kind: 'unconfirmed', connection: sued, before: nord }
    await focus()
    expect(reads()).toEqual([1, 1])
  })

  it('ändern sich Dateien, die Work Items einmal, auch wenn sich dabei die Verbindung ändert', async () => {
    const { api, service, reads } = await page(connected)
    const changed = async () => {
      api.emit('azureDevOps.backlogChanged', { items: 1, edited: 0 })
      await flushPromises()
    }
    reads()
    await changed()
    expect(reads()).toEqual([1, 0])
    service.state = { kind: 'unconfirmed', connection: sued, before: nord }
    await changed()
    expect(reads()).toEqual([1, 1])
  })

  it('beim erneuten Öffnen einmal', async () => {
    const { wrapper, api, pinia, reads } = await page(connected)
    wrapper.unmount()
    reads()
    mountWithApp(AzureDevOpsPage, { api, pinia, attach: true })
    await flushPromises()
    expect(reads()).toEqual([1, 1])
  })
})

describe('Unbestätigte Verbindung', () => {
  it.each([unconfirmed, { kind: 'unconfirmed', connection: sued, before: nord } as const])(
    'nennt den Stand über der Liste, mit einem primären Knopf: %o',
    async (state) => {
      const { wrapper } = await page(state)
      const stand = wrapper.get('.body .stand')
      expect(stand.findAll('span').map((one) => one.text())).toEqual([
        'Auf diesem Rechner noch nicht abgerufen',
        '1 offen'
      ])
      const tree = wrapper.get('[role="tree"]').element
      expect(stand.element.compareDocumentPosition(tree) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(wrapper.findAll('.button.primary').map((one) => one.text())).toEqual(['Verbindung bestätigen …'])
    }
  )

  it('„Trennen“ verwirft sie nach der Rückfrage, ohne Aufruf an den Dienst', async () => {
    const { wrapper, api, click } = await page(unconfirmed)
    await click('Trennen')
    expect(wrapper.get('[role="alertdialog"] h1').text()).toBe('Verbindung trennen?')
    expect(api.azureDevOps.disconnect).not.toHaveBeenCalled()
    await click('Trennen', '[role="alertdialog"]')
    expect(api.azureDevOps.disconnect.mock.calls).toEqual([[nord]])
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.find('[role="tree"]').exists()).toBe(false)
    expect(api.azureDevOps.connect).not.toHaveBeenCalled()
    expect(api.azureDevOps.fetch).not.toHaveBeenCalled()
  })

  it('getrennt wird nur, was die Rückfrage meinte', async () => {
    const { api, service, click, focus } = await page(unconfirmed)
    await click('Trennen')
    service.state = { kind: 'unconfirmed', connection: sued }
    await focus()
    await click('Trennen', '[role="alertdialog"]')
    expect(api.azureDevOps.disconnect.mock.calls).toEqual([[nord]])
  })
})

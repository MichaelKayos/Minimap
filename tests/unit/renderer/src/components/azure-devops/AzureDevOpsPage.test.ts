/** Die Seite „Azure DevOps“ (azure-devops/02, 03, 04) je Zustand des Clickdummys, bis zu den Aufrufen der Fake-API. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AzureDevOpsPage from '@src/renderer/src/components/azure-devops/AzureDevOpsPage.vue'
import type { BacklogState, FetchReason, FetchReport } from '@src/shared/azure-devops/backlog'
import type { ConnectionReason } from '@src/shared/azure-devops/reasons'
import type { ConnectionState } from '@src/shared/azure-devops/state'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { mountWithApp, type MountOptions } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const none: ConnectionState = { kind: 'none' }

type Outcome = { value: ConnectionState } | { reason: ConnectionReason }

async function page(
  states: ConnectionState | (() => ConnectionState),
  options: Pick<MountOptions<typeof AzureDevOpsPage>, 'language'> & { backlog?: () => BacklogState } = {},
  connect: () => Outcome | Promise<Outcome> = () => ({ value: { kind: 'connected', connection: nord } })
) {
  const api = createFakeApi()
  api.answer(azureDevOps.state, typeof states === 'function' ? states : () => states)
  api.answer(azureDevOps.connect, connect)
  api.answer(azureDevOps.disconnect, () => ({ value: none }))
  api.answer(azureDevOps.backlog, options.backlog ?? (() => ({ items: 0, edited: 0 })))
  const { wrapper } = mountWithApp(AzureDevOpsPage, {
    api,
    attach: true,
    ...(options.language && { language: options.language })
  })
  await flushPromises()
  const button = (name: string) => {
    const found = wrapper.findAll('button').find((one) => one.text().startsWith(name))
    if (!found) throw new Error(`Kein Knopf „${name}“`)
    return found
  }
  const names = () => wrapper.findAll('button').map((one) => one.text())
  const dialog = () => wrapper.find('[role="alertdialog"]')
  const answer = async (name: string) => {
    const found = dialog()
      .findAll('button')
      .find((one) => one.text().startsWith(name))
    await found?.trigger('click')
    await flushPromises()
  }
  const inputs = () => wrapper.findAll('input')
  const values = () => inputs().map(({ element }) => element.value)
  const fill = async (organization: string, project: string) => {
    await inputs()[0]?.setValue(organization)
    await inputs()[1]?.setValue(project)
  }
  return { wrapper, api, button, names, dialog, answer, values, fill }
}

const facts = (root: { findAll(selector: string): { text(): string }[] }) =>
  root.findAll('dt, dd').map((part) => part.text())

describe('Verbinden', () => {
  it('belegt aus origin vor und nennt die Herkunft; verbunden wird erst nach der Rückfrage', async () => {
    const { wrapper, api, button, dialog, answer, values } = await page({ kind: 'none', suggestion: nord })
    expect(values()).toEqual(['nordlicht', 'Nordlicht App'])
    expect(wrapper.findAll('.caption').map((one) => one.text())).toEqual([
      'Organisation · Aus origin',
      'Projekt · Aus origin'
    ])
    await wrapper.find('form').trigger('submit')
    expect(api.azureDevOps.connect).not.toHaveBeenCalled()
    expect(dialog().find('h1').text()).toBe('Mit Azure DevOps verbinden?')
    expect(facts(dialog())).toEqual([
      'Organisation',
      'nordlicht',
      'Projekt',
      'Nordlicht App',
      'Adresse',
      'https://dev.azure.com/nordlicht',
      'Im Repository',
      '.minimap/azure-devops/connection.json.minimap/azure-devops/backlog/*.md',
      'Sichtbar für',
      'alle mit Zugriff auf das Repository'
    ])
    await answer('Verbinden')
    expect(api.azureDevOps.connect).toHaveBeenCalledWith(nord)
    expect(dialog().exists()).toBe(false)
    expect(wrapper.findAll('.stand span').map((one) => one.text())).toEqual([
      'nordlicht / Nordlicht App',
      'Noch nicht abgerufen'
    ])
    expect(button('Trennen').exists()).toBe(true)
  })

  it('„Abbrechen“ in der Rückfrage verbindet nicht und behält die Eingabe', async () => {
    const { wrapper, api, answer, fill, values } = await page(none)
    await fill('nordlicht', 'Nordlicht App')
    await wrapper.find('form').trigger('submit')
    await answer('Abbrechen')
    expect(api.azureDevOps.connect).not.toHaveBeenCalled()
    expect(values()).toEqual(['nordlicht', 'Nordlicht App'])
  })

  it.each([
    ['https://dev.azure.com/nordlicht', 'App', 'Nur Buchstaben, Ziffern und Bindestrich'],
    ['evil.example', 'App', 'Nur Buchstaben, Ziffern und Bindestrich'],
    ['nordlicht', '@C:/geheim.txt', 'Projektname nicht zulässig']
  ])('sperrt „Verbinden“ bei %s und %s und nennt den Fehler am Feld', async (organization, project, error) => {
    const { wrapper, api, button, dialog, fill } = await page(none)
    await fill(organization, project)
    expect(button('Verbinden').attributes('disabled')).toBeDefined()
    const invalid = wrapper.get('input[aria-invalid="true"]')
    expect(wrapper.get(`#${invalid.attributes('aria-describedby')}`).text()).toBe(error)
    await wrapper.find('form').trigger('submit')
    expect(dialog().exists()).toBe(false)
    expect(api.azureDevOps.connect).not.toHaveBeenCalled()
  })

  it('zeigt die laufende Prüfung; „Abbrechen“ führt zurück zum Formular, ohne Grund', async () => {
    let end!: (outcome: Outcome) => void
    const { wrapper, api, button, answer, fill, values } = await page(
      none,
      {},
      () => new Promise((done) => (end = done))
    )
    api.answer(azureDevOps.cancel, () => end({ reason: 'cancelled' }))
    await fill('nordlicht', 'Nordlicht App')
    await wrapper.find('form').trigger('submit')
    await answer('Verbinden')
    expect(wrapper.find('[role="status"]').text()).toBe('Verbindung wird geprüft')
    expect(facts(wrapper)).toEqual(['Organisation', 'nordlicht', 'Projekt', 'Nordlicht App'])
    // Der Knopf, der den Fokus hatte, ist weg: Er liegt an der Überschrift, nicht am Dokument.
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    // Das Fenster kommt nach vorn: Der Stand der Prüfung bleibt stehen.
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(wrapper.find('[role="status"]').text()).toBe('Verbindung wird geprüft')
    await button('Abbrechen').trigger('click')
    await flushPromises()
    expect(wrapper.find('.reason').exists()).toBe(false)
    expect(values()).toEqual(['nordlicht', 'Nordlicht App'])
  })

  it.each([
    ['program-missing', 'az CLI nicht gefunden'],
    ['extension-missing', 'az-Erweiterung azure-devops fehltaz extension add --name azure-devops'],
    ['signed-out', 'Nicht angemeldetaz login'],
    ['not-found-or-denied', 'Projekt nicht gefunden oder kein Zugriff'],
    ['timeout', 'Zeitüberschreitung'],
    ['unavailable', 'Azure DevOps nicht erreichbar']
  ] as const)('nennt den Grund %s als Wort und bietet „Erneut versuchen“', async (reason, text) => {
    const { wrapper, button, answer, fill } = await page(none, {}, () => ({ reason }))
    await fill('nordlicht', 'Nordlicht App')
    await wrapper.find('form').trigger('submit')
    await answer('Verbinden')
    expect(wrapper.get('.reason').attributes('role')).toBe('alert')
    expect(wrapper.get('.reason').text()).toBe(text)
    expect(button('Erneut versuchen').attributes('disabled')).toBeUndefined()
  })
})

describe('Verbindung aus dem Repository', () => {
  it('steht unbestätigt da; erst die Rückfrage verbindet', async () => {
    const { wrapper, api, button, answer } = await page({ kind: 'unconfirmed', connection: nord })
    expect(wrapper.find('.attention').text()).toBe('Nicht bestätigt')
    expect(facts(wrapper)).toEqual(['Organisation', 'nordlicht', 'Projekt', 'Nordlicht App'])
    expect(wrapper.find('form').exists()).toBe(false)
    await button('Verbindung bestätigen …').trigger('click')
    expect(api.azureDevOps.connect).not.toHaveBeenCalled()
    await answer('Verbinden')
    expect(api.azureDevOps.connect).toHaveBeenCalledWith(nord)
  })

  it('nennt nach einem Pull die bisherige, sobald das Fenster wieder vorn ist', async () => {
    let state: ConnectionState = { kind: 'connected', connection: nord }
    const { wrapper } = await page(() => state)
    state = { kind: 'unconfirmed', connection: { ...nord, organization: 'suedwind' }, before: nord }
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(wrapper.find('.attention').text()).toBe('Verbindung geändert · nicht bestätigt')
    expect(facts(wrapper).slice(-2)).toEqual(['Bisher', 'nordlicht / Nordlicht App'])
  })

  it('bestätigt nur, was die Rückfrage nannte, auch wenn sich der Stand darunter ändert', async () => {
    let state: ConnectionState = { kind: 'unconfirmed', connection: nord }
    const { api, button, answer } = await page(() => state)
    await button('Verbindung bestätigen …').trigger('click')
    state = { kind: 'unconfirmed', connection: { ...nord, organization: 'suedwind' } }
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    await answer('Verbinden')
    expect(api.azureDevOps.connect).toHaveBeenCalledWith(nord)
  })
})

describe('Trennen', () => {
  it('nennt in der Rückfrage, was gelöscht wird und was bleibt, und führt zum Formular', async () => {
    const { wrapper, api, button, dialog, answer } = await page({ kind: 'connected', connection: nord })
    await button('Trennen').trigger('click')
    expect(dialog().find('h1').text()).toBe('Verbindung trennen?')
    expect(facts(dialog())).toEqual([
      'Wird gelöscht',
      '.minimap/azure-devops/connection.json',
      'Bleibt',
      '.minimap/azure-devops/backlog/'
    ])
    await answer('Trennen')
    expect(api.azureDevOps.disconnect).toHaveBeenCalledWith(nord)
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('misslingt es, steht der Grund im Kopf', async () => {
    const { wrapper, api, button, answer } = await page({ kind: 'connected', connection: nord })
    api.answer(azureDevOps.disconnect, () => ({ reason: 'not-saved' }))
    await button('Trennen').trigger('click')
    await answer('Trennen')
    expect(wrapper.get('header .reason').text()).toBe('Verbindung nicht gespeichert')
  })
})

describe('Abrufen (azure-devops/03)', () => {
  const connected: ConnectionState = { kind: 'connected', connection: nord }
  const at = new Date(2026, 11, 23, 9, 5).getTime()
  const stand = (wrapper: Awaited<ReturnType<typeof page>>['wrapper']) =>
    wrapper.findAll('.stand span').map((one) => one.text())

  type FetchOutcome = { value: FetchReport } | { reason: FetchReason }
  /** Eine Seite, deren Abruf erst mit `end` antwortet. */
  async function fetching(state: BacklogState = { items: 0, edited: 0 }) {
    const setting = await page(connected, { backlog: () => state })
    let end!: (outcome: FetchOutcome) => void
    setting.api.answer(azureDevOps.fetch, () => new Promise((done) => (end = done)))
    await setting.button('Abrufen').trigger('click')
    await flushPromises()
    const finish = async (outcome: FetchOutcome) => {
      end(outcome)
      await flushPromises()
    }
    return { ...setting, finish }
  }

  it.each([
    [{ items: 0, edited: 0 }, ['Noch nicht abgerufen']],
    [{ items: 1204, edited: 0 }, ['Auf diesem Rechner noch nicht abgerufen', '1.204 offen']],
    [{ items: 0, edited: 0, fetched: { at, incomplete: false } }, ['Stand 23.12.26, 09:05', '0 offen']],
    [
      { items: 3, edited: 2, fetched: { at, incomplete: true } },
      ['Stand 23.12.26, 09:05', 'Abruf unvollständig', '3 offen', '2 von Hand geändert']
    ]
  ])('nennt den Stand als Wort: %o', async (state, texts) => {
    const { wrapper, names } = await page(connected, { backlog: () => state })
    expect(stand(wrapper)).toEqual(['nordlicht / Nordlicht App', ...texts])
    expect(names()).toEqual(['Trennen', 'Abrufen'])
  })

  it('zeigt den Fortschritt; „Abbrechen“ beendet den Abruf mit „Abruf abgebrochen“', async () => {
    const { wrapper, api, button, names, finish } = await fetching()
    expect(names()).toEqual(['Trennen', 'Abbrechen'])
    expect(button('Trennen').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[role="status"]').text()).toBe('Work Items abrufen')
    api.emit('azureDevOps.backlogChanged', { items: 0, edited: 0, running: { done: 200, total: 1450 } })
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe('Work Items abrufen · 200 von 1.450')
    // Der Knopf, der den Fokus hatte, ist weg: Er liegt an der Überschrift, nicht am Dokument.
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    await button('Abbrechen').trigger('click')
    expect(api.azureDevOps.cancelFetch).toHaveBeenCalledOnce()
    await finish({ reason: 'cancelled' })
    expect(wrapper.get('.reason').text()).toBe('Abruf abgebrochen')
    expect(names()).toEqual(['Trennen', 'Abrufen'])
  })

  it('nennt jede Datei, die der Abruf stehen ließ, mit dem Grund', async () => {
    const { wrapper, finish } = await fetching()
    await finish({
      value: {
        incomplete: true,
        kept: [
          { file: '1.md', why: 'edited' },
          { file: '2.md', why: 'foreign' },
          { file: '3.md', why: 'changed' },
          { file: '4.md', why: 'not-written' },
          { file: '5.md', why: 'unseen' },
          { file: '6.md', why: 'not-removed' }
        ]
      }
    })
    expect(wrapper.get('.kept p').text()).toBe('Stehen gelassen · 6')
    expect(wrapper.findAll('.kept li').map((one) => one.text())).toEqual([
      '1.md von Hand geändert',
      '2.md nicht zuzuordnen',
      '3.md inzwischen geändert',
      '4.md nicht geschrieben',
      '5.md nicht mehr sichtbar',
      '6.md nicht entfernt'
    ])
  })

  it.each([
    ['too-many', 'Zu viele offene Work Items · höchstens 2.000'],
    ['signed-out', 'Nicht angemeldetaz login'],
    ['not-written', 'Backlog nicht geschrieben']
  ] as const)('nennt den Grund %s im Kopf', async (reason, text) => {
    const { wrapper, finish } = await fetching()
    await finish({ reason })
    expect(wrapper.get('header .reason').text()).toBe(text)
  })

  it('zeigt den Abruf eines anderen Fensters und bietet „Abbrechen“', async () => {
    const { wrapper, api, names } = await page(connected)
    api.emit('azureDevOps.backlogChanged', { items: 0, edited: 0, running: { done: 0, total: 5 } })
    await flushPromises()
    expect(names()).toEqual(['Trennen', 'Abbrechen'])
    api.emit('azureDevOps.backlogChanged', { items: 5, edited: 0, fetched: { at, incomplete: false } })
    await flushPromises()
    expect(names()).toEqual(['Trennen', 'Abrufen'])
    expect(stand(wrapper)).toContain('5 offen')
  })

  describe('Rückfrage zu von Hand geänderten Dateien (azure-devops/04)', () => {
    const waiting: BacklogState = {
      items: 3,
      edited: 2,
      running: { done: 3, total: 3 },
      question: {
        id: 'frage-1',
        files: [
          { file: '4712.md', title: 'Export <b>prüfen</b>', change: 'update' },
          { file: '4718.md', change: 'remove' }
        ]
      }
    }
    /** Der Abruf wartet auf die Antwort; danach meldet der Hauptprozess den Stand ohne Frage. */
    async function asked() {
      const setting = await fetching()
      const { api } = setting
      api.emit('azureDevOps.backlogChanged', waiting)
      await flushPromises()
      return setting
    }

    it('nennt jede Datei und was mit ihr geschieht; Schließen hat den Fokus, nicht das Überschreiben', async () => {
      const { dialog } = await asked()
      expect(dialog().get('h1').text()).toBe('Von Hand geänderte Dateien überschreiben?')
      expect(
        dialog()
          .findAll('li')
          .map((one) => one.text())
      ).toEqual(['4712.md Export <b>prüfen</b>Neuer Stand', '4718.md Nicht mehr offen'])
      const buttons = dialog().findAll('.actions button')
      expect(buttons.map((one) => one.text())).toEqual(['Abbrechen Esc', 'Behalten', 'Überschreiben'])
      expect(buttons[0]?.attributes()).toHaveProperty('autofocus')
      expect(buttons[2]?.classes()).toContain('danger')
    })

    it.each([
      ['Behalten', 'keep'],
      ['Überschreiben', 'overwrite']
    ] as const)('„%s“ antwortet mit der Kennung der Frage, ohne Dateien', async (name, value) => {
      const { api, dialog, answer, finish } = await asked()
      await answer(name)
      expect(api.azureDevOps.answerOverwrite.mock.calls).toEqual([[{ question: 'frage-1', answer: value }]])
      expect(api.azureDevOps.cancelFetch).not.toHaveBeenCalled()
      await finish({ value: { incomplete: false, kept: [] } })
      expect(dialog().exists()).toBe(false)
    })

    it('„Abbrechen“ bricht den Abruf ab, statt zu antworten', async () => {
      const { wrapper, api, answer, finish } = await asked()
      await answer('Abbrechen')
      expect(api.azureDevOps.cancelFetch).toHaveBeenCalledOnce()
      expect(api.azureDevOps.answerOverwrite).not.toHaveBeenCalled()
      await finish({ reason: 'cancelled' })
      expect(wrapper.get('.reason').text()).toBe('Abruf abgebrochen')
    })

    it('steht auch da, wenn die Seite erst danach wieder aufgeht', async () => {
      const { dialog } = await page(connected, { backlog: () => waiting })
      expect(dialog().findAll('li')).toHaveLength(2)
    })
  })

  it('hat sich die Verbindung geändert, führt die Seite zur neuen', async () => {
    let state: ConnectionState = connected
    const { wrapper, api, button } = await page(() => state)
    state = { kind: 'unconfirmed', connection: { ...nord, organization: 'suedwind' }, before: nord }
    api.answer(azureDevOps.fetch, () => ({ reason: 'changed' }))
    await button('Abrufen').trigger('click')
    await flushPromises()
    expect(wrapper.find('.attention').text()).toBe('Verbindung geändert · nicht bestätigt')
    expect(wrapper.find('.reason').exists()).toBe(false)
  })
})

it('auf Englisch', async () => {
  const { wrapper, names } = await page({ kind: 'none', suggestion: nord }, { language: 'en' })
  expect(names()).toEqual(['Connect'])
  expect(wrapper.findAll('.caption').map((one) => one.text())).toEqual([
    'Organization · From origin',
    'Project · From origin'
  ])
})

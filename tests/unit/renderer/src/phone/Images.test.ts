/** Bilder an einer Nachricht vom Handy (remote-control/51): einfügen, wählen, entfernen, senden und behalten. */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RemoteOffer } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, click, open, openTab, pairedPage, settle } from './phone-page'

// happy-dom zeichnet nicht: Jedes Bild wird zu einer Adresse mit seinem Inhalt, „kaputt“ zu keiner.
vi.mock('@src/renderer/src/phone/composer/shrink-image', () => ({
  shrinkImage: async (file: Blob) => {
    const text = await file.text()
    return text === 'kaputt' ? undefined : `data:image/jpeg;base64,${text}`
  }
}))

const ID = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b12'
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  computer = fakeComputer()
  computer.state.start = true
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

const image = (text: string) => new File([text], 'image.png', { type: 'image/png' })
/** Einfügen im Textfeld; `text`: was daneben als Text in der Zwischenablage liegt. */
async function paste(page: VueWrapper, files: File[], text = ''): Promise<Event> {
  const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), {
    clipboardData: { files, getData: () => text }
  })
  page.get('textarea').element.dispatchEvent(event)
  await settle()
  return event
}
const shown = (page: VueWrapper) => page.findAll('.images img').map((item) => item.attributes('src'))
const url = (text: string) => `data:image/jpeg;base64,${text}`

async function chat(view: object = {}): Promise<VueWrapper> {
  computer.add({ id: ID, title: 'Chat' }, { writable: true, images: true, ...view })
  const page = await pairedPage()
  await open(page)
  return page
}

it('schickt eingefügte Bilder mit und leert das Feld erst, wenn sie ankamen', async () => {
  const page = await chat()
  expect((await paste(page, [image('EINS'), image('ZWEI')])).defaultPrevented).toBe(true)
  expect(shown(page)).toEqual([url('EINS'), url('ZWEI')])
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  await click(page, 'Bild 1 entfernen')
  await page.get('textarea').setValue('Was ist das?')
  computer.state.refuse = 'busy'
  await page.get('form').trigger('submit')
  await settle()
  expect(shown(page)).toEqual([url('ZWEI')])
  computer.state.refuse = undefined
  await page.get('form').trigger('submit')
  await settle()
  expect(computer.sent.at(-1)?.body).toEqual({
    id: ID,
    request: expect.any(String),
    sequence: 1,
    prompt: 'Was ist das?',
    images: [url('ZWEI')]
  })
  expect(shown(page)).toEqual([])
})

it('behält Bilder auf dem Weg zur Liste und zurück, je Chat', async () => {
  computer.add({ id: 'b', title: 'Anderer' }, { writable: true, images: true })
  const page = await chat()
  const rows = () => page.findAll('.row-button')
  await click(page, 'Zurück')
  await rows()
    .find((row) => row.text().includes('Chat'))!
    .trigger('click')
  await settle()
  await paste(page, [image('EINS')])
  await click(page, 'Zurück')
  await rows()
    .find((row) => row.text().includes('Anderer'))!
    .trigger('click')
  await settle()
  expect(shown(page)).toEqual([])
  await click(page, 'Zurück')
  await rows()
    .find((row) => row.text().includes('Chat'))!
    .trigger('click')
  await settle()
  expect(shown(page)).toEqual([url('EINS')])
})

it('liest auf Knopfdruck die Zwischenablage, weil iOS dort kein „Einfügen“ anbietet', async () => {
  const read = vi.fn(async () => [{ types: ['image/png'], getType: async () => image('KOPIE') }])
  vi.spyOn(navigator.clipboard, 'read').mockImplementation(read as never)
  const page = await chat()
  await click(page, 'Hinzufügen')
  await click(page, 'Einfügen')
  expect(shown(page)).toEqual([url('KOPIE')])
  expect(page.find('.ways').exists()).toBe(false)
  read.mockResolvedValueOnce([{ types: ['text/plain'], getType: async () => image('') }])
  await click(page, 'Hinzufügen')
  await click(page, 'Einfügen')
  expect(page.get('.phone-composer > [role="status"]').text()).toBe('Kein Bild in der Zwischenablage.')
  read.mockRejectedValueOnce(new Error('verweigert'))
  await click(page, 'Einfügen')
  expect(page.get('.phone-composer > [role="status"]').text()).toBe('Kein Zugriff auf die Zwischenablage.')
})

it('nimmt Fotos aus der Auswahl, höchstens fünf, und nennt ein unlesbares', async () => {
  const page = await chat()
  await click(page, 'Hinzufügen')
  const input = page.get<HTMLInputElement>('input[type="file"]')
  const files = ['A', 'B', 'C', 'D', 'E', 'F'].map(image)
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  Object.defineProperty(input.element, 'value', { set: () => {}, get: () => '' })
  await input.trigger('change')
  await settle()
  expect(shown(page)).toHaveLength(5)
  expect(page.text()).toContain('Höchstens 5 Anhänge.')
  expect(button(page, 'Hinzufügen').attributes('disabled')).toBeDefined()
  await click(page, 'Bild 1 entfernen')
  await paste(page, [image('kaputt')])
  expect(shown(page)).toHaveLength(4)
  expect(page.text()).toContain('Bild nicht lesbar.')
})

it('lässt Text vorgehen und sagt, wo keine Bilder gehen', async () => {
  const page = await chat({ images: false })
  expect((await paste(page, [image('EINS')], 'Tabelle')).defaultPrevented).toBe(false)
  await paste(page, [image('EINS')])
  expect(shown(page)).toEqual([])
  expect(page.text()).toContain('Dieses Modell liest keine Bilder.')
})

// remote-control/52
it('hängt Textdateien mit ihrem Namen an, auch ohne Bilder zu lesen, und sagt bei anderen, warum nicht', async () => {
  const page = await chat({ images: false })
  await paste(page, [
    new File(['# Notiz'], 'notiz.md', { type: 'text/markdown' }),
    new File(['FROM node'], 'Dockerfile'),
    new File([new Uint8Array([0xff, 0xfe, 0])], 'plan.pdf', { type: 'application/pdf' })
  ])
  expect(page.text()).toContain('Nur Textdateien und Bilder.')
  await page.get('textarea').setValue('Lies das')
  await page.get('form').trigger('submit')
  await settle()
  expect(computer.sent.at(-1)?.body).toMatchObject({
    prompt: 'Lies das',
    files: [
      { name: 'notiz.md', text: '# Notiz' },
      { name: 'Dockerfile.txt', text: 'FROM node' }
    ]
  })
  expect(page.text()).not.toContain('Dockerfile.txt entfernen')
})

it('hält Bilder zurück, solange ein Auftrag läuft', async () => {
  const page = await chat({ status: 'running' })
  await paste(page, [image('EINS')])
  await page.get('textarea').setValue('Dazu')
  expect(page.text()).toContain('Senden geht erst nach dem laufenden Auftrag.')
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
})

it('beginnt eine Session mit Bild; beim Wechsel auf ein Modell ohne Bilder geht sie nicht hinaus', async () => {
  const models = [
    { id: 'opus', efforts: [], defaultEffort: null, images: true as const },
    { id: 'klein', efforts: [], defaultEffort: null }
  ]
  const offer: RemoteOffer = {
    worktree: true,
    providers: [{ id: 'claude', state: 'ready', models, profiles: ['ask-first'] }]
  }
  computer.projects.push({ id: PROJECT, name: 'minimap' })
  computer.offers.set(PROJECT, offer)
  const page = await pairedPage()
  await paste(page, [image('EINS')])
  await page.get('textarea').setValue('Baue das nach')
  await page.get('select[aria-label="Modell"]').setValue('claude klein')
  expect(page.text()).toContain('Dieses Modell liest keine Bilder.')
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  await page.get('select[aria-label="Modell"]').setValue('claude opus')
  computer.starts.push({
    row: { id: ID, title: 'Neu', project: 'minimap', provider: 'claude', status: 'running', kind: 'native' }
  })
  await page.get('form').trigger('submit')
  await settle()
  expect(computer.sent.at(-1)?.body).toMatchObject({ prompt: 'Baue das nach', images: [url('EINS')] })
  await openTab(page, 'Chats')
  expect(shown(page)).toEqual([])
})

it('nennt an deiner Nachricht im Verlauf, wie viele Bilder sie trug', async () => {
  computer.histories.set(ID, [{ kind: 'message', role: 'user', text: 'Sieh an', images: 2 }])
  const page = await chat()
  expect(page.get('.message.own').text()).toContain('2 Bilder')
})

it('nimmt Bilder schon an, während offen ist, ob das Modell sie liest, und schickt sie noch nicht', async () => {
  const page = await chat({ images: undefined })
  await paste(page, [image('EINS'), image('EINS')])
  await page.get('textarea').setValue('Was ist das?')
  expect(shown(page)).toEqual([url('EINS')])
  expect(page.text()).not.toContain('Dieses Modell liest keine Bilder.')
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
})

it('setzt den Fokus nach dem Entfernen auf das nächste Bild, nach dem letzten ins Textfeld', async () => {
  const page = await chat()
  await paste(page, [image('EINS'), image('ZWEI')])
  for (const left of ['Bild 1 entfernen', undefined]) {
    button(page, 'Bild 1 entfernen').element.focus()
    await click(page, 'Bild 1 entfernen')
    const { activeElement } = document
    if (left) expect(activeElement?.getAttribute('aria-label')).toBe(left)
    else expect(activeElement?.tagName).toBe('TEXTAREA')
  }
})

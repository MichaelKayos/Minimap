// Jeder Ablauf der Handyseite gegen einen nachgestellten Rechner (remote-control/03).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { remotePaths } from '@src/shared/remote'
import { fakeComputer, holdOrders } from './fake-computer'
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { button, click, open, openPage, openTab, pairedPage, settle } from './phone-page'

const ID = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  computer = fakeComputer()
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Koppeln', () => {
  it('tauscht den Code aus dem QR-Code gegen einen Zugang und merkt ihn', async () => {
    computer.add({ id: ID, title: 'Suchindex' })
    const page = await openPage('123456')
    await open(page)
    expect(page.text()).toContain('Suchindex')
    expect(localStorage.getItem('minimap-profil')).toBe('zugang')
  })

  it('löst den Code auf dem iPhone erst nach der Wahl ein und führt mit ihm nach Safari', async () => {
    const page = await openPage('123456', true)
    expect(computer.state.invitation).toBe('123456')
    expect(page.get('a').attributes('href')).toBe(`x-safari-https://${location.host}/#123456-safari`)
    await click(page, 'Hier verbinden')
    expect(localStorage.getItem('minimap-profil')).toBe('zugang')
    expect(page.find('nav').exists()).toBe(true)
  })

  it('bleibt auf dem iPhone mit dem gemerkten Zugang angemeldet, ohne zu fragen', async () => {
    localStorage.setItem('minimap-profil', 'zugang')
    const page = await openPage('123456', true)
    expect(page.find('nav').exists()).toBe(true)
    expect(computer.state.invitation).toBe('123456')
  })

  it('bleibt mit dem gemerkten Zugang gekoppelt, auch wenn der Code verbraucht ist', async () => {
    localStorage.setItem('minimap-profil', 'zugang')
    const page = await openPage('654321')
    expect(page.find('nav').exists()).toBe(true)
  })

  it('verlangt neu zu koppeln, wenn der Rechner das Gerät entfernt, und zeigt keine Session mehr', async () => {
    computer.add({ id: ID, title: 'Suchindex' })
    const page = await pairedPage()
    computer.state.token = 'anderer'
    computer.changed()
    await settle()
    expect(page.find('input[autocomplete=one-time-code]').exists()).toBe(true)
    expect(page.text()).not.toContain('Suchindex')
  })
})

describe('Sessionliste', () => {
  it('zeigt eine Liste mit dem Status je Zeile und zählt am Reiter, wer dich braucht', async () => {
    computer.add({ id: 'a', title: 'Frei' })
    computer.add({ id: 'b', title: 'Wartet', status: 'needs-you' })
    const page = await pairedPage()
    expect(page.findAll('[data-slot=row-title]').map((row) => row.text())).toEqual(['Frei', 'Wartet'])
    expect(page.findAll('[data-slot=state]').map((word) => word.text())).toEqual(['frei', 'braucht dich'])
    expect(page.find('h2').exists()).toBe(false)
    expect(page.get('nav').text()).toContain('1 braucht dich')
  })

  it('sagt, worauf eine Session wartet, wo sie läuft, ob man nur liest und wie lange sie ruht', async () => {
    const waitingFor = 'permission prompt'
    computer.add({ id: 'a', status: 'needs-you', place: 'external', waitingFor, quietMs: 5 * 60_000 })
    computer.add({ id: 'b', place: 'chat' })
    const page = await pairedPage()
    const [first, second] = page.findAll('[data-slot=row]')
    expect(first!.get('[data-slot=row-asks]').text()).toBe('Wartet auf deine Erlaubnis')
    expect(first!.get('[data-slot=row-meta]').text()).toMatch(/vor 5 Min.*Im Terminal/)
    expect(first!.find('[aria-label="Nur lesen"]').exists()).toBe(true)
    expect(second!.find('[aria-label="Nur lesen"]').exists()).toBe(false)
  })

  it('nennt in der Zeile den Worktree, im Hauptordner nichts (remote-control/237)', async () => {
    computer.add({ id: 'a', worktree: 'csv-export' })
    computer.add({ id: 'b' })
    const page = await pairedPage()
    const [first, second] = page.findAll('[data-slot=row]')
    expect(first!.get('[aria-label="Worktree"]').element.parentElement?.textContent).toBe('csv-export')
    expect(second!.find('[aria-label="Worktree"]').exists()).toBe(false)
  })

  it('liest eine Session aus einem geschlossenen Projekt und bietet nichts zum Schreiben an', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'running', closed: true, place: 'chat' }, { status: 'running', closed: true })
    computer.histories.set(ID, [{ kind: 'message', role: 'assistant', text: 'Zuletzt' }])
    const page = await pairedPage()
    await open(page)
    expect(page.text()).toContain('Zuletzt')
    expect(page.get('footer').text()).toContain('Chat · Projekt nicht geöffnet')
    expect(page.find('footer button, textarea').exists()).toBe(false)
  })

  it('folgt Änderungen am Rechner', async () => {
    const page = await pairedPage()
    computer.add({ id: 'a', title: 'Neu dazu' })
    computer.changed()
    await settle()
    expect(page.text()).toContain('Neu dazu')
  })
})

describe('Chat', () => {
  it('zeigt die Nachrichten und schickt einen Auftrag an den gezeigten Stand', async () => {
    computer.add(
      { id: ID },
      {
        writable: true,
        sequence: 7
      }
    )
    computer.histories.set(ID, [
      { kind: 'message', role: 'user', text: 'Lies' },
      { kind: 'message', role: 'assistant', text: '**Fertig**' }
    ])
    const page = await pairedPage()
    await open(page)
    expect(page.get('strong').text()).toBe('Fertig')
    await page.get('textarea').setValue('Weiter')
    await page.get('form').trigger('submit')
    await settle()
    expect(computer.sent).toMatchObject([{ path: '/prompt', body: { id: ID, sequence: 7, prompt: 'Weiter' } }])
    expect(page.get('textarea').element.value).toBe('')
  })

  it('behält den Text, wenn der Rechner ablehnt, und beim Wechsel zur Liste', async () => {
    computer.add({ id: ID }, { writable: true })
    computer.state.refuse = 'changed'
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await page.get('form').trigger('submit')
    await settle()
    expect(page.get('[role="alert"]').text()).toBe('Inzwischen geändert. Aktuellen Stand prüfen.')
    await page.get('.back').trigger('click')
    await open(page)
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it.each([
    ['busy', 'Gerade belegt.'],
    [
      'register',
      'Minimap kann das Session-Register nicht lesen oder speichern. Prüfe Speicherplatz und Zugriffsrechte. Starte Minimap anschließend auf dem Rechner neu.'
    ],
    ['gone', 'Diese Session gibt es am Rechner nicht mehr.'],
    ['closed', 'Projekt nicht geöffnet.'],
    ['unsuited', 'Das nimmt die Session gerade nicht an.'],
    ['command', 'Das erste Zeichen gilt in dieser Session als Befehl. Beginne den Auftrag mit einem Wort.'],
    ['failed', 'Versand unbestätigt. Vor erneutem Senden den Chat prüfen.']
  ] as const)('sagt, warum der Rechner ablehnt: %s', async (reason, words) => {
    computer.add({ id: ID }, { writable: true })
    computer.state.refuse = reason
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await page.get('form').trigger('submit')
    await settle()
    expect(page.get('[role="alert"]').text()).toBe(words)
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it('sagt, wenn das Gerät nicht mehr darf, genau das und nicht, die Session sei geändert (remote-control/262)', async () => {
    computer.add({ id: ID }, { writable: true })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) =>
      path === remotePaths.prompt ? new Response('', { status: 403 }) : computer.fetch(path, init)
    )
    await page.get('form').trigger('submit')
    await settle()
    expect(page.get('[role="alert"]').text()).toBe('Dieses Gerät darf das nicht. Freigabe am Rechner prüfen.')
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it.each([
    ['Senden', { writable: true }, {}],
    [
      'Text einfügen',
      { terminal: { lines: ['$ '], row: 0, column: 2, interactive: true } },
      { kind: 'terminal' as const }
    ]
  ])('leert nach „%s“ den Entwurf auch, wenn man vor der Antwort zurückgeht', async (action, view, row) => {
    computer.state.control = true
    computer.add({ id: ID, ...row }, view)
    const answers = holdOrders(computer)
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await click(page, action)
    await page.get('.back').trigger('click')
    answers.release()
    await settle()
    expect(computer.sent).toHaveLength(1)
    await open(page)
    expect(page.get('textarea').element.value).toBe('')
  })

  it('behält nach dem Zurückgehen einen abgelehnten und einen inzwischen geänderten Entwurf', async () => {
    computer.add({ id: ID }, { writable: true })
    const answers = holdOrders(computer)
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await click(page, 'Senden')
    await page.get('.back').trigger('click')
    await open(page)
    await page.get('textarea').setValue('Weiter und mehr')
    answers.release()
    await settle()
    expect(page.get('textarea').element.value).toBe('Weiter und mehr')
    computer.state.refuse = 'changed'
    await click(page, 'Senden')
    await page.get('.back').trigger('click')
    await settle()
    await open(page)
    expect(page.get('textarea').element.value).toBe('Weiter und mehr')
  })

  it('schickt nichts, solange der Anbieter im Lauf nichts annimmt', async () => {
    computer.add({ id: ID, status: 'running' }, { status: 'running' })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await page.get('form').trigger('submit')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
    expect(computer.sent).toEqual([])
  })
})

describe('Terminal', () => {
  const terminal = { lines: ['$ '], row: 0, column: 2, interactive: true }

  it('sendet Tasten; Enter und Strg+C erst nach der Rückfrage', async () => {
    computer.state.control = true
    computer.add({ id: ID, kind: 'terminal', status: 'running' }, { status: 'running', terminal })
    const page = await pairedPage()
    await open(page)
    await click(page, '↑')
    for (const key of ['Enter', 'Strg+C']) {
      await click(page, key)
      await click(page, 'Abbrechen')
    }
    expect(computer.actions()).toMatchObject([{ decision: 'key', key: 'up' }])
    await click(page, 'Strg+C')
    await settle(GUARD_MS)
    await click(page, 'Strg+C')
    expect(computer.actions()[1]).toEqual({ id: ID, sequence: 1, decision: 'key', key: 'interrupt' })
  })

  it('schließt die Rückfrage zu Enter, sobald sich der Bildschirm ändert', async () => {
    computer.state.control = true
    computer.add({ id: ID, kind: 'terminal' }, { sequence: 3, terminal })
    const page = await pairedPage()
    await open(page)
    await click(page, 'Enter')
    computer.changed()
    await settle()
    expect(page.text()).toContain('Diese Taste an das laufende Terminal')
    Object.assign(computer.views.get(ID)!, { sequence: 4, terminal: { ...terminal, lines: ['Alles löschen?'] } })
    computer.changed()
    await settle()
    expect(page.text()).not.toContain('Diese Taste an das laufende Terminal')
    expect(computer.actions()).toEqual([])
    await click(page, 'Enter')
    await settle(GUARD_MS)
    await click(page, 'Enter')
    expect(computer.actions()).toMatchObject([{ sequence: 4 }])
  })

  it('hält die Rückfrage zu Strg+C bei laufender Ausgabe offen und meint den aktuellen Stand', async () => {
    computer.state.control = true
    computer.add({ id: ID, kind: 'terminal', status: 'running' }, { status: 'running', sequence: 3, terminal })
    const page = await pairedPage()
    await open(page)
    await click(page, 'Strg+C')
    Object.assign(computer.views.get(ID)!, { sequence: 4, terminal: { ...terminal, lines: ['Mehr Ausgabe'] } })
    computer.changed()
    await settle(GUARD_MS)
    expect(page.text()).toContain('Diese Taste an das laufende Terminal')
    await click(page, 'Strg+C')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 4, decision: 'key', key: 'interrupt' }])
  })

  it('fügt Text ein, ohne ihn abzuschicken', async () => {
    computer.state.control = true
    computer.add({ id: ID, kind: 'terminal' }, { terminal })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('git status')
    await click(page, 'Text einfügen')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 1, decision: 'type', text: 'git status' }])
  })

  it('sperrt ohne das Recht auch Aufträge, nennt den Grund und behält den getippten Text', async () => {
    computer.state.control = true
    computer.add({ id: ID, kind: 'terminal' }, { terminal, writable: true })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    computer.state.control = false
    Object.assign(computer.views.get(ID)!, { sequence: 2 })
    computer.changed()
    await settle()
    expect(page.find('textarea').exists()).toBe(false)
    expect(page.text()).toContain('Gerät nicht freigeschaltet')
    expect(page.get('.kept').text()).toBe('Weiter')
    computer.state.control = true
    Object.assign(computer.views.get(ID)!, { sequence: 1 })
    computer.changed()
    await settle()
    expect(page.get('textarea').element.value).toBe('Weiter')
    await click(page, 'Senden')
    expect(computer.sent).toMatchObject([{ path: '/prompt', body: { id: ID, sequence: 1, prompt: 'Weiter' } }])
  })

  it('liest ein fremdes Terminal nur', async () => {
    computer.add({ id: ID, kind: 'terminal', place: 'external' })
    computer.histories.set(ID, [{ kind: 'message', role: 'assistant', text: 'Zuletzt' }])
    const page = await pairedPage()
    await open(page)
    expect(page.text()).toContain('Zuletzt')
    expect(page.get('footer').text()).toBe('Nur lesenIm Terminal')
    expect(page.find('textarea').exists()).toBe(false)
  })
})

describe('Verbindung', () => {
  it('sagt, wenn der Rechner nicht antwortet, sperrt das Senden und erholt sich von selbst', async () => {
    computer.add({ id: ID }, { writable: true })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    computer.state.online = false
    computer.changed()
    await settle()
    // Ein kurzes Funkloch lässt die Seite nicht springen.
    expect(page.find('[data-slot=offline]').exists()).toBe(false)
    await settle(4_000)
    expect(page.get('[data-slot=offline]').text()).toBe('Getrennt')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
    computer.state.online = true
    await settle(15_000)
    expect(page.find('[data-slot=offline]').exists()).toBe(false)
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it('nennt Rechner, Kennung und Rechte des Geräts', async () => {
    computer.state.control = true
    const page = await pairedPage()
    await click(page, 'Einstellungen')
    expect(page.findAll('[data-slot=fact]').map((row) => row.text())).toEqual([
      `Rechner${location.host}`,
      'VerbindungVerbunden',
      'Kennunga7f31c',
      'LesenErlaubt',
      'Aufträge sendenErlaubt',
      'Freigaben und TerminaleingabenErlaubt',
      'Sessions startenAus'
    ])
  })

  it('hilft beim Installieren, wenn der Browser keinen Dialog anbietet, und nutzt ihn sonst', async () => {
    const page = await pairedPage()
    await click(page, 'Einstellungen')
    await click(page, 'Installieren')
    expect(page.text()).toContain('Im Browsermenü Installieren')
    const prompt = vi.fn(async () => undefined)
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }))
    await click(page, 'Installieren')
    expect(prompt).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('appinstalled'))
    await settle()
    expect(page.text()).not.toContain('Installieren')
  })
})

it('zeigt unter dem Titel keine Linie, im Reiter, im Chat, im Pull Request und in den Einstellungen', async () => {
  computer.state.pulls = true
  computer.addPull({ id: 'pr', title: 'Export' })
  computer.add({ id: ID, title: 'Suchindex' })
  const page = await pairedPage()
  const lines = () =>
    page.findAll('header').flatMap((header) => header.classes().filter((name) => /^border/.test(name)))
  expect(page.findAll('header').length).toBeGreaterThan(0)
  expect(lines()).toEqual([])
  await open(page)
  expect(lines()).toEqual([])
  await page.get('.back').trigger('click')
  await openTab(page, 'Einstellungen')
  expect(lines()).toEqual([])
  await openTab(page, 'Backlog')
  await open(page)
  expect(page.get('.view h1').text()).toBe('Export')
  expect(lines()).toEqual([])
})

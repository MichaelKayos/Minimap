// Jeder Ablauf der Handyseite gegen einen nachgestellten Rechner (remote-control/03).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeComputer, holdOrders } from './fake-computer'
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { button, click, open, openPage, openTab, pairedPage, settle } from './phone-page'

const ID = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const request = { requestId: 'q', actionId: 'a', runId: 'r' }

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
    await openTab(page, 'Chats')
    expect(page.text()).toContain('Suchindex')
    expect(localStorage.getItem('minimap-profil')).toBe('zugang')
  })

  it('nimmt den Code auch von Hand und meldet einen falschen', async () => {
    const page = await openPage()
    await page.get('input').setValue('65432')
    await page.get('form').trigger('submit')
    await settle()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    await page.get('input').setValue('654321')
    await settle()
    expect(page.get('[role="alert"]').text()).toBe('Zugangscode prüfen.')
    await page.get('input').setValue('123 456')
    await settle()
    expect(page.find('form').exists()).toBe(false)
    await openTab(page, 'Chats')
    expect(page.text()).toContain('Gerät nicht freigeschaltet')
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
    expect(page.find('input#code').exists()).toBe(true)
    expect(page.text()).not.toContain('Suchindex')
  })
})

describe('Sessionliste', () => {
  it('gruppiert nach Status und zählt am Reiter, wer dich braucht', async () => {
    computer.add({ id: 'a', title: 'Frei' })
    computer.add({ id: 'b', title: 'Wartet', status: 'needs-you', project: 'shop' })
    const page = await pairedPage()
    expect(page.findAll('.row-title').map((row) => row.text())).toEqual(['Wartet', 'Frei'])
    expect(page.findAll('h2').map((row) => row.text())).toEqual(['Braucht dich · 1', 'Frei · 1'])
    expect(page.get('nav').text()).toContain('1 braucht dich')
    expect(page.get('.row-meta').text()).toContain('shop')
  })

  it('sagt, worauf eine Session wartet, wo sie läuft, ob man nur liest und wie lange sie ruht', async () => {
    const waitingFor = 'permission prompt'
    computer.add({ id: 'a', status: 'needs-you', place: 'external', waitingFor, quietMs: 5 * 60_000 })
    computer.add({ id: 'b', place: 'chat' })
    const page = await pairedPage()
    const [first, second] = page.findAll('.row-button')
    expect(first!.get('.waiting').text()).toBe('Wartet auf deine Erlaubnis')
    expect(first!.get('.row-meta').text()).toMatch(/Im Terminal.*vor 5 Min/)
    expect(first!.find('[aria-label="Nur lesen"]').exists()).toBe(true)
    expect(second!.find('[aria-label="Nur lesen"]').exists()).toBe(false)
  })

  it('filtert nach Projekt und zeigt wieder alle, wenn das gewählte keine Session mehr hat', async () => {
    computer.add({ id: 'a', title: 'Eins' })
    const page = await pairedPage()
    expect(page.find('select').exists()).toBe(false)
    computer.add({ id: 'b', title: 'Zwei', project: 'shop' })
    computer.add({ id: 'c', title: 'Drei', project: 'wiki' })
    computer.changed()
    await settle()
    expect(page.findAll('option').map((row) => row.text())).toEqual(['Alle Projekte', 'minimap', 'shop', 'wiki'])
    await page.get('select').setValue('shop')
    expect(page.findAll('.row-title').map((row) => row.text())).toEqual(['Zwei'])
    computer.rows.splice(1, 1)
    computer.changed()
    await settle()
    expect(page.findAll('.row-title').map((row) => row.text())).toEqual(['Eins', 'Drei'])
    expect(page.get('select').element.value).toBe('')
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
    expect(page.get('[role="alert"]').text()).toContain('Die Session hat sich geändert')
    await page.get('.back').trigger('click')
    await open(page)
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it.each([
    ['busy', 'Gerade belegt.'],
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

  it('kehrt zur Liste zurück, wenn die Session weg ist', async () => {
    computer.add({ id: ID })
    const page = await pairedPage()
    computer.views.clear()
    await open(page)
    expect(page.get('[role="status"]').text()).toBe('Diese Session ist nicht mehr verfügbar.')
    expect(page.find('.view').exists()).toBe(false)
  })
})

describe('Freigaben und Rückfragen', () => {
  const change = { operation: 'edit', preview: '- alt\n+ neu' } as const
  const file = { ...request, kind: 'file', subject: '/p/quota.ts', canApprove: true, change } as const

  /** Der Pfeil neben „Einmal erlauben“. */
  const more = (page: Awaited<ReturnType<typeof pairedPage>>) =>
    page.get<HTMLSelectElement>('select[aria-label="Weitere Möglichkeiten"]')

  it('erteilt eine Freigabe mit einem Tipper, aber nicht in dem Augenblick, in dem sie erscheint', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'needs-you' }, { sequence: 3, requests: [file] })
    const page = await pairedPage()
    await open(page)
    expect(page.get('.request').text()).toContain('/p/quota.ts')
    expect(page.get('.removed').text()).toContain('alt')
    await click(page, 'Einmal erlauben')
    expect(computer.sent).toEqual([])
    await settle(GUARD_MS)
    await click(page, 'Einmal erlauben')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 3, ...request, decision: 'approve' }])
  })

  it('erlaubt einen Befehl für die Session, wenn der Rechner es anbietet', async () => {
    computer.state.control = true
    const command = { ...request, kind: 'command', subject: 'npm test', canApprove: true, forSession: true } as const
    computer.add({ id: ID, status: 'needs-you' }, { requests: [command] })
    const page = await pairedPage()
    await open(page)
    await settle(GUARD_MS)
    await more(page).setValue('session')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 1, ...request, decision: 'approve-session' }])
  })

  it('erlaubt alles aus der Anfrage, erst nach einer Rückfrage', async () => {
    computer.state.control = true
    const command = { ...request, kind: 'command', subject: 'npm test', canApprove: true, forSession: true } as const
    computer.add({ id: ID, status: 'needs-you' }, { requests: [command], allowsAll: false })
    const page = await pairedPage()
    await open(page)
    await settle(GUARD_MS)
    await more(page).setValue('all')
    expect(page.text()).toContain('Alles Weitere in diesem Chat erlauben?')
    expect(computer.actions()).toEqual([])
    await settle(GUARD_MS)
    await click(page, 'Alles erlauben')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 1, decision: 'allow-all', on: true }])
  })

  it('zeigt „Alles erlauben“ am Eingabefeld und nimmt es dort zurück', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'free' }, { writable: true, allowsAll: true })
    const page = await pairedPage()
    await open(page)
    const access = page.get<HTMLSelectElement>('select[aria-label="Berechtigungen"]')
    expect(access.element.value).toBe('all')
    await access.setValue('ask')
    expect(computer.actions().at(-1)).toMatchObject({ decision: 'allow-all', on: false })
  })

  it('lehnt ab und bietet nicht an, was der Rechner nicht erlaubt', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'needs-you' }, { requests: [{ ...file, canApprove: false }] })
    const page = await pairedPage()
    await open(page)
    expect(page.text()).not.toContain('Einmal erlauben')
    expect(page.find('select[aria-label="Weitere Möglichkeiten"]').exists()).toBe(false)
    await settle(GUARD_MS)
    await click(page, 'Ablehnen')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 1, ...request, decision: 'deny' }])
  })

  it.each([
    ['mit Auswahl', ['Relativ', 'Absolut']],
    ['mit eigenem Text', undefined]
  ])('beantwortet eine Frage %s', async (_name, choices) => {
    computer.state.control = true
    const question = { ...request, kind: 'question', subject: 'Wie?', canApprove: false } as const
    computer.add({ id: ID, status: 'needs-you' }, { requests: [{ ...question, ...(choices && { choices }) }] })
    const page = await pairedPage()
    await open(page)
    expect(button(page, 'Antworten').attributes('disabled')).toBeDefined()
    if (choices) await page.get('input[value="Absolut"]').setValue()
    else await page.get('.dock textarea').setValue('Absolut')
    await settle(GUARD_MS)
    await click(page, 'Antworten')
    expect(computer.actions()).toEqual([{ id: ID, sequence: 1, ...request, decision: 'reply', text: 'Absolut' }])
  })

  it('zeigt ohne das Recht keine Anfrage, sondern den Weg zu den Rechten', async () => {
    computer.add({ id: ID, status: 'needs-you' }, { requests: [file] })
    const page = await pairedPage()
    await open(page)
    expect(page.find('.request').exists()).toBe(false)
    await click(page, 'Rechte ansehen')
    expect(page.get('.scroll').text()).toMatch(/Freigaben und Terminaleingaben\s*Aus/)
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

  it('schickt ohne das Recht nur ganze Aufträge an eine freie Eingabe', async () => {
    computer.add({ id: ID, kind: 'terminal' }, { terminal, writable: true })
    const page = await pairedPage()
    await open(page)
    expect(page.find('.keys').exists()).toBe(false)
    await page.get('textarea').setValue('Weiter')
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
    expect(page.find('.offline').exists()).toBe(false)
    await settle(4_000)
    expect(page.get('.offline').text()).toMatch(/^Verbindung verloren · Stand \d/)
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
    computer.state.online = true
    await settle(15_000)
    expect(page.find('.offline').exists()).toBe(false)
    expect(page.get('textarea').element.value).toBe('Weiter')
  })

  it('nennt Rechner, Kennung und Rechte des Geräts', async () => {
    computer.state.control = true
    const page = await pairedPage()
    await click(page, 'Einstellungen')
    expect(page.get('dl').text()).toContain('Verbunden')
    expect(page.findAll('li').map((row) => row.text())).toEqual([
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

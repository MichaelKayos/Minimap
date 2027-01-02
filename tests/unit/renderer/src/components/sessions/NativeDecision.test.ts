import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { native } from '@src/shared/contract/native'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import NativeDecision from '@src/renderer/src/components/sessions/NativeDecision.vue'

function setup(profile: string, shell = profile === 'approval') {
  const snapshot = parse(nativeSnapshot, {
    phase: 'active',
    providerId: 'codex',
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    threadId: 'thread',
    accountId: 'user',
    sequence: 1,
    lastRun: null,
    runId: 'run',
    config: { cwd: 'C:/code', model: 'm', effort: null, profile, ...(shell && { shell }) },
    pending: [{ requestId: 'req', actionId: 'action', kind: 'command', subject: 'git status' }]
  })
  const view = mountWithApp(NativeDecision, { props: { snapshot } })
  view.api.answer(native.answer, () => ({ value: true }))
  return view
}
it('nennt Ordner und Aktion, schickt die gebundene Freigabe einmal', async () => {
  const { wrapper, api } = setup('approval')
  expect(wrapper.text()).toContain('C:/code')
  expect(wrapper.text()).toContain('git status')
  const button = wrapper.get('button.primary')
  await button.trigger('click')
  await button.trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({
      requestId: 'req',
      actionId: 'action',
      runId: 'run',
      subject: 'git status',
      decision: 'approve'
    })
  )
})
it('zeigt den vollständigen Änderungsvorschlag und schickt nur die gebundene Entscheidung', async () => {
  const { wrapper, api } = setup('approval')
  const previous = wrapper.props('snapshot')
  const preview = '- vorher\n+ nachher'
  await wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...previous,
      providerId: 'claude',
      pending: [
        {
          requestId: 'new',
          actionId: 'edit',
          kind: 'file',
          subject: 'demo.txt',
          change: { operation: 'replaceAll', preview }
        }
      ]
    })
  })
  expect(wrapper.text()).toContain('Alle Vorkommen ersetzen')
  expect(wrapper.get('.preview').text()).toBe(preview)
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: 'new', subject: 'demo.txt', decision: 'approve' })
  )
  expect(JSON.stringify(api.native.answer.mock.calls)).not.toContain('nachher')
})
it('bietet im Leseprofil keine Ausführung an', () => {
  expect(setup('read-only').wrapper.find('button.primary').exists()).toBe(false)
})

it.each(['missing-folder', 'folder-busy'] as const)(
  'erlaubt nach verweigerter Ordnerprüfung (%s) das Ablehnen',
  async (reason) => {
    const { wrapper, api } = setup('approval')
    api.answer(native.answer, () => ({ reason }))
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toContain('Arbeitsordner')
    expect(wrapper.get('button.primary').attributes()).not.toHaveProperty('disabled')
    await wrapper.get('button').trigger('click')
    expect(api.native.answer).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'deny', requestId: 'req' }))
  }
)

it.each(['busy', 'connection-lost'] as const)(
  'verhindert bei ungewissem Versand (%s) eine zweite Antwort',
  async (reason) => {
    const { wrapper, api } = setup('approval')
    api.answer(native.answer, () => ({ reason }))
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toContain('nicht bestätigt')
    await wrapper.get('button').trigger('click')
    expect(api.native.answer).toHaveBeenCalledOnce()
  }
)

it('verhindert die automatische Wiederholung von Eingabe- und Leertaste', () => {
  const { wrapper } = setup('approval')
  const button = wrapper.get('button.primary')
  for (const key of ['Enter', ' ']) {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, repeat: true, key })
    button.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  }
})

// native-agent-sessions/48: Nur die aktive Anfrage ist beantwortbar, mit Ziel, Argumenten und Reichweite.
it('zeigt nur die erste offene Anfrage mit Ordner, Befehl und Reichweite und beantwortet sie einmal', async () => {
  const snapshot = parse(nativeSnapshot, {
    phase: 'active',
    providerId: 'claude',
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    threadId: 'thread',
    accountId: 'user',
    sequence: 1,
    lastRun: null,
    runId: 'run',
    config: { cwd: 'C:/code', model: 'm', effort: null, profile: 'approval', shell: true },
    pending: [
      { requestId: 'first', actionId: 'a1', kind: 'command', subject: 'npm test -- parse.test.ts' },
      { requestId: 'second', actionId: 'a2', kind: 'command', subject: 'rm -rf dist' }
    ]
  })
  const { wrapper, api } = mountWithApp(NativeDecision, { props: { snapshot } })
  api.answer(native.answer, () => ({ value: true }))
  expect(wrapper.text()).toContain('C:/code')
  expect(wrapper.get('pre').text()).toBe('npm test -- parse.test.ts')
  expect(wrapper.text()).not.toContain('rm -rf dist')
  expect(wrapper.get('span[id]').text().length).toBeGreaterThan(0)
  await wrapper.get('button.primary').trigger('click')
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  expect(api.native.answer).toHaveBeenCalledWith(expect.objectContaining({ requestId: 'first', runId: 'run' }))
  await wrapper.setProps({ snapshot: { ...snapshot, phase: 'ended' } as never })
  expect(wrapper.find('section').exists()).toBe(false)
})

function fileRequest(view: ReturnType<typeof setup>) {
  const previous = view.wrapper.props('snapshot')
  return view.wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...previous,
      pending: [{ requestId: 'edit', actionId: 'edit', kind: 'file', subject: 'src/a.ts' }]
    })
  })
}
/** Was am Pfeil neben „Einmal erlauben“ steht; öffnet das Menü. */
async function wider({ wrapper }: ReturnType<typeof setup>) {
  await wrapper.get('button[aria-label="Weitere Freigaben"]').trigger('click')
  const items = wrapper.findAll('[role=menuitem]')
  return { names: items.map((item) => item.text()), choose: (at: number) => items[at]!.trigger('click') }
}
it('bietet bei Dateiänderungen „Für diese Session erlauben“ am Pfeil neben „Einmal erlauben“ an', async () => {
  const view = setup('approval')
  await fileRequest(view)
  const { wrapper, api } = view
  expect(wrapper.findAll('.actions button').map((button) => button.text())).toEqual(['Ablehnen', 'Einmal erlauben', ''])
  const { names, choose } = await wider(view)
  expect(names).toEqual(['Für diese Session erlauben', 'Alles erlauben'])
  expect(wrapper.text()).toContain(
    '„Für diese Session erlauben“ für alle Dateiänderungen außer an Dateien mit Zugangsdaten'
  )
  expect(wrapper.text()).not.toContain('gilt nur für die angezeigte Aktion.')
  await choose(0)
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: 'edit', subject: 'src/a.ts', decision: 'approve-session' })
  )
})
it('erlaubt einen Befehl für die Session und nennt die Reichweite, nur mit Befehlen im Lauf', async () => {
  const view = setup('approval')
  const { wrapper, api } = view
  expect(wrapper.text()).toContain('gilt für genau diesen Befehl')
  await (await wider(view)).choose(0)
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ subject: 'git status', decision: 'approve-session' })
  )
  expect(setup('approval', false).wrapper.text()).not.toContain('Für diese Session erlauben')
})
it('„Alles erlauben“ geht einmal an den Hauptprozess; danach ist die Karte wieder bedienbar', async () => {
  const view = setup('approval')
  view.api.answer(native.allowAll, () => ({ value: true }))
  await (await wider(view)).choose(1)
  await flushPromises()
  expect(view.api.native.allowAll).toHaveBeenCalledExactlyOnceWith({
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    on: true
  })
  expect(view.api.native.answer).not.toHaveBeenCalled()
  expect(view.wrapper.get('button.primary').attributes('disabled')).toBeUndefined()
})
it('scheitert „Alles erlauben“ am Ordner, nennt die Karte es und bleibt bedienbar', async () => {
  const view = setup('approval')
  view.api.answer(native.allowAll, () => ({ reason: 'folder-busy' }))
  await (await wider(view)).choose(1)
  await flushPromises()
  expect(view.wrapper.get('[role=status]').text()).toContain('Arbeitsordner')
  expect(view.wrapper.get('button.primary').attributes('disabled')).toBeUndefined()
})
it('bietet die Erlaubnis für die Session nie für Fragen oder ohne Freigabeprofil an', async () => {
  const reading = setup('read-only')
  await fileRequest(reading)
  expect(reading.wrapper.text()).not.toContain('Für diese Session erlauben')
  const asking = setup('approval')
  await asking.wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...asking.wrapper.props('snapshot'),
      pending: [{ requestId: 'q', actionId: 'q', kind: 'question', subject: 'Weiter?' }]
    })
  })
  expect(asking.wrapper.text()).not.toContain('Für diese Session erlauben')
})
it('fragt vor einem Werkzeug ohne Diff mit Name und Eingabe (ollama-integration/10)', async () => {
  const { wrapper, api } = setup('approval')
  const previous = wrapper.props('snapshot')
  const subject = 'minimap_send\n{\n  "text": "Bitte prüfen"\n}'
  await wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...previous,
      providerId: 'ollama',
      config: { cwd: 'C:/code', model: 'm', effort: null, profile: 'approval' },
      pending: [{ requestId: 'tool', actionId: 'call', kind: 'tool', tool: 'minimap_send', subject }]
    })
  })
  expect(wrapper.text()).toContain('Werkzeug ausführen?')
  // Name als Überschrift, die Eingabe als Code darunter (ollama-integration/08).
  expect(wrapper.get('.tool-name').text()).toBe('minimap_send')
  expect(wrapper.get('pre').text()).toBe('{\n  "text": "Bitte prüfen"\n}')
  expect(wrapper.find('.preview').exists()).toBe(false)
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: 'tool', subject, decision: 'approve' })
  )
})

function toolRequest(view: ReturnType<typeof setup>, tool?: string) {
  return view.wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...view.wrapper.props('snapshot'),
      providerId: 'ollama',
      config: { cwd: 'C:/code', model: 'm', effort: null, profile: 'approval' },
      pending: [
        { requestId: 'tool', actionId: 'call', kind: 'tool', subject: 'docs__search\n{}', ...(tool && { tool }) }
      ]
    })
  })
}
it('bietet „Für diese Session erlauben“ je Werkzeug an und nennt seinen Namen (ollama-integration/11)', async () => {
  const view = setup('approval')
  await toolRequest(view, 'docs__search')
  const { wrapper, api } = view
  expect(wrapper.findAll('.actions button').map((button) => button.text())).toEqual(['Ablehnen', 'Einmal erlauben', ''])
  const { names, choose } = await wider(view)
  expect(names).toEqual(['Für diese Session erlauben', 'Alles erlauben'])
  expect(wrapper.text()).toContain('„Für diese Session erlauben“ für alle Aufrufe von docs__search')
  await choose(0)
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: 'tool', decision: 'approve-session' })
  )
})
it('bietet ohne Werkzeugnamen und im Profil „nur lesen“ keine Erlaubnis für die Session an', async () => {
  const unnamed = setup('approval')
  await toolRequest(unnamed)
  expect((await wider(unnamed)).names).toEqual(['Alles erlauben'])
  const reading = setup('read-only')
  await reading.wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...reading.wrapper.props('snapshot'),
      pending: [{ requestId: 'tool', actionId: 'call', kind: 'tool', tool: 'docs__search', subject: 'docs__search' }]
    })
  })
  expect(reading.wrapper.text()).not.toContain('Für diese Session erlauben')
  expect(reading.wrapper.find('button[aria-label="Weitere Freigaben"]').exists()).toBe(false)
})

it('zeigt die Aufgabe eines Zweigs, auch wo der Anbieter nie fragt; eine Erlaubnis für die Session gibt es nicht', async () => {
  const { wrapper, api } = setup('workspace')
  const snapshot = parse(nativeSnapshot, {
    ...wrapper.props('snapshot'),
    pending: [{ requestId: 'zweig', actionId: 'zweig', kind: 'branch', subject: 'Schreibe die Tests' }]
  })
  await wrapper.setProps({ snapshot })
  expect(wrapper.text()).toContain('Zweig beginnen?')
  expect(wrapper.get('pre').text()).toBe('Schreibe die Tests')
  expect(wrapper.text()).not.toContain('C:/code')
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(expect.objectContaining({ requestId: 'zweig', decision: 'approve' }))
})
it('fragt nach dem Wecken durch Ereignisse und sagt, dass das Ja für die ganze Session gilt', async () => {
  const { wrapper, api } = setup('read-only')
  const pending = [{ requestId: 'req', actionId: 'action', kind: 'events', subject: 'ticket.moved' }]
  await wrapper.setProps({ snapshot: parse(nativeSnapshot, { ...wrapper.props('snapshot'), pending }) })
  expect(wrapper.text()).toContain('Sich selbst wecken lassen?')
  expect(wrapper.text()).not.toContain('Einmal erlauben')
  // „Alles erlauben“ beantwortet diese Frage nicht.
  expect(wrapper.find('.split-button .menu-arrow, .split-button button:nth-of-type(2)').exists()).toBe(false)
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(expect.objectContaining({ decision: 'approve' }))
})

it('nennt bei vielen Verknüpfungen die Zahl und die ersten zehn, der Rest klappt auf (remote-control/536)', async () => {
  const { wrapper } = setup('read-only')
  const ask = async (count: number) => {
    const lines = Array.from({ length: count }, (_, at) => `Ticket chat/${at + 10}`)
    const subject = [`${count} Verknüpfungen lösen?`, ...lines].join('\n')
    const pending = [{ requestId: `req-${count}`, actionId: 'action', kind: 'links', subject }]
    await wrapper.setProps({ snapshot: parse(nativeSnapshot, { ...wrapper.props('snapshot'), pending }) })
  }
  await ask(10)
  expect(wrapper.find('.listed details').exists()).toBe(false)
  await ask(12)
  expect(wrapper.get('.listed p').text()).toBe('12 Verknüpfungen lösen?')
  expect(wrapper.get('.listed > .lines').text().split('\n')).toHaveLength(10)
  expect(wrapper.get('.listed summary').text()).toBe('2 weitere')
  expect(wrapper.get('.listed details .lines').text()).toBe('Ticket chat/20\nTicket chat/21')
})

import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { routineOrders } from '@src/renderer/src/phone/api/routines'
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import type { RoutineOrder, RoutineRow } from '@src/shared/remote/routines'
import { fakeComputer } from './fake-computer'
import { click, narrow, openTab, pairedPage, settle, stubResize } from './phone-page'
enableAutoUnmount(afterEach)
afterEach(() => {
  setLanguage('de')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})
it('legt im offenen Projekt eine tägliche Routine an und zeigt die gespeicherte Antwort', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  const computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, start: true, control: true })
  const rows: RoutineRow[] = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path !== '/routines') return computer.fetch(path, init)
    const { action }: RoutineOrder = JSON.parse(String(init.body))
    if (action.kind === 'save') rows.push({ id: crypto.randomUUID(), revision: 1, config: action.config, runs: [] })
    if (action.kind === 'run')
      rows[0]!.runs.push({
        id: crypto.randomUUID(),
        source: 'manual',
        agent: '',
        revision: 1,
        started: 1,
        ended: 2,
        status: 'done',
        result: 'Alles geprüft'
      })
    if (action.kind !== 'list') return new Response(null, { status: 204 })
    return Response.json({ rows, providers: ['claude-code', 'codex', 'gemini', 'ollama'] })
  })
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Routinen')
  expect(page.text()).toContain('Noch keine Routinen')
  await click(page, 'Routine anlegen')
  await page.get('dialog input').setValue('Tagescheck')
  await page.get('dialog select').setValue('daily')
  await page.get('dialog input[type="time"]').setValue('08:15')
  const provider = page.findAll('dialog select')[1]!
  await provider.setValue('ollama')
  expect(page.get('dialog input[autocapitalize]').attributes('required')).toBeDefined()
  await page.get('dialog input[autocapitalize]').setValue('demo:1')
  await provider.setValue('codex')
  expect(page.get<HTMLInputElement>('dialog input[autocapitalize]').element.value).toBe('')
  expect(page.text()).toContain('Projektdateien lesen')
  await page.findAll('dialog select')[3]!.setValue('workspace')
  expect(page.text()).toContain('automatischen Starts ändern')
  await page.get('dialog textarea').setValue('Prüfe den Text')
  await page.get('dialog form').trigger('submit')
  await settle()
  expect(rows[0]?.config).toMatchObject({
    name: 'Tagescheck',
    capabilityProfile: 'workspace',
    provider: 'codex',
    trigger: 'daily',
    time: '08:15'
  })
  await page.get('dialog [data-slot=row]').trigger('click')
  await settle()
  await click(page, 'Jetzt starten')
  expect(page.get('dialog details').text()).toContain('Alles geprüft')
})

it('zeigt den laufenden Auftrag und stoppt genau diesen Lauf', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  const computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, start: true, control: true })
  const run = {
    id: crypto.randomUUID(),
    source: 'daily',
    agent: '',
    revision: 2,
    started: 1,
    status: 'running'
  } as const
  const row: RoutineRow = {
    id: crypto.randomUUID(),
    revision: 2,
    config: {
      name: 'Morgenbericht',
      prompt: 'Fasse zusammen',
      input: 'Offene Punkte',
      enabled: true,
      trigger: 'daily',
      agent: '',
      time: '09:15'
    },
    runs: [run]
  }
  const actions: RoutineOrder['action'][] = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path !== '/routines') return computer.fetch(path, init)
    const { action }: RoutineOrder = JSON.parse(String(init.body))
    if (action.kind === 'stop') {
      actions.push(action)
      row.runs = [{ ...run, status: 'interrupted', ended: 10 }]
    }
    if (action.kind !== 'list') return new Response(null, { status: 204 })
    return Response.json({ rows: [row] })
  })
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Routinen')
  await page.get('dialog [data-slot=row]').trigger('click')
  await settle()
  expect(page.get('dialog [role=status]').text()).toContain('Läuft')
  await click(page, 'Lauf stoppen')
  expect(actions).toEqual([{ kind: 'stop', revision: 2, id: row.id, run: run.id }])
  expect(page.get('dialog [role=status]').text()).toContain('Unterbrochen')
})

it('fragt nach einem Abbruch nach und behält die Kennung bis zur Quittung', async () => {
  const calls: unknown[] = []
  const send = routineOrders(async (path, body) => {
    calls.push([path, body])
    if (calls.length <= 2) return { reason: 'offline' }
    if (calls.length === 3) return { status: 204, text: '' }
    return { status: 200, text: JSON.stringify({ rows: [] }) }
  })
  const order = { project: crypto.randomUUID(), action: { kind: 'run', id: crypto.randomUUID(), revision: 1 } } as const
  expect(await send(order)).toEqual({ reason: 'uncertain' })
  expect(await send(order)).toEqual({ rows: [] })
  const request = (calls[0] as [string, { request: string }])[1].request
  expect(calls).toEqual([
    ['/routines', { ...order, request }],
    ['/outcome', { request }],
    ['/routines', { ...order, request }],
    ['/routines', { project: order.project, action: { kind: 'list' } }]
  ])
})

it('lädt nach bestätigtem Speichern nur die ausgefallene Liste neu', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  const computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, start: true, control: true })
  const actions: string[] = []
  const rows: RoutineRow[] = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path !== '/routines') return computer.fetch(path, init)
    const { action }: RoutineOrder = JSON.parse(String(init.body))
    actions.push(action.kind)
    if (action.kind === 'save') {
      rows.push({ id: crypto.randomUUID(), revision: 1, config: action.config, runs: [] })
      return new Response(null, { status: 204 })
    }
    if (actions.at(-2) === 'save') return new Response(null, { status: 503 })
    return Response.json({ rows })
  })
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Routinen')
  await click(page, 'Routine anlegen')
  await page.get('dialog input').setValue('Tagescheck')
  await page.get('dialog textarea').setValue('Prüfe den Text')
  await page.get('dialog form').trigger('submit')
  await settle()
  expect(page.get('dialog [role=alert]').text()).toContain('Auftrag bestätigt')
  expect(page.find('dialog form').exists()).toBe(false)
  await click(page, 'Liste neu laden')
  expect(page.get('dialog [data-slot=row]').text()).toContain('Tagescheck')
  expect(actions).toEqual(['list', 'save', 'list', 'list'])
})

async function openRoutine(changes: Partial<RoutineRow> = {}) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  const computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, start: true, control: true })
  const row: RoutineRow = {
    id: crypto.randomUUID(),
    revision: 1,
    config: {
      name: 'Bericht',
      prompt: 'Prüfe die Änderungen',
      input: '',
      enabled: !changes.needsBinding,
      trigger: 'daily',
      agent: '',
      time: '10:00'
    },
    runs: [],
    ...changes
  }
  const actions: RoutineOrder['action'][] = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path !== '/routines') return computer.fetch(path, init)
    const { action }: RoutineOrder = JSON.parse(String(init.body))
    if (action.kind === 'list') return Response.json({ rows: [row] })
    actions.push(action)
    if (action.kind !== 'save') return Response.json({ reason: 'rebind' })
    delete row.needsBinding
    row.config = action.config
    row.revision++
    return new Response(null, { status: 204 })
  })
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Routinen')
  const item = page.get('dialog [data-slot=row]')
  const summary = item.text()
  await item.trigger('click')
  await settle()
  return { page, summary, actions, row }
}

it.each(['daily', 'manual', 'ticket.created'] as const)(
  'unterscheidet bei belegtem Ordner den Auslöser des Laufs (%s)',
  async (source) => {
    const { page, summary } = await openRoutine({
      runs: [{ id: crypto.randomUUID(), revision: 1, started: 1, agent: '', status: 'folder-busy', source }]
    })
    expect(summary).toContain('Ordner belegt')
    expect(page.get('dialog [role=status]').text()).toContain('Ordner belegt')
    expect(page.text()).toContain('offene Terminal-Session')
    expect(page.text().includes('nur am geplanten Tag')).toBe(source === 'daily')
    expect(page.text().includes('Starte die Routine erneut')).toBe(source === 'manual')
    setLanguage('en')
    await settle()
    expect(page.get('dialog [role=status]').text()).toContain('Folder busy')
    expect(page.text().includes('only on the scheduled day')).toBe(source === 'daily')
    expect(page.text().includes('Run the routine again')).toBe(source === 'manual')
  }
)

it('führt nach dem Neukoppeln zum Speichern und bietet vorher keinen Start an', async () => {
  const { page, summary, row, actions } = await openRoutine({ needsBinding: true })
  expect(summary).toContain('Auf diesem Handy erneut speichern')
  expect(summary).toContain('wieder aktivieren')
  expect(page.get('dialog [role=alert]').text()).toContain('Auf diesem Handy erneut speichern')
  expect(page.text()).not.toContain('Jetzt starten')
  expect(page.text()).not.toContain('Aktivieren')
  expect(page.text()).not.toContain('Ein manueller Start')
  await click(page, 'Bearbeiten')
  await page.get('dialog form').trigger('submit')
  await settle()
  expect(actions).toEqual([{ kind: 'save', previous: { id: row.id, revision: 1 }, config: row.config }])
  await page.get('dialog [data-slot=row]').trigger('click')
  await settle()
  expect(page.text()).toContain('Jetzt starten')
})

it('erkennt eine nachträglich erloschene Bindung ohne Aufforderung zum Neuladen', async () => {
  const { page } = await openRoutine()
  await click(page, 'Jetzt starten')
  expect(page.get('dialog [role=alert]').text()).toContain('Auf diesem Handy erneut speichern')
  expect(page.text()).not.toContain('Liste neu laden')
  expect(page.text()).not.toContain('Jetzt starten')
  setLanguage('en')
  await settle()
  expect(page.get('dialog [role=alert]').text()).toContain('Save again on this phone')
})

it('zeigt den Zeitpunkt des verworfenen Ereignisses und die Grenzen je Routine im Formular', async () => {
  const suppressedAt = Date.now()
  const { page, summary } = await openRoutine({ suppressedAt })
  expect(summary).toContain('Verworfenes Ereignis')
  expect(page.text()).toContain(new Date(suppressedAt).toLocaleString())
  await click(page, 'Bearbeiten')
  expect(page.text()).not.toContain('10-mal pro Stunde')
  await page.get('dialog select').setValue('ticket.created')
  expect(page.text()).toContain('Jede Routine startet höchstens 10-mal pro Stunde')
  expect(page.text()).toContain('ersten Minute nach einem Lauf')
  expect(page.text()).toContain('Während eines Laufs')
  setLanguage('en')
  await settle()
  expect(page.text()).toContain('each routine at most 10 times per hour')
})

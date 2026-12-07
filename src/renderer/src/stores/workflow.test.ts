import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../shared/workflow/config'
import type { Session } from '../../../shared/session'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import type { SessionTemplate } from '../../../shared/workflow/templates'
import { useSessionsStore } from './sessions'
import { useTerminalsStore } from './terminals'
import { useWorkflowStore } from './workflow'

/** Die Brücke zum Hauptprozess: Jede Methode ist ein `vi.fn`; `newSession.form` liefert gemerkte Optionen. */
const api = vi.hoisted(() => {
  const form = vi.fn(() => Promise.resolve({ choices: { model: 'opus' } }))
  const section = (): Record<string, unknown> => new Proxy({}, {
    get: (target: Record<string, unknown>, key: string) => (target[key] ??= vi.fn())
  })
  return new Proxy({ host: { id: 'win32' }, newSession: Object.assign(section(), { form }) } as Record<string, unknown>, {
    get: (target, key: string) => (target[key] ??= section())
  })
})
vi.mock('../app/api', () => ({ api }))

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
const feature: Feature = {
  id: 'alpha', path: '.scratch/alpha', title: 'Alpha', description: '', hasSpec: true, hasMap: false, hasIssues: true,
  sunset: false, sunsetReason: '', specHash: ''
}

function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return {
    path: `.scratch/alpha/issues/${number}-t.md`, feature: 'alpha', number, title: `T${number}`, description: '', type: 'task',
    status: 'ready-for-agent', statusText: '', stage: '', blockedBy: [], criteria: [], references: [], sessions: [], archivedFrom: '',
    resolvedFrom: '', sunsetFrom: '', sections: [], comments: '', markdown: '', hash: '', ...fields
  }
}

function file(id: string, fields: Partial<SessionTemplate>): SessionTemplate {
  return { id, origin: 'repo', name: id, description: '', entries: [], defaults: [], prompt: '', ...fields }
}

let workflow: ReturnType<typeof useWorkflowStore>
let started: ReturnType<typeof vi.fn>
let background: ReturnType<typeof vi.fn>

beforeEach(() => {
  setActivePinia(createPinia())
  const terminals = useTerminalsStore()
  started = vi.spyOn(terminals, 'startNewSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
  background = vi.spyOn(terminals, 'startInBackground').mockResolvedValue({ kind: 'started' } as never) as unknown as ReturnType<typeof vi.fn>
  workflow = useWorkflowStore()
  workflow.config = defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}')
  workflow.snapshot = {
    root: '.scratch', features: [feature], unreadable: [],
    tickets: [ticket('01'), ticket('02', { type: 'bug' }), ticket('03', { status: 'needs-triage' })]
  }
  workflow.templateLists = {
    repo: [
      file('bauen', { name: 'Bauen', entries: ['ticket', 'new-ticket'], defaults: ['ticket'], prompt: 'BAUEN {{file}}', target: 'verify' }),
      file('bleiben', { name: 'Bleiben', entries: ['ticket'], prompt: 'BLEIBEN {{file}}', target: '' }),
      file('diagnose', { name: 'Diagnose', entries: ['bug-ticket', 'new-bug'], defaults: ['bug-ticket', 'new-bug'], prompt: 'DIAGNOSE {{file}}' }),
      file('neu', { name: 'Neu', entries: ['new-ticket'], defaults: ['new-ticket'], prompt: 'NEU {{datei}} {{auftrag}}' }),
      file('feature', { name: 'Feature', entries: ['new-feature'], prompt: 'F {{name}} {{ticket}}' }),
      file('board', { name: 'Board', entries: ['feature-session'], prompt: 'B {{name}} {{folder}}' })
    ],
    local: [],
    invalid: []
  }
})

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('Start an der Karte', () => {
  it('startet mit einem Klick die Standard-Vorlage und stellt das Ticket in ihre Zielspalte', async () => {
    workflow.startSession('.scratch/alpha/issues/01-t.md')
    await flush()
    expect(started).toHaveBeenCalledWith(
      { model: 'opus', folder: '', name: '#01 T01', prompt: 'BAUEN .scratch/alpha/issues/01-t.md' },
      { path: '.scratch/alpha/issues/01-t.md', stage: 'verify' }
    )
  })

  it('nimmt für einen Bug die Bug-Vorlage; ohne Zielspalte gilt sessionTarget', async () => {
    workflow.startSession('.scratch/alpha/issues/02-t.md')
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'DIAGNOSE .scratch/alpha/issues/02-t.md' }), { path: '.scratch/alpha/issues/02-t.md', stage: 'build' })
  })

  it('startet die gewählte Vorlage; mit Zielspalte "" bleibt das Ticket stehen', async () => {
    const chosen = workflow.templatesOf('ticket').find(({ id }) => id === 'bleiben')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen })
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md' }), { path: '.scratch/alpha/issues/01-t.md', stage: undefined })
  })

  it('nimmt einen im Dialog geänderten Text wörtlich', async () => {
    const chosen = workflow.defaultTemplate('ticket')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, text: '/grilling {{file}} bleibt so' })
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: '/grilling {{file}} bleibt so' }), expect.anything())
  })
})

describe('Start nach „Neues Ticket“', () => {
  it('nimmt die Vorlage von „Neues Ticket“, nicht die der Karte, gefüllt mit dem wirklichen Ticket', async () => {
    workflow.openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', { entry: 'new-ticket' })
    await flush()
    const [request, link] = background.mock.calls[0]!
    expect(request.prompt).toMatch(/^NEU \.scratch\/alpha\/issues\/03-t\.md Triagiere das Ticket/)
    // In der Triage bleibt es in seiner Spalte.
    expect(link).toEqual({ path: '.scratch/alpha/issues/03-t.md', stage: undefined })
  })

  it('merkt sich die Wahl, bis der Wächter das Ticket gelesen hat', async () => {
    const chosen = workflow.templatesOf('new-ticket').find(({ id }) => id === 'bauen')!
    workflow.openCreated('.scratch/alpha/issues/09-t.md', 'angelegt', { entry: 'new-ticket', choice: { template: chosen } })
    await flush()
    expect(background).not.toHaveBeenCalled()
    expect(workflow.isStarting('.scratch/alpha/issues/09-t.md')).toBe(true)
  })
})

describe('Start an Features', () => {
  it('„Neue Session“ im Board startet die Standard-Vorlage oder die gewählte', async () => {
    await workflow.startBoardSession('alpha')
    expect(started).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Alpha', prompt: 'B Alpha .scratch/alpha' }))
    await workflow.startBoardSession('alpha', { template: workflow.defaultTemplate('feature-session')!, text: 'eigener Text' })
    expect(started).toHaveBeenLastCalledWith(expect.objectContaining({ prompt: 'eigener Text' }))
  })

  it('„Neues Feature“ füllt die Vorlage mit dem Ticket „Erstes Konzept“', async () => {
    await workflow.startFeatureSession({ title: 'Beta', path: '.scratch/beta', description: '', ticket: '.scratch/beta/issues/01-erstes-konzept.md', startSession: true })
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'F Beta .scratch/beta/issues/01-erstes-konzept.md' }),
      { path: '.scratch/beta/issues/01-erstes-konzept.md', stage: undefined }
    )
  })
})

describe('„Mit Optionen…“ (session-templates/11)', () => {
  let dialog: ReturnType<typeof vi.fn>
  beforeEach(() => {
    dialog = vi.spyOn(useTerminalsStore(), 'openDialog').mockImplementation(() => undefined) as unknown as ReturnType<typeof vi.fn>
  })

  it('öffnet an einer Karte den Dialog mit Prompt und Ticket-Block, statt zu starten', async () => {
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: ['alt'] }), ticket('02', { type: 'bug' })] }
    const chosen = workflow.defaultTemplate('ticket')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, text: 'Mein Text', withOptions: true })
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith({
      name: '#01 T01',
      prompt: 'Mein Text',
      ticket: {
        path: '.scratch/alpha/issues/01-t.md', label: '#01', moveTo: { id: 'verify', title: 'Nachprüfen' }, defaultMove: true, alreadyLinked: true,
        phase: { action: expect.any(String), explain: expect.any(String) }
      }
    })
  })

  it('ohne Wechsel nach rechts kein Haken zum Verschieben; ein ungeänderter Prompt kommt gefüllt', async () => {
    const chosen = workflow.templatesOf('ticket').find(({ id }) => id === 'bleiben')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, withOptions: true })
    await flush()
    expect(dialog).toHaveBeenCalledWith(expect.objectContaining({
      prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md',
      ticket: expect.objectContaining({ moveTo: undefined, defaultMove: false, alreadyLinked: false })
    }))
  })

  it('nach „Neues Ticket“: kein „Session startet …“, der Dialog kommt, sobald das Ticket gelesen ist', async () => {
    const chosen = workflow.defaultTemplate('new-ticket')!
    workflow.openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', { entry: 'new-ticket', choice: { template: chosen, withOptions: true } })
    await flush()
    expect(background).not.toHaveBeenCalled()
    expect(workflow.isStarting('.scratch/alpha/issues/03-t.md')).toBe(false)
    expect(dialog).toHaveBeenCalledWith(expect.objectContaining({ ticket: expect.objectContaining({ path: '.scratch/alpha/issues/03-t.md', label: '#03' }) }))

    workflow.openCreated('.scratch/alpha/issues/09-t.md', 'angelegt', { entry: 'new-ticket', choice: { template: chosen, withOptions: true } })
    expect(workflow.isStarting('.scratch/alpha/issues/09-t.md')).toBe(false)
  })

  it('„Neues Feature“ verknüpft ohne Ticket-Block, „Neue Session“ im Board ohne Verknüpfung', async () => {
    const featureTemplate = workflow.templatesOf('new-feature')[0]!
    await workflow.startFeatureSession({
      title: 'Beta', path: '.scratch/beta', description: '', ticket: '.scratch/beta/issues/01-erstes-konzept.md', startSession: true,
      choice: { template: featureTemplate, withOptions: true }
    })
    expect(dialog).toHaveBeenLastCalledWith({
      name: 'Beta', prompt: 'F Beta .scratch/beta/issues/01-erstes-konzept.md', link: { path: '.scratch/beta/issues/01-erstes-konzept.md', stage: undefined }
    })
    await workflow.startBoardSession('alpha', { template: workflow.defaultTemplate('feature-session')!, withOptions: true })
    expect(dialog).toHaveBeenLastCalledWith({ name: 'Alpha', prompt: 'B Alpha .scratch/alpha' })
    expect(started).not.toHaveBeenCalled()
  })
})

describe('Rückfrage bei laufender Session (session-templates/11)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  const session = (id: string, fields: Partial<Session>): Session => ({ id, cwd: '', lastActivity: 0, archived: false, ...fields })
  let opened: ReturnType<typeof vi.fn>

  beforeEach(() => {
    opened = vi.spyOn(useTerminalsStore(), 'openSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
    useSessionsStore().sessions = [
      session('frei', { status: 'free', location: 'app' }),
      session('vorbei', { status: 'ended', location: 'nowhere' })
    ]
  })

  const link = (...sessions: string[]): void => {
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions })] }
  }

  it('startet ohne laufende Session gleich, auch wenn eine beendete verknüpft ist', async () => {
    link('vorbei')
    workflow.requestStart(path)
    await flush()
    expect(workflow.startQuestion).toBeUndefined()
    expect(started).toHaveBeenCalledTimes(1)
  })

  it('fragt mit laufender Session erst; „Abbrechen“ tut nichts', async () => {
    link('vorbei', 'frei')
    workflow.requestStart(path)
    expect(workflow.startQuestion).toEqual({ path, sessionId: 'frei' })
    workflow.answerStart('cancel')
    await flush()
    expect(workflow.startQuestion).toBeUndefined()
    expect(started).not.toHaveBeenCalled()
    expect(opened).not.toHaveBeenCalled()
  })

  it('„Zur Session wechseln“ öffnet die laufende, „Trotzdem neue starten“ startet', async () => {
    link('frei')
    workflow.requestStart(path)
    workflow.answerStart('open')
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ id: 'frei' }))
    expect(started).not.toHaveBeenCalled()

    workflow.requestStart(path)
    workflow.answerStart('new')
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: `BAUEN ${path}` }), { path, stage: 'verify' })
    expect(workflow.startQuestion).toBeUndefined()
  })
})

describe('Alt+Klick auf den Start (session-templates/11)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  let dialog: ReturnType<typeof vi.fn>
  beforeEach(() => {
    dialog = vi.spyOn(useTerminalsStore(), 'openDialog').mockImplementation(() => undefined) as unknown as ReturnType<typeof vi.fn>
  })

  it('öffnet an der Karte den Dialog mit der Standard-Vorlage und dem Ticket-Block, wie „Mit Optionen…“', async () => {
    workflow.requestStart(path, true)
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(expect.objectContaining({
      prompt: `BAUEN ${path}`,
      ticket: expect.objectContaining({ path, moveTo: { id: 'verify', title: 'Nachprüfen' }, defaultMove: true })
    }))
  })

  it('fragt bei laufender Session trotzdem zuerst; „Trotzdem neue starten“ führt dann in den Dialog', async () => {
    useSessionsStore().sessions = [{ id: 'frei', cwd: '', lastActivity: 0, archived: false, status: 'free', location: 'app' }]
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: ['frei'] })] }
    workflow.requestStart(path, true)
    expect(workflow.startQuestion).toEqual({ path, sessionId: 'frei', withOptions: true })
    expect(dialog).not.toHaveBeenCalled()
    workflow.answerStart('new')
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(expect.objectContaining({ prompt: `BAUEN ${path}`, ticket: expect.objectContaining({ alreadyLinked: true }) }))
  })

  it('liefert für Board und Anlegen-Dialoge die Standard-Vorlage mit Optionen', () => {
    expect(workflow.optionsChoice('new-ticket')).toEqual({ template: workflow.defaultTemplate('new-ticket'), withOptions: true })
    expect(workflow.optionsChoice('feature-session')).toEqual({ template: workflow.defaultTemplate('feature-session'), withOptions: true })
  })
})

import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { PublishedWorkflowSnapshot, Ticket } from '@src/shared/workflow/model'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import { feature, session, snapshot, ticket as buildTicket } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { sid, sids } from '@tests/fakes/session-id'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const ticket = (number: string, fields: Partial<Ticket> = {}): Ticket =>
  buildTicket({ path: `.scratch/alpha/issues/${number}-t.md`, number, title: `T${number}`, ...fields })

function file(id: string, fields: Partial<SessionTemplate>): SessionTemplate {
  return { id, origin: 'repo', name: id, description: '', entries: [], defaults: [], prompt: '', ...fields }
}

let workflow: ReturnType<typeof useWorkflowStateStore>
let started: ReturnType<typeof vi.fn>

beforeEach(() => {
  fakeApi().newSession.form.mockResolvedValue({ choices: { model: 'opus' } } as never)
  fakeApi().newSession.choices.mockResolvedValue({ model: 'opus' } as never)
  setActivePinia(createPinia())
  started = vi.spyOn(useNewSessionStore(), 'startNewSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
  workflow = useWorkflowStateStore()
  workflow.config = defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}')
  workflow.snapshot = snapshot({
    features: [feature()],
    tickets: [ticket('01'), ticket('02', { type: 'bug' }), ticket('03', { status: 'needs-triage' })]
  })
  useWorkflowTemplatesStore().templateLists = {
    repo: [
      file('bauen', {
        name: 'Bauen',
        entries: ['ticket', 'new-ticket'],
        defaults: ['ticket'],
        prompt: 'BAUEN {{file}}',
        target: 'verify'
      }),
      file('bleiben', { name: 'Bleiben', entries: ['ticket'], prompt: 'BLEIBEN {{file}}', target: '' }),
      file('diagnose', {
        name: 'Diagnose',
        entries: ['bug-ticket', 'new-bug'],
        defaults: ['bug-ticket', 'new-bug'],
        prompt: 'DIAGNOSE {{file}}'
      }),
      file('neu', {
        name: 'Neu',
        entries: ['new-ticket'],
        defaults: ['new-ticket'],
        prompt: 'NEU {{datei}} {{auftrag}}'
      }),
      file('feature', { name: 'Feature', entries: ['new-feature'], prompt: 'F {{name}} {{ticket}}' }),
      file('board', { name: 'Board', entries: ['feature-session'], prompt: 'B {{name}} {{folder}}' })
    ],
    local: [],
    invalid: []
  }
})

describe('Lesen des Workflows scheitert (reliability/06)', () => {
  it('zeigt einen Fehlerstand, wenn `show` abgelehnt wird, statt auf einen Stand zu warten', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    workflow.snapshot = undefined
    fakeApi().workflow.show.mockRejectedValue(new Error('Konfiguration nicht lesbar'))
    useWorkflowBoardStore().follow()
    await flush()
    expect((workflow.snapshot as { problem?: string } | undefined)?.problem).toBe('unreadable')
  })
})

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('Zähler des Stands (architecture/82)', () => {
  it('ein Stand mit älterer revision, der nach einem neueren ankommt, ändert nichts', () => {
    useWorkflowBoardStore().follow()
    const deliver = fakeApi().workflow.onSnapshot.mock.calls[0]![0] as (next: PublishedWorkflowSnapshot) => void
    deliver({ ...snapshot({ tickets: [ticket('05')] }), revision: 2 })
    deliver({ ...snapshot({ tickets: [ticket('04')] }), revision: 1 })

    expect(workflow.tickets.map(({ number }) => number)).toEqual(['05'])
  })
})

describe('Start an der Karte', () => {
  it('startet mit einem Klick die Standard-Vorlage und stellt das Ticket in ihre Zielspalte', async () => {
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/01-t.md')
    await flush()
    expect(started).toHaveBeenCalledWith(
      { model: 'opus', folder: '', name: '#01 T01', prompt: 'BAUEN .scratch/alpha/issues/01-t.md' },
      { path: '.scratch/alpha/issues/01-t.md', stage: 'verify' }
    )
  })

  it('nimmt für einen Bug die Bug-Vorlage; ohne Zielspalte gilt sessionTarget', async () => {
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/02-t.md')
    await flush()
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'DIAGNOSE .scratch/alpha/issues/02-t.md' }),
      { path: '.scratch/alpha/issues/02-t.md', stage: 'build' }
    )
  })

  it('startet die gewählte Vorlage; mit Zielspalte "" bleibt das Ticket stehen', async () => {
    const chosen = useWorkflowTemplatesStore()
      .templatesOf('ticket')
      .find(({ id }) => id === 'bleiben')!
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/01-t.md', { template: chosen })
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md' }), {
      path: '.scratch/alpha/issues/01-t.md',
      stage: undefined
    })
  })

  it('nimmt einen im Dialog geänderten Text wörtlich', async () => {
    const chosen = useWorkflowTemplatesStore().defaultTemplate('ticket')!
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/01-t.md', {
      template: chosen,
      text: '/grilling {{file}} bleibt so'
    })
    await flush()
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: '/grilling {{file}} bleibt so' }),
      expect.anything()
    )
  })
})

describe('Vorgaben neben Datei-Vorlagen (always-on-agents/05)', () => {
  it('eine Datei nur für auto-ticket lässt den übernommenen Prompt von „Ticket bearbeiten“ stehen', () => {
    useWorkflowTemplatesStore().templateLists = {
      repo: [file('implement-ticket', { entries: ['auto-ticket'], defaults: ['auto-ticket'], prompt: 'X {{file}}' })],
      local: [],
      invalid: []
    }
    expect(useWorkflowTemplatesStore().defaultTemplate('ticket')).toMatchObject({
      id: 'ticket-bearbeiten',
      prompt: 'Bearbeite {{file}}'
    })
    expect(useWorkflowTemplatesStore().defaultTemplate('new-feature')?.prompt).toBe('Feature {{name}} {{ticket}}')
    expect(useWorkflowTemplatesStore().defaultTemplate('auto-ticket')?.id).toBe('implement-ticket')
    expect(useWorkflowTemplatesStore().defaultTemplate('auto-bug-ticket')?.id).toBe('bug-automatisch-beheben')
  })

  it('bietet eine Datei einen Einstieg der Übernahme an, gelten die Vorgaben der Sprache', () => {
    useWorkflowTemplatesStore().templateLists = {
      repo: [file('eigene', { entries: ['ticket'], prompt: 'E' })],
      local: [],
      invalid: []
    }
    expect(useWorkflowTemplatesStore().defaultTemplate('new-feature')?.id).toBe('feature-klaeren')
    expect(useWorkflowTemplatesStore().defaultTemplate('new-feature')?.prompt).not.toBe('Feature {{name}} {{ticket}}')
  })
})

describe('Start nach „Neues Ticket“', () => {
  it('nimmt die Vorlage von „Neues Ticket“, nicht die der Karte, gefüllt mit dem wirklichen Ticket, und zeigt die Session', async () => {
    useWorkflowBoardStore().openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', { entry: 'new-ticket' })
    await flush()
    // Ins Vollbild (workflow-board/53): `startNewSession`, nicht im Hintergrund.
    const [request, link] = started.mock.calls[0]!
    expect(request.prompt).toMatch(/^NEU \.scratch\/alpha\/issues\/03-t\.md Triagiere das Ticket/)
    // In der Triage bleibt es in seiner Spalte.
    expect(link).toEqual({ path: '.scratch/alpha/issues/03-t.md', stage: undefined })
  })

  it('merkt sich die Wahl, bis der Wächter das Ticket gelesen hat, und startet dann', async () => {
    const chosen = useWorkflowTemplatesStore()
      .templatesOf('new-ticket')
      .find(({ id }) => id === 'bauen')!
    const path = '.scratch/alpha/issues/09-t.md'
    useWorkflowBoardStore().follow()
    useWorkflowBoardStore().openCreated(path, 'angelegt', { entry: 'new-ticket', choice: { template: chosen } })
    await flush()
    expect(started).not.toHaveBeenCalled()
    const deliver = fakeApi().workflow.onSnapshot.mock.calls[0]![0] as (next: PublishedWorkflowSnapshot) => void
    deliver({
      ...workflow.snapshot!,
      revision: 1,
      tickets: [...workflow.snapshot!.tickets, ticket('09', { status: 'needs-triage' })]
    })
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: `BAUEN ${path}` }), {
      path,
      stage: undefined
    })
    expect(workflow.ticketPath).toBe(path)
  })
})

describe('Start an Features', () => {
  it('„Neue Session“ im Board startet die Standard-Vorlage oder die gewählte', async () => {
    await useWorkflowBoardStore().startBoardSession('alpha')
    // Danach hängt die Session am Feature selbst (sessions/54).
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Alpha', prompt: 'B Alpha .scratch/alpha' }),
      { feature: 'alpha' }
    )
    await useWorkflowBoardStore().startBoardSession('alpha', {
      template: useWorkflowTemplatesStore().defaultTemplate('feature-session')!,
      text: 'eigener Text'
    })
    expect(started).toHaveBeenLastCalledWith(expect.objectContaining({ prompt: 'eigener Text' }), { feature: 'alpha' })
  })

  it('„Neues Feature“ füllt die Vorlage mit dem Ticket „Erstes Konzept“', async () => {
    await useWorkflowBoardStore().startFeatureSession({
      title: 'Beta',
      path: '.scratch/beta',
      description: '',
      ticket: '.scratch/beta/issues/01-erstes-konzept.md',
      startSession: true
    })
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'F Beta .scratch/beta/issues/01-erstes-konzept.md' }),
      { path: '.scratch/beta/issues/01-erstes-konzept.md', stage: undefined }
    )
  })
})

describe('Start im Epic (workflow-board/57)', () => {
  beforeEach(() => {
    workflow.config = {
      ...workflow.config!,
      epics: [{ id: 'farm', title: 'Farm', description: 'Der Hof.', features: [] }]
    }
    workflow.snapshot = snapshot({
      features: [
        feature({ id: 'staelle', title: 'Ställe', path: '.scratch/staelle', epic: 'farm' }),
        feature({ id: 'alt', title: 'Alt', path: '.scratch/alt', epic: 'farm', sunset: true }),
        feature({ id: 'stadt', title: 'Stadt', path: '.scratch/stadt', epic: 'stadt' })
      ]
    })
    const lists = useWorkflowTemplatesStore().templateLists!
    useWorkflowTemplatesStore().templateLists = {
      ...lists,
      repo: [
        ...lists.repo,
        file('epic', { entries: ['epic-session'], prompt: 'E {{name}}|{{beschreibung}}{{features}}' })
      ]
    }
  })

  it('startet ohne Dialog mit Epic und seinen nicht eingestellten Features, verknüpft nur mit dem Epic (kosten/13)', async () => {
    await useWorkflowBoardStore().startEpicSession('farm')
    const prompt = 'E Farm|Beschreibung: Der Hof.\n\n- Ställe: .scratch/staelle/spec.md'
    expect(started).toHaveBeenCalledWith({ model: 'opus', folder: '', name: 'Farm', prompt }, { epic: 'farm' })
  })

  it('ein nicht eingetragenes Epic heißt wie seine ID und hat keine Beschreibung', async () => {
    await useWorkflowBoardStore().startEpicSession('stadt')
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'stadt', prompt: 'E stadt|- Stadt: .scratch/stadt/spec.md' }),
      { epic: 'stadt' }
    )
  })

  it('„Mit Optionen…“ öffnet den Dialog mit Name und Prompt', async () => {
    const dialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => undefined)
    await useWorkflowBoardStore().startEpicSession('farm', {
      template: useWorkflowTemplatesStore().defaultTemplate('epic-session')!,
      withOptions: true
    })
    const prompt = expect.stringContaining('E Farm')
    expect(dialog).toHaveBeenCalledWith({ name: 'Farm', prompt, link: { epic: 'farm' } })
    expect(started).not.toHaveBeenCalled()
  })

  it('meldet einen gescheiterten Start als Hinweis', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const notice = vi.spyOn(useNoticesStore(), 'showNotice')
    started.mockRejectedValueOnce(new Error('kaputt'))
    await useWorkflowBoardStore().startEpicSession('farm')
    expect(notice).toHaveBeenCalledWith(expect.stringContaining('kaputt'))
  })
})

describe('„Mit Optionen…“ (session-templates/11)', () => {
  let dialog: ReturnType<typeof vi.fn>
  beforeEach(() => {
    dialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => undefined) as unknown as ReturnType<
      typeof vi.fn
    >
  })

  it('öffnet an einer Karte den Dialog mit Prompt und Ticket-Block, statt zu starten', async () => {
    workflow.snapshot = {
      ...workflow.snapshot!,
      tickets: [ticket('01', { sessions: sids('alt') }), ticket('02', { type: 'bug' })]
    }
    const chosen = useWorkflowTemplatesStore().defaultTemplate('ticket')!
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/01-t.md', {
      template: chosen,
      text: 'Mein Text',
      withOptions: true
    })
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith({
      name: '#01 T01',
      prompt: 'Mein Text',
      feature: 'alpha',
      ticket: {
        path: '.scratch/alpha/issues/01-t.md',
        label: '#01',
        moveTo: { id: 'verify', title: 'Nachprüfen' },
        defaultMove: true,
        alreadyLinked: true,
        phase: { action: expect.any(String), explain: expect.any(String) }
      }
    })
  })

  it('ohne Wechsel nach rechts kein Haken zum Verschieben; ein ungeänderter Prompt kommt gefüllt', async () => {
    const chosen = useWorkflowTemplatesStore()
      .templatesOf('ticket')
      .find(({ id }) => id === 'bleiben')!
    useWorkflowBoardStore().startSession('.scratch/alpha/issues/01-t.md', { template: chosen, withOptions: true })
    await flush()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md',
        ticket: expect.objectContaining({ moveTo: undefined, defaultMove: false, alreadyLinked: false })
      })
    )
  })

  it('nach „Neues Ticket“: kein „Session startet …“, der Dialog kommt, sobald das Ticket gelesen ist', async () => {
    const chosen = useWorkflowTemplatesStore().defaultTemplate('new-ticket')!
    useWorkflowBoardStore().openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', {
      entry: 'new-ticket',
      choice: { template: chosen, withOptions: true }
    })
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        ticket: expect.objectContaining({ path: '.scratch/alpha/issues/03-t.md', label: '#03' })
      })
    )
  })

  it('„Neues Feature“ verknüpft ohne Ticket-Block, „Neue Session“ im Board ohne Verknüpfung', async () => {
    const featureTemplate = useWorkflowTemplatesStore().templatesOf('new-feature')[0]!
    await useWorkflowBoardStore().startFeatureSession({
      title: 'Beta',
      path: '.scratch/beta',
      description: '',
      ticket: '.scratch/beta/issues/01-erstes-konzept.md',
      startSession: true,
      choice: { template: featureTemplate, withOptions: true }
    })
    expect(dialog).toHaveBeenLastCalledWith({
      name: 'Beta',
      prompt: 'F Beta .scratch/beta/issues/01-erstes-konzept.md',
      link: { path: '.scratch/beta/issues/01-erstes-konzept.md', stage: undefined }
    })
    await useWorkflowBoardStore().startBoardSession('alpha', {
      template: useWorkflowTemplatesStore().defaultTemplate('feature-session')!,
      withOptions: true
    })
    expect(dialog).toHaveBeenLastCalledWith({
      name: 'Alpha',
      prompt: 'B Alpha .scratch/alpha',
      link: { feature: 'alpha' },
      feature: 'alpha'
    })
    expect(started).not.toHaveBeenCalled()
  })
})

describe('Rückfrage bei laufender Session (session-templates/11)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  let opened: ReturnType<typeof vi.fn>

  beforeEach(() => {
    opened = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
    useSessionsStore().sessions = [
      session({ id: 'frei', status: 'free', location: 'app' }),
      session({ id: 'vorbei', status: 'ended', location: 'nowhere' })
    ]
  })

  const link = (...sessions: string[]): void => {
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: sids(...sessions) })] }
  }

  it('startet ohne laufende Session gleich, auch wenn eine beendete verknüpft ist', async () => {
    link('vorbei')
    useWorkflowBoardStore().requestStart(path)
    await flush()
    expect(useWorkflowBoardStore().startQuestion).toBeUndefined()
    expect(started).toHaveBeenCalledTimes(1)
  })

  it('fragt mit laufender Session erst; „Abbrechen“ tut nichts', async () => {
    link('vorbei', 'frei')
    useWorkflowBoardStore().requestStart(path)
    expect(useWorkflowBoardStore().startQuestion).toEqual({ path, sessionId: 'frei' })
    useWorkflowBoardStore().answerStart('cancel')
    await flush()
    expect(useWorkflowBoardStore().startQuestion).toBeUndefined()
    expect(started).not.toHaveBeenCalled()
    expect(opened).not.toHaveBeenCalled()
  })

  it('„Zur Session wechseln“ öffnet die laufende, „Trotzdem neue starten“ startet', async () => {
    link('frei')
    useWorkflowBoardStore().requestStart(path)
    useWorkflowBoardStore().answerStart('open')
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ id: 'frei' }))
    expect(started).not.toHaveBeenCalled()

    useWorkflowBoardStore().requestStart(path)
    useWorkflowBoardStore().answerStart('new')
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: `BAUEN ${path}` }), {
      path,
      stage: 'verify'
    })
    expect(useWorkflowBoardStore().startQuestion).toBeUndefined()
  })
})

describe('Alt+Klick auf den Start (session-templates/11)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  let dialog: ReturnType<typeof vi.fn>
  beforeEach(() => {
    dialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => undefined) as unknown as ReturnType<
      typeof vi.fn
    >
  })

  it('öffnet an der Karte den Dialog mit der Standard-Vorlage und dem Ticket-Block, wie „Mit Optionen…“', async () => {
    useWorkflowBoardStore().requestStart(path, true)
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: `BAUEN ${path}`,
        ticket: expect.objectContaining({ path, moveTo: { id: 'verify', title: 'Nachprüfen' }, defaultMove: true })
      })
    )
  })

  it('fragt bei laufender Session trotzdem zuerst; „Trotzdem neue starten“ führt dann in den Dialog', async () => {
    useSessionsStore().sessions = [
      { id: sid('frei'), cwd: '', lastActivity: 0, archived: false, status: 'free', location: 'app' }
    ]
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: sids('frei') })] }
    useWorkflowBoardStore().requestStart(path, true)
    expect(useWorkflowBoardStore().startQuestion).toEqual({ path, sessionId: 'frei', withOptions: true })
    expect(dialog).not.toHaveBeenCalled()
    useWorkflowBoardStore().answerStart('new')
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: `BAUEN ${path}`, ticket: expect.objectContaining({ alreadyLinked: true }) })
    )
  })

  it('liefert für Board und Anlegen-Dialoge die Standard-Vorlage mit Optionen', () => {
    expect(useWorkflowTemplatesStore().optionsChoice('new-ticket')).toEqual({
      template: useWorkflowTemplatesStore().defaultTemplate('new-ticket'),
      withOptions: true
    })
    expect(useWorkflowTemplatesStore().optionsChoice('feature-session')).toEqual({
      template: useWorkflowTemplatesStore().defaultTemplate('feature-session'),
      withOptions: true
    })
  })
})

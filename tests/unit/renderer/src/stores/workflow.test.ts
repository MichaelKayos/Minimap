import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '../../../../../src/shared/workflow/config'
import type { PublishedWorkflowSnapshot, Ticket } from '../../../../../src/shared/workflow/model'
import type { SessionTemplate } from '../../../../../src/shared/workflow/templates'
import { feature, session, snapshot, ticket as buildTicket } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { useSessionsStore } from '../../../../../src/renderer/src/stores/sessions'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
import { useWorkflowStore } from '../../../../../src/renderer/src/stores/workflow'
import { useWorktreesStore } from '../../../../../src/renderer/src/stores/worktrees'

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

let workflow: ReturnType<typeof useWorkflowStore>
let started: ReturnType<typeof vi.fn>

beforeEach(() => {
  fakeApi().newSession.form.mockResolvedValue({ choices: { model: 'opus' } } as never)
  setActivePinia(createPinia())
  started = vi.spyOn(useNewSessionStore(), 'startNewSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
  workflow = useWorkflowStore()
  workflow.config = defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}')
  workflow.snapshot = snapshot({
    features: [feature()],
    tickets: [ticket('01'), ticket('02', { type: 'bug' }), ticket('03', { status: 'needs-triage' })]
  })
  workflow.templateLists = {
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

describe('Lesen des Workflows scheitert (technik/98)', () => {
  it('zeigt einen Fehlerstand, wenn `show` abgelehnt wird, statt auf einen Stand zu warten', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    workflow.snapshot = undefined
    fakeApi().workflow.show.mockRejectedValue(new Error('Konfiguration nicht lesbar'))
    workflow.follow()
    await flush()
    expect((workflow.snapshot as { problem?: string } | undefined)?.problem).toBe('unreadable')
  })
})

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('Zähler des Stands (technik/149)', () => {
  it('ein Stand mit älterer revision, der nach einem neueren ankommt, ändert nichts', () => {
    workflow.follow()
    const deliver = fakeApi().workflow.onSnapshot.mock.calls[0]![0] as (next: PublishedWorkflowSnapshot) => void
    deliver({ ...snapshot({ tickets: [ticket('05')] }), revision: 2 })
    deliver({ ...snapshot({ tickets: [ticket('04')] }), revision: 1 })

    expect(workflow.tickets.map(({ number }) => number)).toEqual(['05'])
  })
})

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
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'DIAGNOSE .scratch/alpha/issues/02-t.md' }),
      { path: '.scratch/alpha/issues/02-t.md', stage: 'build' }
    )
  })

  it('startet die gewählte Vorlage; mit Zielspalte "" bleibt das Ticket stehen', async () => {
    const chosen = workflow.templatesOf('ticket').find(({ id }) => id === 'bleiben')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen })
    await flush()
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md' }), {
      path: '.scratch/alpha/issues/01-t.md',
      stage: undefined
    })
  })

  it('nimmt einen im Dialog geänderten Text wörtlich', async () => {
    const chosen = workflow.defaultTemplate('ticket')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, text: '/grilling {{file}} bleibt so' })
    await flush()
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: '/grilling {{file}} bleibt so' }),
      expect.anything()
    )
  })
})

describe('Start nach „Neues Ticket“', () => {
  it('nimmt die Vorlage von „Neues Ticket“, nicht die der Karte, gefüllt mit dem wirklichen Ticket, und zeigt die Session', async () => {
    workflow.openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', { entry: 'new-ticket' })
    await flush()
    // Ins Vollbild (workflow-board/53): `startNewSession`, nicht im Hintergrund.
    const [request, link] = started.mock.calls[0]!
    expect(request.prompt).toMatch(/^NEU \.scratch\/alpha\/issues\/03-t\.md Triagiere das Ticket/)
    // In der Triage bleibt es in seiner Spalte.
    expect(link).toEqual({ path: '.scratch/alpha/issues/03-t.md', stage: undefined })
  })

  it('merkt sich die Wahl, bis der Wächter das Ticket gelesen hat, und startet dann', async () => {
    const chosen = workflow.templatesOf('new-ticket').find(({ id }) => id === 'bauen')!
    const path = '.scratch/alpha/issues/09-t.md'
    workflow.follow()
    workflow.openCreated(path, 'angelegt', { entry: 'new-ticket', choice: { template: chosen } })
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
    await workflow.startBoardSession('alpha')
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Alpha', prompt: 'B Alpha .scratch/alpha' }),
      undefined
    )
    await workflow.startBoardSession('alpha', {
      template: workflow.defaultTemplate('feature-session')!,
      text: 'eigener Text'
    })
    expect(started).toHaveBeenLastCalledWith(expect.objectContaining({ prompt: 'eigener Text' }), undefined)
  })

  it('„Neues Feature“ füllt die Vorlage mit dem Ticket „Erstes Konzept“', async () => {
    await workflow.startFeatureSession({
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
      tickets: [ticket('01', { sessions: ['alt'] }), ticket('02', { type: 'bug' })]
    }
    const chosen = workflow.defaultTemplate('ticket')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, text: 'Mein Text', withOptions: true })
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
    const chosen = workflow.templatesOf('ticket').find(({ id }) => id === 'bleiben')!
    workflow.startSession('.scratch/alpha/issues/01-t.md', { template: chosen, withOptions: true })
    await flush()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: 'BLEIBEN .scratch/alpha/issues/01-t.md',
        ticket: expect.objectContaining({ moveTo: undefined, defaultMove: false, alreadyLinked: false })
      })
    )
  })

  it('nach „Neues Ticket“: kein „Session startet …“, der Dialog kommt, sobald das Ticket gelesen ist', async () => {
    const chosen = workflow.defaultTemplate('new-ticket')!
    workflow.openCreated('.scratch/alpha/issues/03-t.md', 'angelegt', {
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
    const featureTemplate = workflow.templatesOf('new-feature')[0]!
    await workflow.startFeatureSession({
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
    await workflow.startBoardSession('alpha', {
      template: workflow.defaultTemplate('feature-session')!,
      withOptions: true
    })
    expect(dialog).toHaveBeenLastCalledWith({ name: 'Alpha', prompt: 'B Alpha .scratch/alpha', feature: 'alpha' })
    expect(started).not.toHaveBeenCalled()
  })
})

describe('Rückfrage bei laufender Session (session-templates/11)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  let opened: ReturnType<typeof vi.fn>

  beforeEach(() => {
    opened = vi.spyOn(useTerminalsStore(), 'openSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
    useSessionsStore().sessions = [
      session({ id: 'frei', status: 'free', location: 'app' }),
      session({ id: 'vorbei', status: 'ended', location: 'nowhere' })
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
    expect(started).toHaveBeenCalledWith(expect.objectContaining({ prompt: `BAUEN ${path}` }), {
      path,
      stage: 'verify'
    })
    expect(workflow.startQuestion).toBeUndefined()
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
    workflow.requestStart(path, true)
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
      { id: 'frei', cwd: '', lastActivity: 0, archived: false, status: 'free', location: 'app' }
    ]
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: ['frei'] })] }
    workflow.requestStart(path, true)
    expect(workflow.startQuestion).toEqual({ path, sessionId: 'frei', withOptions: true })
    expect(dialog).not.toHaveBeenCalled()
    workflow.answerStart('new')
    await flush()
    expect(started).not.toHaveBeenCalled()
    expect(dialog).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: `BAUEN ${path}`, ticket: expect.objectContaining({ alreadyLinked: true }) })
    )
  })

  it('liefert für Board und Anlegen-Dialoge die Standard-Vorlage mit Optionen', () => {
    expect(workflow.optionsChoice('new-ticket')).toEqual({
      template: workflow.defaultTemplate('new-ticket'),
      withOptions: true
    })
    expect(workflow.optionsChoice('feature-session')).toEqual({
      template: workflow.defaultTemplate('feature-session'),
      withOptions: true
    })
  })
})

describe('Worktree an Ticket und Feature (worktree-management/05)', () => {
  const path = '.scratch/alpha/issues/01-t.md'
  const own = {
    path: '/repo.worktrees/alpha-01',
    branch: 'minimap/alpha/01-t',
    base: 'main',
    owner: { kind: 'ticket' as const, feature: 'alpha', number: '01' },
    state: { kind: 'clean' as const },
    since: 1
  }

  beforeEach(() => {
    const worktrees = useWorktreesStore()
    worktrees.support = 'git'
    worktrees.worktrees = [own]
  })

  it('der Start am Ticket geht in dessen Worktree, auch mit einer Vorlage aus der Auswahl', async () => {
    workflow.startSession(path)
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({ worktree: { kind: 'existing', path: own.path } }),
      { path, stage: 'verify' }
    )
    workflow.startSession(path, { template: workflow.defaultTemplate('ticket')!, text: 'Eigen' })
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({
        // Mit dem Absatz für den Agenten (worktree-management/07, Q24); der Start setzt den Worktree ein.
        prompt: expect.stringMatching(
          /^Eigen\n\nDu arbeitest im Worktree \{\{worktree\}\} .* Dein Ticket liegt im Worktree unter /
        ),
        worktree: { kind: 'existing', path: own.path }
      }),
      { path, stage: 'verify' }
    )
  })

  it('ein anderes Ticket des Features nach der Voreinstellung in einem neuen; ohne sie im Ordner', async () => {
    const other = '.scratch/alpha/issues/02-t.md'
    workflow.config = { ...workflow.config!, worktreeDefault: true }
    fakeApi().newSession.worktreeForm.mockResolvedValue({
      base: 'main',
      bases: ['main'],
      dirty: false,
      short: 'ab12',
      names: { name: 'n', branch: 'minimap/n', path: '/r/n' }
    })
    workflow.startSession(other)
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({
        worktree: { kind: 'new', base: 'main', short: 'ab12', ticket: other, feature: 'alpha' }
      }),
      expect.anything()
    )
    workflow.config = { ...workflow.config, worktreeDefault: false }
    workflow.startSession(other)
    await flush()
    expect(started.mock.lastCall![0]).not.toHaveProperty('worktree')
  })

  it('„Neue Session“ im Board in einem neuen Worktree bekommt den Absatz für den Agenten, ohne Ticket (07, Q24)', async () => {
    workflow.config = { ...workflow.config!, worktreeDefault: true }
    fakeApi().newSession.worktreeForm.mockResolvedValue({
      base: 'main',
      bases: ['main'],
      dirty: false,
      short: 'ab12',
      names: { name: 'n', branch: 'minimap/n', path: '/r/n' }
    })
    await workflow.startBoardSession('alpha')
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({
        prompt:
          'B Alpha .scratch/alpha\n\nDu arbeitest im Worktree {{worktree}} (Branch {{branch}}, Basis {{base}}). ' +
          'Committe auf diesem Branch und merge nicht selbst.',
        worktree: { kind: 'new', base: 'main', short: 'ab12', feature: 'alpha' }
      }),
      undefined
    )
  })

  it('läuft im Worktree des Tickets eine Session, fragt nur der Worktree, nicht auch das Ticket', async () => {
    useSessionsStore().sessions = [session({ id: 'frei', status: 'free', location: 'app', worktree: own.path })]
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: ['frei'] })] }
    workflow.requestStart(path)
    await flush()
    expect(workflow.startQuestion).toBeUndefined()
    expect(useWorktreesStore().busyQuestion).toMatchObject({ path: own.path, sessionId: 'frei' })
    expect(started).not.toHaveBeenCalled()
  })
})

/**
 * Der Start an Ticket und Feature im Worktree (worktree-management/05, 07, Q12,
 * Q24): aus `workflow-board.node.test.ts` herausgelöst, damit beide Dateien unter
 * `max-lines` bleiben.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import { feature, session, snapshot, ticket as buildTicket } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sids } from '@tests/fakes/session-id'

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

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

let workflow: ReturnType<typeof useWorkflowStateStore>
let started: ReturnType<typeof vi.fn>

beforeEach(() => {
  fakeApi().newSession.choices.mockResolvedValue({ model: 'opus' } as never)
  setActivePinia(createPinia())
  started = vi.spyOn(useNewSessionStore(), 'startNewSession').mockResolvedValue() as unknown as ReturnType<typeof vi.fn>
  // Ein neuer Worktree zeigt seinen Aufbau ab dem Klick (worktree-management/21): Der fertige Auftrag landet ebenso in `started`.
  vi.spyOn(useNewSessionStore(), 'startPrepared').mockImplementation(async (prepare, link) => {
    const prepared = await prepare()
    if ('request' in prepared) await useNewSessionStore().startNewSession(prepared.request, link)
  })
  workflow = useWorkflowStateStore()
  workflow.config = defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}')
  workflow.snapshot = snapshot({ features: [feature()], tickets: [ticket('01'), ticket('02')] })
  useWorkflowTemplatesStore().templateLists = {
    repo: [
      file('bauen', {
        name: 'Bauen',
        entries: ['ticket', 'new-ticket'],
        defaults: ['ticket'],
        prompt: 'BAUEN {{file}}',
        target: 'verify'
      }),
      file('board', { name: 'Board', entries: ['feature-session'], prompt: 'B {{name}} {{folder}}' })
    ],
    local: [],
    invalid: []
  }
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
    useWorkflowBoardStore().startSession(path)
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({ worktree: { kind: 'existing', path: own.path } }),
      { path, stage: 'verify' }
    )
    useWorkflowBoardStore().startSession(path, {
      template: useWorkflowTemplatesStore().defaultTemplate('ticket')!,
      text: 'Eigen'
    })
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
    useWorkflowBoardStore().startSession(other)
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({
        worktree: { kind: 'new', base: 'main', short: 'ab12', ticket: other, feature: 'alpha' }
      }),
      expect.anything()
    )
    workflow.config = { ...workflow.config, worktreeDefault: false }
    useWorkflowBoardStore().startSession(other)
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
    await useWorkflowBoardStore().startBoardSession('alpha')
    await flush()
    expect(started).toHaveBeenLastCalledWith(
      expect.objectContaining({
        prompt:
          'B Alpha .scratch/alpha\n\nDu arbeitest im Worktree {{worktree}} (Branch {{branch}}, Basis {{base}}). ' +
          'Committe auf diesem Branch und merge nicht selbst.',
        worktree: { kind: 'new', base: 'main', short: 'ab12', feature: 'alpha' }
      }),
      { feature: 'alpha' }
    )
  })

  it('läuft im Worktree des Tickets seine Session, fragt das Ticket, nicht der Ordner (ADR 0024)', async () => {
    useSessionsStore().sessions = [session({ id: 'frei', status: 'free', location: 'app', worktree: own.path })]
    workflow.snapshot = { ...workflow.snapshot!, tickets: [ticket('01', { sessions: sids('frei') })] }
    useWorkflowBoardStore().requestStart(path)
    await flush()
    expect(useWorkflowBoardStore().startQuestion).toMatchObject({ path, sessionId: 'frei' })
    expect(started).not.toHaveBeenCalled()
  })
})

describe('„Datei öffnen“ eines Tickets (worktree-management/23)', () => {
  // Welche Fassung gilt: ticketFileTarget in ticket-view.test.ts; den Klick auf die Datei prüft TicketDetails.
  it('öffnet die Fassung aus einem Worktree als Kopie in der Vorschau', () => {
    const path = '.scratch/alpha/issues/02-t.md'
    const open = vi.spyOn(useViewOpenStore(), 'open').mockResolvedValue(true)
    useWorkflowBoardStore().openTicketFile({ path, worktree: '/repo.worktrees/alpha' })
    expect(open).toHaveBeenCalledWith({ kind: 'ticketCopy', path, worktree: '/repo.worktrees/alpha' })
  })
})

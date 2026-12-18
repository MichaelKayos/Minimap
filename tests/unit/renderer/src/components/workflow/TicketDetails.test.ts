import { useViewStore } from '@src/renderer/src/stores/view'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feature, session } from '@tests/unit/builders'
import type { FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import type { Ticket } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import TicketDetails from '@src/renderer/src/components/workflow/TicketDetails.vue'
import { openBoard, standardTickets, ticket } from './workflow-fixture'
import { sids } from '@tests/fakes/session-id'

const stubs = { FileSearch: true, TemplateSplitButton: { template: '<div class="split"><slot /></div>' } }
const path = (number: string): string => `.scratch/alpha/issues/${number}-t.md`

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function openDetails(number: string, options: Parameters<typeof openBoard>[0] = {}) {
  const result = mountWithApp(TicketDetails, { stubs, attach: true })
  mounted.push(result.wrapper)
  result.api.workflow.existing.mockResolvedValue({})
  const workflow = openBoard({ ticketPath: path(number), ...options })
  await flushPromises()
  return { ...result, workflow }
}

/** Das Schreiben gelingt und gibt das Ticket mit der Änderung zurück, wie der Hauptprozess. */
function saves(api: FakeApi): void {
  const workflow = useWorkflowStateStore()
  api.workflow.update.mockImplementation(({ path: at, change }) => {
    const before = workflow.tickets.find((one) => one.path === at)!
    return Promise.resolve({ kind: 'saved', ticket: applied(before, change) })
  })
}

/** Die Änderung, wie sie über den Vertrag kommt (`sessionId` dort noch ungeprüft). */
type SentChange = Parameters<FakeApi['workflow']['update']>[0]['change']

/** Was der Hauptprozess je Art aus dem Ticket macht; die übrigen Arten lassen es hier, wie es ist. */
const appliers: { [K in SentChange['kind']]?: (before: Ticket, change: Extract<SentChange, { kind: K }>) => Ticket } = {
  stage: (before, change) => ({ ...before, stage: change.stage }),
  criterion: (before, change) => ({
    ...before,
    criteria: before.criteria.map((one, at) => (at === change.index ? { ...one, checked: change.checked } : one))
  }),
  resolve: (before) => ({ ...before, status: 'resolved', resolvedFrom: before.status }),
  reopen: (before) => ({ ...before, status: before.resolvedFrom || 'needs-triage', resolvedFrom: '' }),
  archive: (before) => ({ ...before, status: 'archived', archivedFrom: before.status }),
  restore: (before) => ({ ...before, status: before.archivedFrom, archivedFrom: '' })
}

function applied(before: Ticket, change: SentChange): Ticket {
  const apply = appliers[change.kind] as ((before: Ticket, change: SentChange) => Ticket) | undefined
  return apply ? apply(before, change) : before
}

const select = (wrapper: VueWrapper) => wrapper.get('#ticket-column').element as HTMLSelectElement
const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find((one) => one.text().includes(label))
const closeButton = (wrapper: VueWrapper) => button(wrapper, 'Ticket schließen')!

describe('TicketDetails', () => {
  it('speichert eine kritische Prüfung ohne Workflow-Start und verlangt eine Version', async () => {
    const { wrapper, api } = await openDetails('02')
    saves(api)
    await wrapper.get('.check-plan button').trigger('click')
    const form = wrapper.get('form.plan-editor')
    await form.get('[name=depth]').setValue('critical')
    await form.get('[name=expectation]').setValue('Dialog öffnet sich')
    await form.get('[name=source]').setValue('workflow')
    await form.get('[name=workflow]').setValue('dialog')
    expect(form.get('[type=submit]').attributes('disabled')).toBeDefined()
    await form.get('[name=version]').setValue('v1')
    await form.trigger('submit')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: path('02'),
      hash: 'h02',
      change: {
        kind: 'criterionPlan',
        label: 'a',
        index: 0,
        plan: {
          kind: 'critical',
          expectation: 'Dialog öffnet sich',
          reference: { kind: 'workflow', id: 'dialog', version: 'v1' }
        }
      }
    })
  })

  it('zeigt Nummer, Titel, Status mit Kommentar und die Spalte zur Wahl', async () => {
    const { wrapper } = await openDetails('02')
    expect(wrapper.get('h2').text()).toBe('#02 Zwei')
    expect(wrapper.get('.status-comment').text()).toBe('mit Kommentar')
    expect(select(wrapper).value).toBe('ready')
    expect([...select(wrapper).options].map((option) => option.value)).toEqual([
      'inbox',
      'clarify',
      'ready',
      'build',
      'verify'
    ])
    expect(wrapper.get('#ticket-criteria').text()).toBe('Abnahmekriterien')
    expect(wrapper.find('.read-only').exists()).toBe(false)
    // Aus dem Hauptordner: kein Worktree im Kopf.
    expect(wrapper.find('.in-worktree').exists()).toBe(false)
  })

  it('eine gewählte Spalte schreibt `stage`', async () => {
    const { wrapper, api } = await openDetails('02')
    saves(api)
    await wrapper.get('#ticket-column').setValue('build')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: path('02'),
      hash: 'h02',
      change: { kind: 'stage', stage: 'build' }
    })
    expect(select(wrapper).value).toBe('build')
    // Der Hinweis bietet „Rückgängig“ an.
    expect(wrapper.get('.ticket-notice').text()).toContain('#02 ist jetzt in „Bauen“.')
    expect(wrapper.get('.ticket-notice button.notice-action').text()).toBe('Rückgängig')
  })

  it('scheitert das Speichern, nennt es den Grund und zeigt wieder die Spalte aus der Datei', async () => {
    const { wrapper, api } = await openDetails('02')
    api.workflow.update.mockResolvedValue({
      kind: 'failed',
      reason: 'denied',
      entry: '.scratch/alpha/issues/02-t.md'
    } as never)
    await wrapper.get('#ticket-column').setValue('verify')
    await flushPromises()
    const notice = wrapper.get('.ticket-notice.error')
    expect(notice.attributes('role')).toBe('alert')
    expect(notice.text()).toContain('Speichern gescheitert')
    expect(notice.text()).toContain('Dafür fehlen die Rechte.')
    expect(select(wrapper).value).toBe('ready')
    // Erneut versuchen schreibt dieselbe Änderung.
    api.workflow.update.mockClear()
    saves(api)
    await button(wrapper, 'Erneut speichern')!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: path('02'),
      hash: 'h02',
      change: { kind: 'stage', stage: 'verify' }
    })
  })

  it('erkennt eine parallele Änderung und wendet sie auf dem neuen Stand an', async () => {
    const { wrapper, api, workflow } = await openDetails('02')
    const outside = { ...workflow.ticket!, hash: 'h-neu', comments: 'Von außen.' }
    api.workflow.update.mockResolvedValue({ kind: 'changed', ticket: outside } as never)
    await wrapper.get('.criteria li:nth-child(1) input').setValue(true)
    await flushPromises()
    expect(wrapper.get('.ticket-notice.error').text()).toContain('inzwischen geändert')
    // Der Haken zeigt, was in der Datei steht.
    expect((wrapper.get('.criteria li:nth-child(1) input').element as HTMLInputElement).checked).toBe(false)

    saves(api)
    await button(wrapper, 'Auf neuem Stand anwenden')!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({
      path: path('02'),
      hash: 'h-neu',
      change: { kind: 'criterion', index: 0, label: 'a', checked: true }
    })
    expect(wrapper.find('.ticket-notice.error').exists()).toBe(false)
  })

  it('schließt erst mit allen Kriterien, und nur nach Rückfrage', async () => {
    const { wrapper, api, workflow } = await openDetails('02')
    saves(api)
    expect(closeButton(wrapper).attributes('aria-disabled')).toBe('true')
    expect(wrapper.get('#ticket-close-refusal').text()).toBeTruthy()
    // Gesperrt bleibt der Knopf fokussierbar; ein Klick fragt nichts.
    await closeButton(wrapper).trigger('click')
    expect(wrapper.find('dialog').exists()).toBe(false)
    await wrapper.get('.criteria li:nth-child(1) input').setValue(true)
    await flushPromises()
    expect(closeButton(wrapper).attributes('aria-disabled')).toBe('true')
    await wrapper.get('.criteria li:nth-child(2) input').setValue(true)
    await flushPromises()
    expect(closeButton(wrapper).attributes('aria-disabled')).toBeUndefined()
    expect(wrapper.find('#ticket-close-refusal').exists()).toBe(false)

    await closeButton(wrapper).trigger('click')
    expect(wrapper.get('dialog h1').text()).toBe('#02 schließen?')
    await wrapper.get('dialog form').trigger('submit')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({ path: path('02'), hash: 'h02', change: { kind: 'resolve' } })
    expect(wrapper.find('dialog').exists()).toBe(false)
    // Geschlossen: keine Spalte zur Wahl, nur lesen, „Wieder öffnen“.
    expect(wrapper.find('#ticket-column').exists()).toBe(false)
    expect(wrapper.get('.read-only').text()).toContain('Nur lesen')
    expect(workflow.ticket!.status).toBe('resolved')

    await button(wrapper, 'Wieder öffnen')!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({ path: path('02'), hash: 'h02', change: { kind: 'reopen' } })
    expect(select(wrapper).value).toBe('ready')
  })

  it('„Wieder öffnen“ nennt den Status vor dem Schließen', async () => {
    const tickets = standardTickets().map((one) =>
      one.number === '01' ? { ...one, resolvedFrom: 'ready-for-agent' } : one
    )
    const { wrapper } = await openDetails('01', { tickets })
    expect(button(wrapper, 'Wieder öffnen')!.attributes('title')).toContain('ready-for-agent')
    expect(closeButton(wrapper)).toBeUndefined()
  })

  it('ein ungeklärtes Ticket bietet keine Spalte: Sie folgt dem Status', async () => {
    const { wrapper } = await openDetails('03')
    expect(wrapper.find('#ticket-column').exists()).toBe(false)
    const fields = wrapper.get('.fields').text()
    expect(fields).toContain('Klären')
    // Warum es keine Auswahl gibt, steht im Tooltip, nicht als Satz darunter.
    expect(wrapper.get('.fields .value').attributes('title')).toBe(
      'Folgt dem Status. Ändere den Status, um das Ticket zu verschieben.'
    )
    // Das Statuswort ist ein Menü, der Blocker fehlt als Ticket.
    expect(wrapper.get('button.status-toggle').text()).toContain('wartet auf Angaben')
    expect(wrapper.get('.blockers').text()).toContain('#09')
  })

  it('archiviert ein offenes Ticket erst nach Rückfrage; Esc lässt es', async () => {
    const { wrapper, api } = await openDetails('02')
    saves(api)
    await button(wrapper, 'Archivieren')!.trigger('click')
    expect(wrapper.get('dialog h1').text()).toBe('#02 archivieren?')
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    await flushPromises()
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(api.workflow.update).not.toHaveBeenCalled()

    await button(wrapper, 'Archivieren')!.trigger('click')
    await wrapper.get('dialog form').trigger('submit')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({ path: path('02'), hash: 'h02', change: { kind: 'archive' } })
    expect(wrapper.get('.fields').text()).toContain('Archiviert · vorher ready-for-agent')
    await button(wrapper, 'Wiederherstellen')!.trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({ path: path('02'), hash: 'h02', change: { kind: 'restore' } })
  })

  it('archiviert ein geschlossenes Ticket ohne Rückfrage', async () => {
    const { wrapper, api } = await openDetails('01')
    saves(api)
    await button(wrapper, 'Archivieren')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(api.workflow.update).toHaveBeenCalledWith({ path: path('01'), hash: 'h01', change: { kind: 'archive' } })
  })

  it('im eingestellten Feature: nur lesen, Archivieren geht', async () => {
    const { wrapper } = await openDetails('02', { features: [feature({ sunset: true })] })
    expect(wrapper.find('#ticket-column').exists()).toBe(false)
    expect(wrapper.find('button.status-toggle').exists()).toBe(false)
    expect(wrapper.find('.manual').exists()).toBe(false)
    expect(wrapper.findAll('.criteria input').every((box) => (box.element as HTMLInputElement).disabled)).toBe(true)
    expect(button(wrapper, 'Archivieren')!.attributes('disabled')).toBeUndefined()
    expect(wrapper.get('.read-only').text()).toContain('Nur lesen')
  })

  it('fügt ein Kriterium an und leert das Feld', async () => {
    const { wrapper, api } = await openDetails('02')
    api.workflow.update.mockImplementation(({ path: at }: { path: string }) =>
      Promise.resolve({ kind: 'saved', ticket: useWorkflowStateStore().tickets.find((one) => one.path === at)! })
    )
    await wrapper.get('#ticket-new-criterion').setValue('  c  ')
    await wrapper.get('form.manual').trigger('submit')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: path('02'),
      hash: 'h02',
      change: { kind: 'addCriterion', label: 'c' }
    })
    expect((wrapper.get('#ticket-new-criterion').element as HTMLInputElement).value).toBe('')
  })

  it('„Als Datei öffnen“ zeigt die Ticketdatei in der Vorschau, ohne den Hauptprozess zu fragen; Esc schließt die Details', async () => {
    const { wrapper, api, workflow } = await openDetails('02')
    const show = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue()
    expect(wrapper.find('.head-actions [aria-label^="Ticketdatei"]').exists()).toBe(false)
    await wrapper.get('button.open-file').trigger('click')
    expect(show).toHaveBeenCalledWith(path('02'))
    expect(api.workflow.openTicketFile).not.toHaveBeenCalled()
    await wrapper.get('aside').trigger('keydown', { key: 'Escape' })
    expect(workflow.ticketPath).toBeUndefined()
    expect(wrapper.find('aside').exists()).toBe(false)
  })

  it('eine Fassung aus einem Worktree nennt im Kopf „im Worktree <Name>“ wie die Karte (worktree-management/23)', async () => {
    const tickets = standardTickets().map((one) =>
      one.number === '02' ? { ...one, worktree: '/repo.worktrees/alpha' } : one
    )
    const { wrapper } = await openDetails('02', { tickets })
    const hint = wrapper.get('.head .in-worktree')
    expect(hint.get('.in-worktree-word').text()).toBe('im Worktree')
    expect(hint.get('.worktree-name').text()).toBe('alpha')
    expect(hint.attributes('title')).toContain('alpha')
  })

  it('ein Pfad außerhalb erscheint als Hinweis, nicht als Fehler', async () => {
    const { wrapper } = await openDetails('02')
    await wrapper
      .findAll('button')
      .find((one) => one.text().includes('Pfad eingeben'))!
      .trigger('click')
    await wrapper.get('#ticket-reference-path').setValue('../draussen.md')
    await wrapper.get('#ticket-reference-path').element.closest('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(wrapper.get('.ticket-notice.hint').text()).toContain('nicht in diesem Ordner')
    expect(wrapper.get('.ticket-notice.hint').attributes('role')).toBe('status')
    expect(wrapper.find('.ticket-notice.error').exists()).toBe(false)
  })

  it('ein verschwundenes Ticket sagt es und lässt sich schließen', async () => {
    const { wrapper, workflow } = await openDetails('99')
    expect(wrapper.get('.head.gone').text()).toBeTruthy()
    await wrapper.get('button.close').trigger('click')
    expect(workflow.ticketPath).toBeUndefined()
  })

  it('zeigt Kommentare eingeklappt mit ihrer Zahl', async () => {
    const tickets = standardTickets().map((one) => (one.number === '02' ? { ...one, comments: '- eins\n- zwei' } : one))
    const { wrapper } = await openDetails('02', { tickets })
    expect(wrapper.findAll('.comment-list li').map((li) => li.text())).toEqual(['eins', 'zwei'])
  })

  it('ein anderes Ticket öffnet sich mit dem Fokus auf seiner Überschrift (workflow-board/25)', async () => {
    const { wrapper } = await openDetails('02')
    useWorkflowNavigationStore().openTicket(path('03'))
    await flushPromises()
    expect(wrapper.get('h2').text()).toContain('#03')
    expect(document.activeElement).toBe(wrapper.get('h2').element)
  })

  it('eine verknüpfte Session öffnet sich per Klick; eine, die es nicht mehr gibt, steht mit ihrer ID da', async () => {
    const tickets = [ticket('02', { title: 'Zwei', sessions: sids('s1', 'alt-1') })]
    const { wrapper } = await openDetails('02', { tickets })
    useSessionsStore().sessions = [session({ id: 's1', status: 'free', location: 'background' })]
    await flushPromises()
    expect(wrapper.get('.sessions').text()).toContain('alt-1')
    expect(wrapper.findAll('.sessions button.session')).toHaveLength(1)
    const openSession = vi.spyOn(useTerminalsStore(), 'openSession').mockResolvedValue()
    await wrapper.get('.sessions button.session').trigger('click')
    expect(openSession).toHaveBeenCalledWith(expect.objectContaining({ id: sids('s1')[0] }))
  })
})

describe('TicketDetails: Schalter „Worktree“ neben dem Start (worktree-management/05)', () => {
  it('trägt den Namen des Worktrees des Tickets; umgelegt startet es ohne', async () => {
    const { wrapper } = await openDetails('02')
    const worktrees = useWorktreesStore()
    worktrees.support = 'git'
    worktrees.worktrees = [
      {
        path: '/repo.worktrees/alpha-02',
        branch: 'minimap/alpha/02-t',
        base: 'main',
        owner: { kind: 'ticket', feature: 'alpha', number: '02' },
        state: { kind: 'clean' },
        since: 1
      }
    ]
    await flushPromises()
    const toggle = wrapper.get('footer button.worktree-switch')
    // Mit dem Zustand des Worktrees wie im Reiter (worktree-management/20).
    expect(toggle.get('.switch-name').text()).toBe('alpha-02')
    expect(toggle.get('.switch-state').text()).toBe('· sauber')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect(toggle.attributes('aria-label')).toBe('Worktree alpha-02 · sauber')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-pressed')).toBe('false')
    expect(toggle.text()).toBe('Worktree')
  })
})

describe('TicketDetails: „Im Studio öffnen“ (design-studio/08)', () => {
  it('steht nur, wenn der Bereich des Tickets einen Prototyp hat, und öffnet ihn im Studio (16)', async () => {
    const { wrapper, api } = await openDetails('02')
    api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
    api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
    expect(button(wrapper, 'Im Studio öffnen')).toBeUndefined()
    const studio = useStudioStore()
    studio.snapshot = {
      revision: 2,
      problems: [],
      unset: [],
      prototypes: [
        {
          kind: 'editable',
          file: '.minimap/studio/prototypes/pr-01m9k00000000000aa.json',
          version: 'v',
          id: 'pr-01m9k00000000000aa',
          name: 'Liste',
          createdAt: '2026-12-12T09:00:00.000Z',
          source: { kind: 'file', path: '.scratch/alpha/prototype/liste/clickdummy.html' },
          openNotes: 0
        }
      ]
    }
    await flushPromises()
    await button(wrapper, 'Im Studio öffnen')!.trigger('click')
    await flushPromises()
    expect(studio.selected).toBe('pr-01m9k00000000000aa')
    expect(useBrowserTabsStore().active).toMatchObject({ prototypeId: 'pr-01m9k00000000000aa' })
    expect(useViewStore().page).toBe('studio')
  })

  it('richtet einen Clickdummy des Bereichs ein, der noch kein Prototyp ist', async () => {
    const { wrapper, api } = await openDetails('02')
    api.studio.create.mockResolvedValue({ ok: true })
    api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
    api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
    const studio = useStudioStore()
    const path = '.scratch/alpha/prototype/karte/clickdummy.html'
    studio.snapshot = { revision: 2, problems: [], prototypes: [], unset: [{ path, area: 'alpha', topic: 'karte' }] }
    await flushPromises()
    await button(wrapper, 'Im Studio öffnen')!.trigger('click')
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'karte', source: { kind: 'file', path } })
    )
    expect(studio.selected).toBe(api.studio.create.mock.calls[0]![0].id)
  })
})

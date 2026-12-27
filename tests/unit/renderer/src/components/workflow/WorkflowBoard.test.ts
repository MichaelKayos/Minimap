import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feature } from '@tests/unit/builders'
import type { FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import type { Ticket } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import WorkflowBoard from '@src/renderer/src/components/workflow/WorkflowBoard.vue'
import { openBoard, standardTickets, ticket } from './workflow-fixture'

const stubs = { TemplateSplitButton: { template: '<div class="split"><slot /></div>' } }
const archived = ticket('04', { title: 'Vier', status: 'archived', archivedFrom: 'ready-for-agent' })

const mountedBoards: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mountedBoards.splice(0)) wrapper.unmount()
})

async function mountBoard(options: Parameters<typeof openBoard>[0] = {}) {
  const mounted = mountWithApp(WorkflowBoard, { stubs, attach: true })
  mountedBoards.push(mounted.wrapper)
  const workflow = openBoard(options)
  await flushPromises()
  return { ...mounted, workflow }
}

/** Das Schreiben gelingt: Der Hauptprozess gibt das Ticket mit der Änderung zurück. */
function saves(api: FakeApi, workflow: ReturnType<typeof useWorkflowStateStore>): void {
  api.workflow.update.mockImplementation(({ path, change }) => {
    const before = workflow.tickets.find((one) => one.path === path)!
    const after: Ticket = change.kind === 'stage' ? { ...before, stage: change.stage } : before
    return Promise.resolve({ kind: 'saved', ticket: after })
  })
}

const cardsIn = (wrapper: VueWrapper, title: string): string[] =>
  wrapper
    .findAll('section.column')
    .find((column) => column.get('h2').text() === title)
    ?.findAll('.ticket-id')
    .map((id) => id.text()) ?? []
const resultCount = (wrapper: VueWrapper): string => wrapper.get('.result-count').text()

describe('WorkflowBoard', () => {
  it('zeigt Titel, Ordner, Zähler und die Karten in ihren Spalten', async () => {
    const { wrapper } = await mountBoard()
    expect(wrapper.get('h1').text()).toBe('Alpha')
    expect(wrapper.get('button.path').text()).toBe('.scratch/alpha/issues/')
    const summary = wrapper.get('.summary').text()
    expect(summary).toContain('2 offen')
    expect(summary).toContain('1 blockiert')
    expect(summary).toContain('1 geschlossen')
    expect(resultCount(wrapper)).toBe('3 von 3 Tickets')
    expect(cardsIn(wrapper, 'Bereit')).toEqual(['#02'])
    expect(cardsIn(wrapper, 'Klären')).toEqual(['#03'])
    expect(cardsIn(wrapper, 'Geschlossen')).toEqual(['#01'])
    // Der Blocker steht als eigenes Element hinter „Blockiert“.
    const blocked = wrapper
      .findAll('article.card')
      .find((card) => card.text().includes('#03'))!
      .get('.state.blocked')
    expect(blocked.text()).toMatch(/^Blockiert ·\s+#09$/)
    expect(blocked.find('.blocker.missing').text()).toBe('#09')
  })

  it('zeigt ein Ticket aus „Ohne Feature“ wie jedes andere (releases/09)', async () => {
    const id = 'alpha'
    const loose = ticket('01', { title: 'Lose Schraube', status: 'needs-triage' })
    const { wrapper } = await mountBoard({
      features: [feature({ id, title: 'Ohne Feature', withoutFeature: true })],
      tickets: [loose]
    })
    expect(wrapper.get('h1').text()).toBe('Ohne Feature')
    expect(cardsIn(wrapper, 'Eingang')).toEqual(['#01'])
    expect(wrapper.get('article.card').text()).toContain('Lose Schraube')
  })

  it('sucht und zählt die Treffer', async () => {
    const { wrapper } = await mountBoard()
    await wrapper.get('input[type="search"]').setValue('zwei')
    expect(resultCount(wrapper)).toBe('1 von 3 Tickets')
    expect(wrapper.findAll('.ticket-id').map((id) => id.text())).toEqual(['#02'])
    await wrapper.get('input[type="search"]').setValue('')
    expect(resultCount(wrapper)).toBe('3 von 3 Tickets')
  })

  it('„Nur offene“ blendet Geschlossene und ihre leere Spalte aus und merkt sich die Wahl', async () => {
    const { wrapper, api } = await mountBoard()
    const box = wrapper.get('label.toggle input')
    expect(wrapper.get('label.toggle').text()).toBe('Nur offene')
    await box.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'workflowOpenOnly', value: true })
    expect(resultCount(wrapper)).toBe('2 von 3 Tickets · 1 geschlossen ausgeblendet')
    expect(wrapper.findAll('section.column h2').map((h) => h.text())).not.toContain('Geschlossen')
    expect(wrapper.findAll('.ticket-id').map((id) => id.text())).not.toContain('#01')
    await box.setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'workflowOpenOnly', value: false })
    expect(resultCount(wrapper)).toBe('3 von 3 Tickets')
  })

  it('ohne Treffer: Hinweis und „Filter zurücksetzen“', async () => {
    const { wrapper } = await mountBoard()
    await wrapper.get('input[type="search"]').setValue('xyz')
    expect(wrapper.get('.no-match').text()).toContain('Filter zurücksetzen')
    await wrapper.get('.no-match button.reset').trigger('click')
    expect(useWorkflowNavigationStore().query).toBe('')
    expect(wrapper.find('.no-match').exists()).toBe(false)
  })

  it('wechselt zwischen Board und Liste; die Liste folgt den Spalten', async () => {
    const { wrapper, api } = await mountBoard()
    const layout = wrapper.findAll('.layout button')
    expect(layout.map((button) => [button.text(), button.attributes('aria-pressed')])).toEqual([
      ['Board', 'true'],
      ['Liste', 'false']
    ])
    await layout[1]!.trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'workflowLayout', value: 'list' })
    expect(wrapper.find('.columns').exists()).toBe(false)
    const rows = wrapper.findAll('.ticket-list tbody tr').map((row) => {
      const select = row.find('select.column-select')
      const name = select.exists()
        ? (select.element as HTMLSelectElement).selectedOptions[0]!.textContent
        : row.get('.column-name').text()
      return `${row.get('.ticket-id').text()} ${name!.trim()}`
    })
    expect(rows).toEqual(['#03 Klären', '#02 Bereit', '#01 Geschlossen'])
    await wrapper.findAll('.layout button')[0]!.trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'workflowLayout', value: 'board' })
    expect(wrapper.find('.columns').exists()).toBe(true)
  })

  it('verschiebt aus der Liste und stellt die Auswahl zurück, wenn das Schreiben scheitert', async () => {
    const { wrapper, api } = await mountBoard()
    api.workflow.update.mockResolvedValue({
      kind: 'failed',
      reason: 'denied',
      entry: '.scratch/alpha/issues/02-t.md'
    } as never)
    useWorkflowNavigationStore().setLayout('list')
    await flushPromises()
    const select = wrapper.get('select[aria-label="Spalte von #02"]')
    await select.setValue('build')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenCalledWith({
      path: '.scratch/alpha/issues/02-t.md',
      hash: 'h02',
      change: { kind: 'stage', stage: 'build' }
    })
    expect((select.element as HTMLSelectElement).value).toBe('ready')
  })

  it('zeigt mit Archivierten „Archiv zeigen“, dann eine eigene Spalte', async () => {
    const { wrapper } = await mountBoard({ tickets: [...standardTickets(), archived] })
    expect(wrapper.get('.summary').text()).toContain('1 archiviert')
    expect(wrapper.find('section.column.archive').exists()).toBe(false)
    const toggle = wrapper.findAll('label.toggle').find((label) => label.text() === 'Archiv zeigen')!
    await toggle.get('input').setValue(true)
    expect(wrapper.get('section.column.archive h2').text()).toBe('Archiv')
    expect(
      wrapper
        .get('section.column.archive')
        .findAll('.ticket-id')
        .map((id) => id.text())
    ).toEqual(['#04'])
    // Die Archiv-Spalte hat keine Erklärung und nimmt nichts an.
    expect(wrapper.get('section.column.archive').find('button.info').exists()).toBe(false)
    useWorkflowNavigationStore().setLayout('list')
    await flushPromises()
    expect(wrapper.get('.ticket-list tbody tr:last-child .column-name').text()).toBe('Archiv')
    expect(wrapper.get('.ticket-list tbody tr:last-child .ticket-id').text()).toBe('#04')
  })

  it('schiebt eine Karte mit Alt+→ und bietet „Rückgängig“ an', async () => {
    const { wrapper, api, workflow } = await mountBoard()
    saves(api, workflow)
    await wrapper.get('.card-title[data-path$="02-t.md"]').trigger('keydown', { key: 'ArrowRight', altKey: true })
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({
      path: '.scratch/alpha/issues/02-t.md',
      hash: 'h02',
      change: { kind: 'stage', stage: 'build' }
    })
    expect(cardsIn(wrapper, 'Bauen')).toEqual(['#02'])
    const notice = wrapper.get('.board-notice.result')
    expect(notice.get('.notice-text').text()).toBe('#02 ist jetzt in „Bauen“.')
    await notice.get('button.notice-action').trigger('click')
    await flushPromises()
    expect(api.workflow.update).toHaveBeenLastCalledWith({
      path: '.scratch/alpha/issues/02-t.md',
      hash: 'h02',
      change: { kind: 'stage', stage: 'ready' }
    })
    expect(cardsIn(wrapper, 'Bereit')).toEqual(['#02'])
    expect(wrapper.get('.board-notice.result .notice-text').text()).toBe('#02 ist wieder in „Bereit“.')
  })

  it('hält ein ungeklärtes Ticket mit Grund in seiner Spalte und schreibt nichts', async () => {
    const { wrapper, api } = await mountBoard()
    await wrapper.get('.card-title[data-path$="03-t.md"]').trigger('keydown', { key: 'ArrowRight', altKey: true })
    await flushPromises()
    expect(api.workflow.update).not.toHaveBeenCalled()
    expect(wrapper.get('.board-notice.result').text()).toContain('#03: Erst triagieren')
    expect(cardsIn(wrapper, 'Klären')).toEqual(['#03'])
  })

  it('stellt ein ungeklärtes Ticket in „Klären“, auch wenn `stage` noch „Bauen“ nennt; mit neuem Status folgt es', async () => {
    const five = ticket('05', { title: 'Fünf', status: 'needs-info', stage: 'build' })
    const { wrapper, workflow } = await mountBoard({ tickets: [...standardTickets(), five] })
    expect(cardsIn(wrapper, 'Klären')).toEqual(['#03', '#05'])
    expect(cardsIn(wrapper, 'Bauen')).toEqual([])
    workflow.snapshot = {
      ...workflow.snapshot!,
      tickets: [...standardTickets(), { ...five, status: 'ready-for-human', stage: '' }]
    }
    await flushPromises()
    expect(cardsIn(wrapper, 'Nachprüfen')).toEqual(['#05'])
  })

  it('öffnet ein Ticket per Klick auf den Titel und markiert es', async () => {
    const { wrapper, workflow } = await mountBoard()
    await wrapper.get('.card-title[data-path$="02-t.md"]').trigger('click')
    expect(workflow.ticketPath).toBe('.scratch/alpha/issues/02-t.md')
    expect(wrapper.get('.card-title[data-path$="02-t.md"]').attributes('aria-current')).toBe('true')
    expect(wrapper.get('article.card.selected .ticket-id').text()).toBe('#02')
  })

  it('in der Liste: geschlossene Zeilen nennen ihre Spalte als Text, ein Klick öffnet und markiert, „Nur offene“ wirkt', async () => {
    const { wrapper, workflow } = await mountBoard()
    useWorkflowNavigationStore().setLayout('list')
    await flushPromises()
    const closed = wrapper.findAll('.ticket-list tbody tr').find((row) => row.get('.ticket-id').text() === '#01')!
    expect(closed.find('select').exists()).toBe(false)
    expect(closed.get('.column-name').text()).toBe('Geschlossen')
    await wrapper.get('.ticket-list .card-title[data-path$="02-t.md"]').trigger('click')
    expect(workflow.ticketPath).toBe('.scratch/alpha/issues/02-t.md')
    expect(wrapper.get('.ticket-list tr.selected .ticket-id').text()).toBe('#02')
    await wrapper.get('label.toggle input').setValue(true)
    expect(wrapper.findAll('.ticket-list tbody .ticket-id').map((id) => id.text())).toEqual(['#03', '#02'])
  })

  it('der Filter „Nur offene“ folgt per Tab auf die Suche und ist ein echtes Kästchen; ohne Archivierte kein „Archiv zeigen“', async () => {
    const { wrapper } = await mountBoard()
    // Tab und Leertaste übernimmt der Browser: Es zählt die Reihenfolge der Bedienelemente und ihre Art.
    const controls = wrapper.findAll('.filters input, .filters button').map((one) => one.attributes('type'))
    expect(controls.slice(0, 2)).toEqual(['search', 'checkbox'])
    expect(wrapper.get('.filters input[type="checkbox"]').attributes('tabindex')).toBeUndefined()
    // Ohne Archivierte gibt es kein „Archiv zeigen“.
    expect(wrapper.findAll('label.toggle').map((label) => label.text())).toEqual(['Nur offene'])
  })

  it('erklärt eine Spalte auf Klick im Kopf', async () => {
    const { wrapper } = await mountBoard()
    const info = wrapper.get('button[aria-label*="Eingang"]')
    expect(info.attributes('aria-expanded')).toBe('false')
    await info.trigger('click')
    expect(wrapper.get('#column-info-inbox').text()).toContain('ungeklärt (needs-triage)')
    expect(info.attributes('aria-expanded')).toBe('true')
  })

  it('ein eingestelltes Feature: kein Anlegen, Hinweis mit Grund und „Wiederbeleben“', async () => {
    const tickets = standardTickets().map((one) =>
      one.number === '02' ? { ...one, status: 'wontfix', sunsetFrom: 'ready-for-agent' } : one
    )
    const { wrapper, api } = await mountBoard({
      tickets,
      features: [feature({ sunset: true, sunsetReason: 'Ersetzt durch Beta' })]
    })
    api.workflow.sunsetFeature.mockResolvedValue({ kind: 'saved', tickets: 1 } as never)
    expect(wrapper.find('.new-split').exists()).toBe(false)
    expect(wrapper.find('button.new-session').exists()).toBe(false)
    expect(wrapper.get('.board-notice.sunset').text()).toContain('Ersetzt durch Beta')
    const restore = wrapper.get('.sunset-actions label.check')
    expect(restore.text()).toContain('1 Ticket')
    expect((restore.get('input').element as HTMLInputElement).checked).toBe(true)
    // Karten lassen sich nicht ziehen.
    expect(wrapper.findAll('article.card').every((card) => card.attributes('draggable') === 'false')).toBe(true)
    await wrapper.get('.sunset-actions button').trigger('click')
    await flushPromises()
    expect(api.workflow.sunsetFeature).toHaveBeenCalledWith({
      feature: 'alpha',
      reason: undefined,
      restoreTickets: true
    })
  })

  it('zeigt den Fehler beim Wiederbeleben im Hinweis', async () => {
    const { wrapper, api } = await mountBoard({ features: [feature({ sunset: true })] })
    api.workflow.sunsetFeature.mockResolvedValue({
      kind: 'failed',
      reason: 'denied',
      entry: '.scratch/alpha/spec.md',
      tickets: 0
    } as never)
    await wrapper.get('.sunset-actions button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.sunset-error').attributes('role')).toBe('alert')
    expect(wrapper.get('.sunset-error').text()).toContain('Dafür fehlen die Rechte.')
  })

  it('ohne Tickets: kein Filter, dafür der Weg zum ersten Ticket', async () => {
    const { wrapper } = await mountBoard({ tickets: [] })
    expect(wrapper.find('.filters').exists()).toBe(false)
    expect(wrapper.get('.board-empty .empty-hint').text()).toContain('Eingang')
    await wrapper.get('.board-empty button').trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-ticket').toBe(true)
  })

  it('„Neues Ticket“ und „Neuer Bug“ öffnen ihre Dialoge, der Stift „Feature bearbeiten“', async () => {
    const { wrapper } = await mountBoard()
    await wrapper.get('.new-split .main').trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-ticket').toBe(true)
    // Ein Dialog sperrt den nächsten; im Test schließt ihn niemand.
    useWorkflowDialogsStore().close()
    await wrapper.get('.new-split .more').trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-bug').toBe(true)
    useWorkflowDialogsStore().close()
    await wrapper.get('button[aria-label="Feature bearbeiten"]').trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'edit-feature').toBe(true)
  })

  it('in der Inbox-Spalte legt „Neues Ticket“ ein Ticket an, in keiner anderen', async () => {
    const { wrapper, workflow } = await mountBoard()
    const buttons = wrapper.findAll('section.column button.add-ticket')
    expect(buttons).toHaveLength(1)
    const column = wrapper.findAll('section.column').find((one) => one.find('button.add-ticket').exists())!
    expect(column.attributes('aria-labelledby')).toBe(`column-${workflow.inboxColumn}`)
    await buttons[0]!.trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-ticket').toBe(true)
  })

  it('N legt ein Ticket an, / springt in die Suche; nicht aus einem Feld heraus', async () => {
    const { wrapper } = await mountBoard()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
    wrapper
      .get('input[type="search"]')
      .element.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }))
    expect(useWorkflowDialogsStore().current?.kind === 'new-ticket').toBe(false)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }))
    expect(useWorkflowDialogsStore().current?.kind === 'new-ticket').toBe(true)
  })

  it('Strg+F springt in die Suche, auch aus einem anderen Feld heraus (suche/07, Q13)', async () => {
    const { wrapper, api } = await mountBoard()
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    const mac = api.host.id === 'darwin'
    const event = new KeyboardEvent('keydown', {
      key: 'f',
      ctrlKey: !mac,
      metaKey: mac,
      bubbles: true,
      cancelable: true
    })
    field.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
    field.remove()
  })

  it('„Neue Session“ startet die Vorlage des Boards, Alt+Klick mit Optionen', async () => {
    const { wrapper } = await mountBoard()
    const start = vi.spyOn(useWorkflowBoardStore(), 'startBoardSession').mockResolvedValue()
    const button = wrapper.get('button.new-session')
    expect(button.text()).toBe(useWorkflowTemplatesStore().defaultTemplate('feature-session')!.name)
    await button.trigger('click')
    expect(start).toHaveBeenLastCalledWith('alpha', undefined)
    await button.trigger('click', { altKey: true })
    expect(start).toHaveBeenLastCalledWith('alpha', useWorkflowTemplatesStore().optionsChoice('feature-session'))
    expect(start.mock.lastCall![1]).toMatchObject({ withOptions: true })
  })

  it('ein verschwundenes Feature sagt es', async () => {
    const { wrapper, workflow } = await mountBoard()
    workflow.featureId = 'weg'
    await flushPromises()
    expect(wrapper.find('.columns').exists()).toBe(false)
    expect(wrapper.get('p.board-notice').text()).toBeTruthy()
  })
})

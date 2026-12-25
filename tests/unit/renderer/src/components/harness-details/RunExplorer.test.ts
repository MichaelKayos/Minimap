import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { harnessDetails } from '@src/shared/contract/harness-details'
import { terminalTurns } from '@src/shared/harness/turns'
import HarnessPage from '@src/renderer/src/components/harness-details/HarnessPage.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import SessionSummary from '@src/renderer/src/components/harness-details/SessionSummary.vue'
async function setup() {
  const api = createFakeApi()
  const rows = terminalTurns('session', 'demo', [
    { kind: 'message', role: 'user', text: 'Sensitive A' },
    { kind: 'message', role: 'user', text: 'Sensitive B' }
  ])
  const step = { kind: 'tool' as const, name: 'private', output: 'secret', duration: 400, at: 200, state: 'failed' }
  const change = {
    path: 'private.ts',
    verified: true,
    patch: '- old\n+ new',
    clipped: false,
    added: 1,
    removed: 1,
    sequence: 2
  }
  api.answer(harnessDetails.turns, ({ key }) => {
    const row = rows.find((item) => item.key === key) ?? rows[0]!
    return {
      rows,
      detail: {
        ...row,
        at: 100,
        firstOutput: 155,
        endedAt: 2000,
        tools: 2,
        costUSD: 1.75,
        changes: [change],
        steps: [step, { ...step, state: 'completed', at: 900 }]
      },
      more: false
    }
  })
  const { wrapper } = mountWithApp(HarnessPage, { api, language: 'en' })
  await flushPromises()
  const button = (name: string) => wrapper.findAll('button').find((b) => b.text().trim() === name)!
  return { api, wrapper, button }
}
it('liest Seiten ohne Inhalt bis zur ersten Eingabe für die Sessionauswertung', async () => {
  const api = createFakeApi()
  const history = Array.from({ length: 105 }, () => ({
    kind: 'message' as const,
    role: 'user' as const,
    text: 'Frage'
  }))
  api.answer(harnessDetails.turns, ({ through, rowsOnly }) => {
    expect(rowsOnly).toBe(true)
    const rows = terminalTurns('s', 'demo', history, through)
    return { rows, detail: null, more: rows.at(-1)!.ordinal > 1 }
  })
  const { wrapper } = mountWithApp(SessionSummary, { api, language: 'en', props: { session: 's' } })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('105')
  wrapper.unmount()
})
it('öffnet die verbundene PR ohne Schreibauftrag', async () => {
  const { wrapper, button } = await setup()
  useWorkContextsStore().loaded = true
  usePullRequestsStore().snapshot = {
    revision: 1,
    login: null,
    syncedAt: null,
    invalid: 0,
    items: [
      {
        id: 'linked',
        local: true,
        title: 'Karte',
        description: '',
        assignees: [],
        stage: null,
        worktree: null,
        base: 'main',
        branch: 'topic',
        contextId: null,
        platform: null,
        closed: false,
        merged: false,
        blockers: [],
        tickets: ['ticket.md'],
        notes: [],
        sessions: ['session'],
        favorite: false,
        approval: null
      }
    ]
  }
  const open = vi.spyOn(useViewStore(), 'navigatePluginPage').mockResolvedValue(true)
  await button('Changes').trigger('click')
  await button('Find commits and pull requests').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('ticket.md')
  await wrapper.get('.graph button').trigger('click')
  await flushPromises()
  expect(open).toHaveBeenCalledWith('githubControlCenter')
  wrapper.unmount()
})
it('hält die Diffs verdeckt, vergleicht zwei Stände und zeigt Trends und Systeme', async () => {
  const { wrapper, button } = await setup()
  expect(wrapper.text()).toContain('Time to first output')
  await button('Changes').trigger('click')
  expect(wrapper.text()).not.toContain('private.ts')
  await button('Reveal text and file paths').trigger('click')
  expect(wrapper.text()).toContain('Verified diff')
  expect(wrapper.text()).toContain('+ new')
  expect(wrapper.get('pre .remove').text()).toBe('- old')
  expect(wrapper.get('pre .add').text()).toBe('+ new')
  await button('Compare').trigger('click')
  await button('Set baseline').trigger('click')
  await wrapper.findAll('.rows button')[1]!.trigger('click')
  await flushPromises()
  expect(wrapper.get('table').text()).toContain('Turn 2')
  await button('Reveal text and file paths').trigger('click')
  expect(wrapper.text()).toContain('Sensitive A')
  expect(wrapper.text()).toContain('Sensitive B')
  await button('Costs').trigger('click')
  expect(wrapper.text()).toContain('1.75')
  await button('System map').trigger('click')
  expect(wrapper.get('.nodes').text()).toContain('Tool')
  await wrapper.get('.nodes button').trigger('click')
  expect(wrapper.text()).toContain('Show all steps')
  await button('Show all steps').trigger('click')
  expect(wrapper.get('.axis').text()).toContain('ms')
  await button('Trends').trigger('click')
  expect(wrapper.text()).toContain('Average duration')
  wrapper.unmount()
})
it('zeichnet nur freigegebene Kennzahlen und übergibt der Zwischenablage ausschließlich PNG-Pixel', async () => {
  const { api, wrapper, button } = await setup()
  const fillText = vi.fn()
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement
  ) {
    return { canvas: this, fillText, fillRect: vi.fn() } as never
  })
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const encode = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback) => callback(new Blob([bytes], { type: 'image/png' })))
  try {
    vi.mocked(api.clipboard.writeImage).mockResolvedValue({ ok: true })
    await button('Report').trigger('click')
    await flushPromises()
    const words = fillText.mock.calls.map((call) => call[0]).join(' ')
    expect(words).toContain('Run report')
    expect(words).not.toMatch(/Sensitive|private|secret|session|demo/)
    await button('Copy image').trigger('click')
    await flushPromises()
    expect(encode).toHaveBeenCalledWith(expect.any(Function), 'image/png')
    expect(api.clipboard.writeImage).toHaveBeenCalledWith(bytes)
  } finally {
    context.mockRestore()
    encode.mockRestore()
    wrapper.unmount()
  }
})
it('exportiert nur freigegebene Kennzahlen ohne Pfade, Texte und IDs', async () => {
  const { api, wrapper, button } = await setup()
  await button('Report').trigger('click')
  const text = wrapper.get('pre').text()
  expect(text).toContain('Run report')
  expect(text).not.toMatch(/Sensitive|private|secret|session|demo/)
  await button('Copy Markdown').trigger('click')
  expect(vi.mocked(api.clipboard.writeText)).toHaveBeenCalledWith(text)
  wrapper.unmount()
})

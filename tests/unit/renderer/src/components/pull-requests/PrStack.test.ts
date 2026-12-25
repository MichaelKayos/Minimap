/** Der Stapel dieses Rechners unter den Autopiloten (workflows/90). */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import PrStack from '@src/renderer/src/components/pull-requests/PrStack.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useWorkflowAutopilotsStore } from '@src/renderer/src/stores/workflow-autopilots'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { costs } from '@src/shared/contract/costs'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { workflow } from '@src/shared/contract/workflow'
import type { ClaimStand } from '@src/shared/pull-request-claim'
import type { PrWatchState } from '@src/shared/pull-request-watch'
import type { StackView, StackWork } from '@src/shared/workflows/autopilots/stack-view'
import { commitOf } from '@tests/fakes/watched-pulls'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const at = Date.now() - 5 * 60_000
const work = (pull: number, state: StackWork['state'], more: Partial<StackWork> = {}): StackWork => ({
  ...{ key: `org/demo#${pull}`, folder: 'demo', own: true, pull, state, autopilot: 'Umsetzen', fastlane: false, at },
  ...more
})
const claim = (number: number, machine: string | null, own = false) => ({
  ...{ key: `org/demo#${number}`, number, tag: commitOf('b'), machine, own, since: at }
})
const stand = (more: Partial<ClaimStand> = {}): ClaimStand => ({
  ...{ folder: 'demo', own: true, repository: 'org/demo', claims: [], fastlane: [] },
  ...more
})
const lane = { key: 'org/demo#352', folder: 'demo', own: true, pull: 352 }

interface World {
  works?: StackWork[]
  lane?: StackView['lane']
  stands?: ClaimStand[]
  github?: PrWatchState
  sure?: boolean
}

async function show({ works = [], stands = [stand()], sure = true, ...world }: World = {}) {
  const api = createFakeApi()
  api.answer(pullRequests.claims, () => stands)
  api.answer(costs.machineLabel, () => ({ label: 'DESKTOP-B' }))
  const { wrapper } = mountWithApp(PrStack, { api, attach: true })
  useWorkflowRunsStore().stack = { works, haltedTickets: [], ...(world.lane && { lane: world.lane }) }
  const { github } = world
  if (github) vi.spyOn(useWorkflowAutopilotsStore(), 'github', 'get').mockReturnValue(github)
  const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(sure)
  await flushPromises()
  const line = (pull: number) => wrapper.get(`[data-stack="org/demo#${pull}"]`)
  return { api, wrapper, confirm, line, words: () => wrapper.findAll('ol .status-word').map((one) => one.text()) }
}

describe('Zeilen', () => {
  it('Reihenfolge, Zustand als Wort und Fastlane; Farbe nur, wo etwas läuft oder dich braucht', async () => {
    const works = [work(341, 'halted'), work(338, 'needs-you', { step: 'Befund bestätigen' }), work(352, 'running')]
    const { wrapper, line, words } = await show({ works, lane, stands: [stand({ fastlane: ['org/demo#352'] })] })
    expect(wrapper.findAll('ol .title').map((one) => one.text())).toEqual(['PR 352', 'PR 341', 'PR 338'])
    expect(words()).toEqual(['läuft', 'angehalten', 'braucht dich'])
    expect(line(341).text()).toContain('bis PR 352 fertig ist')
    expect(line(338).text()).toContain('Befund bestätigen')
    expect(wrapper.findAll('[role=switch]').map((one) => one.attributes('aria-checked'))).toEqual([
      'true',
      'false',
      'false'
    ])
    expect(wrapper.findAll('ol .status-dot')).toHaveLength(2)
  })

  it('ein eigener Anspruch ohne Lauf wartet und nennt den letzten', async () => {
    const stands = [stand({ claims: [claim(1, 'DESKTOP-B', true)] })]
    const { line } = await show({ works: [work(1, 'finished')], stands })
    expect(line(1).get('.status-word').text()).toBe('wartet')
    expect(line(1).text()).toMatch(/Umsetzen.*vor 5 Min\. fertig/)
  })

  it('Zeilen anderer Ordner nennen ihn und sind nur zu lesen', async () => {
    const other = { folder: 'andere-app', own: false }
    const works = [work(1, 'running', other)]
    const stands = [stand({ ...other, claims: [claim(1, 'DESKTOP-B', true), claim(2, 'Zuhause')] })]
    const { wrapper, line } = await show({ works, stands })
    expect(line(1).text()).toContain('andere-app')
    expect(wrapper.get('[data-claim]').text()).toContain('andere-app')
    expect(wrapper.findAll('.row button')).toHaveLength(0)
  })
})

describe('Ohne Zeilen', () => {
  const on = { on: true, at: 1 }
  it.each<[string, World]>([
    ['Leer', { github: on }],
    ['Wird gelesen …', { github: { on: true, at: null }, stands: [stand({ repository: undefined })] }],
    ['GitHub · offline', { github: { ...on, reason: 'offline' } }],
    ['GitHub · nicht angemeldet', { github: { ...on, reason: 'signed-out' } }],
    ['GitHub · Anfragegrenze erreicht', { github: { ...on, reason: 'rate-limit' } }]
  ])('steht „%s“', async (word, world) => {
    const { wrapper } = await show(world)
    expect(wrapper.get('.empty').text()).toBe(word)
  })

  it('fehlt der Abschnitt, solange nichts auf Pull Requests hört', async () => {
    const { wrapper } = await show({ stands: [] })
    expect(wrapper.find('section').exists()).toBe(false)
  })
})

describe('Freigeben', () => {
  const own = (number: number) => claim(number, 'DESKTOP-B', true)
  const plain = 'Danach kann ihn jeder Rechner nehmen.'

  it.each([
    ['running', 'Ein Lauf auf diesem Rechner ist noch nicht fertig. ' + plain],
    ['halted', 'Ein Lauf auf diesem Rechner ist noch nicht fertig. ' + plain],
    ['needs-you', 'Ein Lauf auf diesem Rechner ist noch nicht fertig. ' + plain],
    ['waiting', plain],
    ['finished', plain]
  ] as const)('fragt beim eigenen Anspruch nach dem Stand der Arbeit: %s', async (state, body) => {
    const { wrapper, confirm } = await show({
      works: [work(1, state)],
      stands: [stand({ claims: [own(1)] })],
      sure: false
    })
    await wrapper.get('[aria-label="PR 1 freigeben"]').trigger('click')
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ body }))
  })

  it('gibt den Fokus danach der nächsten Zeile, zuletzt der Überschrift', async () => {
    const { api, wrapper } = await show({ github: { on: true, at: 1 }, stands: [stand({ claims: [own(1), own(2)] })] })
    api.answer(pullRequests.releaseClaim, () => ({ value: null }))
    const focused = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.id
    async function press(pull: number) {
      const button = wrapper.get(`[aria-label="PR ${pull} freigeben"]`)
      ;(button.element as HTMLElement).focus()
      await button.trigger('click')
      await flushPromises()
    }
    await press(1)
    expect(focused()).toBe('Fastlane PR 2')
    await press(2)
    expect(focused()).toBe('pr-stack-title')
  })

  it('behält den Fokus, wenn es nicht ging', async () => {
    const { api, wrapper } = await show({ stands: [stand({ claims: [own(1), own(2)] })] })
    api.answer(pullRequests.releaseClaim, () => ({ reason: 'offline' }))
    const button = wrapper.get('[aria-label="PR 1 freigeben"]')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(button.element)
  })

  const stands = [stand({ claims: [claim(344, 'Buildserver Keller'), claim(329, null)] })]

  it('nennt den anderen Rechner und gibt erst nach der Rückfrage genau den gezeigten Anspruch frei', async () => {
    const no = await show({ stands, sure: false })
    const release = vi.fn(() => ({ value: null }))
    no.api.answer(pullRequests.releaseClaim, release)
    const rows = no.wrapper.findAll('[data-claim]')
    expect(rows.map((one) => one.get('.status-word').text())).toEqual(['Buildserver Keller', 'unbekannter Rechner'])
    await no.wrapper.get('[aria-label="PR 344 freigeben"]').trigger('click')
    await flushPromises()
    expect(no.confirm).toHaveBeenCalledWith({
      title: 'PR 344 freigeben?',
      body: '„Buildserver Keller“ arbeitet vielleicht noch daran. Danach kann ihn jeder Rechner nehmen.',
      action: 'Freigeben',
      preferCancel: true
    })
    expect(release).not.toHaveBeenCalled()
    no.confirm.mockResolvedValue(true)
    await no.wrapper.get('[aria-label="PR 344 freigeben"]').trigger('click')
    await flushPromises()
    expect(release.mock.calls[0]).toEqual([{ repository: 'org/demo', number: 344, tag: commitOf('b') }])
    no.api.emit('pullRequests.claimsChanged', [stand()])
    await flushPromises()
    expect(no.wrapper.find('[data-claim]').exists()).toBe(false)
  })

  it('nennt den Grund, wenn der Anspruch inzwischen ein anderer ist', async () => {
    const { api, wrapper } = await show({ stands })
    api.answer(pullRequests.releaseClaim, () => ({ reason: 'stale' }))
    await wrapper.get('[aria-label="PR 344 freigeben"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('PR 344 · Der Anspruch hat sich geändert')
  })
})

describe('Fastlane', () => {
  it('lässt sich an einem Pull Request aufheben; bis GitHub antwortet, ist der Schalter gesperrt', async () => {
    const stands = [stand({ fastlane: ['org/demo#352'] })]
    const { api, wrapper } = await show({ works: [work(352, 'running')], stands })
    let answer: (reply: { reason: 'forbidden' }) => void = () => {}
    const set = vi.fn(() => new Promise<{ reason: 'forbidden' }>((done) => (answer = done)))
    api.answer(pullRequests.setFastlane, set)
    const control = wrapper.get('[role=switch]')
    expect(control.attributes('aria-label')).toBe('Fastlane PR 352')
    await control.trigger('click')
    expect(set.mock.calls[0]).toEqual([{ repository: 'org/demo', number: 352, on: false }])
    expect(control.attributes('disabled')).toBeDefined()
    answer({ reason: 'forbidden' })
    await flushPromises()
    expect(control.attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[role=alert]').text()).toBe('PR 352 · Berechtigung fehlt.')
  })

  it('steht nach dem Aufheben aus, sobald der neue Stand da ist', async () => {
    const { api, wrapper } = await show({
      works: [work(352, 'running')],
      stands: [stand({ fastlane: ['org/demo#352'] })]
    })
    api.answer(pullRequests.setFastlane, () => ({ value: null }))
    const control = wrapper.get('[role=switch]')
    expect(control.attributes('aria-checked')).toBe('true')
    await control.trigger('click')
    api.emit('pullRequests.claimsChanged', [stand({})])
    await flushPromises()
    expect(control.attributes('aria-checked')).toBe('false')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
  })

  it.each([true, false])('liest danach den gemerkten Stand der Seite nach, wenn es einen gibt: %s', async (loaded) => {
    const { api, wrapper } = await show({ works: [work(352, 'running')], stands: [stand({})] })
    const list = vi.fn(() => ({ reason: 'unavailable' as const }))
    api.answer(pullRequests.list, list)
    api.answer(pullRequests.setFastlane, () => ({ value: null }))
    const snapshot = { items: [], favoriteOrder: [], revision: 1, invalid: 0, syncedAt: null, login: null }
    usePullRequestsStore().snapshot = loaded ? snapshot : undefined
    await wrapper.get('[role=switch]').trigger('click')
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(loaded ? 1 : 0)
  })

  it('eines Features hebt der Schalter in seiner Datei auf', async () => {
    const feature = { key: '/a:.scratch/eilig', feature: '.scratch/eilig', pull: undefined, fastlane: true }
    const { api, wrapper } = await show({ works: [work(0, 'running', feature)] })
    const set = vi.fn(() => [])
    api.answer(workflow.setFeatureFastlane, set)
    expect(wrapper.get('ol .title').text()).toBe('eilig')
    await wrapper.get('[role=switch]').trigger('click')
    await flushPromises()
    expect(set.mock.calls[0]).toEqual([{ fastlane: false, features: ['eilig'] }])
  })
})

it('benennt diesen Rechner um', async () => {
  const { api, wrapper } = await show({ github: { on: true, at: 1 } })
  api.answer(costs.renameMachine, ({ label }) => ({ kind: 'saved', label }))
  await wrapper.get('[aria-label="Rechner umbenennen, jetzt „DESKTOP-B“"]').trigger('click')
  const dialog = wrapper.get('dialog')
  expect(dialog.get('h1').text()).toBe('Name dieses Rechners')
  expect(dialog.get('.caption').text()).toBe('Name')
  expect(dialog.text()).not.toContain('Momentaufnahme')
  await dialog.get('input').setValue('Büro')
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.find('dialog').exists()).toBe(false)
  expect(wrapper.get('.machine').text()).toBe('Büro')
})

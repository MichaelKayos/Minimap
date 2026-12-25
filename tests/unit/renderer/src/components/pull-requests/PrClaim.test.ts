/** Der Anspruch eines Rechners in der Übersicht eines Pull Requests (workflows/85), mit „Freigeben“. */
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import PrClaim from '@src/renderer/src/components/pull-requests/PrClaim.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PullClaim } from '@src/shared/pull-request-claim'
import type { PrPlatform } from '@src/shared/pr-platform'
import { commitOf } from '@tests/fakes/watched-pulls'
import { fakeApi } from '@tests/unit/api-module'

const github: PrPlatform = {
  kind: 'github',
  repository: 'org/demo',
  number: 12,
  url: 'https://github.com/org/demo/pull/12',
  head: 'abc',
  labels: [],
  draft: true,
  author: 'Ada'
}
const claimed: PullClaim = { number: 12, tag: commitOf('b'), machine: 'Zuhause', since: 1000, own: false }

type Read = { value: PullClaim | null } | { reason: 'offline' }

async function show(first: Read, sure = true, attachTo?: HTMLElement) {
  setActivePinia(createPinia())
  const world = { read: first }
  const api = fakeApi()
  const asked: unknown[] = []
  const released: unknown[] = []
  api.answer(pullRequests.claim, (input) => {
    asked.push(input)
    return world.read
  })
  api.answer(pullRequests.releaseClaim, (input) => {
    released.push(input)
    return { value: null }
  })
  const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(sure)
  const view = mount(PrClaim, { props: { github }, ...(attachTo && { attachTo }) })
  await flushPromises()
  const release = async () => {
    await view.get('button').trigger('click')
    await flushPromises()
  }
  return { api, world, view, asked, released, confirm, release }
}

describe('Anspruch in der Übersicht', () => {
  it('nennt den Rechner und seit wann; ein eigener steht als Wort dabei', async () => {
    const { view, world, asked } = await show({ value: claimed })
    expect(asked).toEqual([{ repository: 'org/demo', number: 12 }])
    expect(view.text()).toContain('Beansprucht von Zuhause')
    expect(view.text()).not.toContain('dieser Rechner')
    expect(view.find('time').exists()).toBe(true)
    world.read = { value: { ...claimed, number: 13, machine: 'Büro', own: true } }
    await view.setProps({ github: { ...github, number: 13 } })
    await flushPromises()
    expect(view.text()).toContain('Büro · dieser Rechner')
    view.unmount()
  })

  it('nennt einen unlesbaren Anspruch und lässt ihn freigeben', async () => {
    const { view } = await show({ value: { ...claimed, machine: null, since: null } })
    expect(view.text()).toContain('unbekannter Rechner')
    expect(view.get('button').text()).toBe('Freigeben')
    view.unmount()
  })

  it.each<Read>([{ value: null }, { reason: 'offline' }])('zeigt bei %j nichts', async (read) => {
    const { view } = await show(read)
    expect(view.text()).toBe('')
    view.unmount()
  })

  it('gibt erst nach der Rückfrage frei, und genau den gezeigten', async () => {
    const no = await show({ value: claimed }, false)
    await no.release()
    expect(no.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'PR 12 freigeben?',
        body: '„Zuhause“ arbeitet vielleicht noch daran. Danach kann ihn jeder Rechner nehmen.',
        action: 'Freigeben'
      })
    )
    expect(no.released).toEqual([])
    no.view.unmount()
    const yes = await show({ value: claimed })
    await yes.release()
    expect(yes.released).toEqual([{ repository: 'org/demo', number: 12, tag: claimed.tag }])
    expect(yes.view.text()).toBe('')
    yes.view.unmount()
  })

  it('gibt den Fokus nach dem Freigeben an die nächste Aktion der Übersicht', async () => {
    const section = document.createElement('section')
    section.innerHTML = '<button id="davor"></button><div></div><button id="danach"></button>'
    document.body.append(section)
    const { view, release } = await show({ value: claimed }, true, section.querySelector('div') ?? undefined)
    view.get('button').element.focus()
    await release()
    expect(document.activeElement?.id).toBe('danach')
    view.unmount()
    section.remove()
  })

  it('nennt beim eigenen Anspruch einen Lauf, der noch nicht fertig ist', async () => {
    const { confirm, release, view } = await show({ value: { ...claimed, own: true } }, false)
    await release()
    expect(confirm.mock.lastCall?.[0].body).toBe('Danach kann ihn jeder Rechner nehmen.')
    const at = { folder: 'demo', own: true, fastlane: false, at: 1 }
    useWorkflowRunsStore().stack = { works: [{ ...at, key: 'org/demo#12', state: 'running' }], haltedTickets: [] }
    await release()
    expect(confirm.mock.lastCall?.[0].body).toContain('Ein Lauf auf diesem Rechner ist noch nicht fertig.')
    view.unmount()
  })

  it('nennt den Grund auch, wenn die Anfrage selbst scheitert, und lädt ohne Antwort nichts', async () => {
    const { api, view, release } = await show({ value: claimed })
    api.answer(pullRequests.releaseClaim, () => Promise.reject(new Error('weg')))
    await release()
    expect(view.text()).toContain('nicht erreichbar')
    expect(view.get('button').attributes('disabled')).toBeUndefined()
    api.answer(pullRequests.claim, () => Promise.reject(new Error('weg')))
    await view.setProps({ github: { ...github, number: 13 } })
    await flushPromises()
    expect(view.text()).toBe('')
    view.unmount()
  })

  it('zeigt nach einem Wechsel des Anspruchs den neuen, bei fehlendem Recht den Grund', async () => {
    const { api, world, view, release } = await show({ value: claimed })
    api.answer(pullRequests.releaseClaim, () => ({ reason: 'stale' }))
    world.read = { value: { ...claimed, tag: commitOf('c'), machine: 'Labor' } }
    await release()
    expect(view.text()).toContain('Der Anspruch hat sich geändert')
    expect(view.text()).toContain('Labor')
    api.answer(pullRequests.releaseClaim, () => ({ reason: 'forbidden' }))
    await release()
    expect(view.text()).toContain('kein Schreibrecht')
    view.unmount()
  })
})

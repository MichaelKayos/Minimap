/** PRs verhalten sich gleich, egal von welcher Plattform (azure-devops/06): dieselben Erwartungen für beide. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import PrComposer from '@src/renderer/src/components/pull-requests/PrComposer.vue'
import PullRequestsPage from '@src/renderer/src/components/pull-requests/PullRequestsPage.vue'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrAction, PrInspection, PrReason, PrResult, PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import { deferred } from '@tests/support/deferred'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const HTML = '<img src=x onerror="alert(1)">'
const platforms = {
  github: { kind: 'github', repository: 'nordlicht/app' },
  'azure-devops': { kind: 'azure-devops', repository: 'nordlicht/App/app' }
} as const
const names = { github: 'GitHub', 'azure-devops': 'Azure DevOps' }
const inspected: PrInspection = {
  head,
  base,
  dirty: false,
  diff: '+neu',
  commits: ['abc CSV'],
  checks: [],
  checksPassed: true,
  comments: ['Alex · Bitte prüfen'],
  description: 'Der volle Text'
}

type Reply = PrResult<PrInspection>

async function page(kind: PrPlatform['kind'], snapshot: Partial<PrSnapshot> = {}, more: Partial<PullRequest> = {}) {
  const platform: PrPlatform = {
    ...platforms[kind],
    number: 12,
    url: '',
    draft: false,
    head,
    labels: ['stage:design'],
    author: 'Alex'
  }
  const pr: PullRequest = {
    id: 'eins',
    title: 'CSV',
    description: 'Kurz',
    stage: 'design',
    assignees: [],
    branch: 'feature/csv',
    base: 'main',
    worktree: null,
    contextId: null,
    platform,
    merged: false,
    closed: false,
    blockers: [],
    tickets: [],
    favorite: false,
    notes: [],
    approval: null,
    local: false,
    ...more
  }
  const mine = { ...pr, id: 'meiner', title: 'Meiner', platform: { ...platform, number: 13, author: 'Kim' } }
  const state: PrSnapshot = { items: [pr, mine], revision: 1, syncedAt: 5, invalid: 0, login: 'Kim', platform: kind }
  const current = { ...state, ...snapshot }
  const changes: PrAction[] = []
  const details = deferred<Reply>()
  const local = vi.fn((): Reply => ({ reason: 'no-diff' }))
  const online = vi.fn((): Reply | Promise<Reply> => details.promise)
  const fetchCommits = vi.fn((): PrResult<true> => ({ value: true }))
  const api = createFakeApi()
  api.answer(pullRequests.list, () => ({ value: current }))
  api.answer(pullRequests.inspect, (input) => (input.local ? local() : online()))
  api.answer(pullRequests.cancel, () => undefined)
  api.answer(pullRequests.fetchCommits, fetchCommits)
  api.answer(pullRequests.change, ({ action }) => {
    changes.push(action)
    return { value: current }
  })
  const { wrapper } = mountWithApp(PullRequestsPage, { api, language: 'de' })
  await flushPromises()
  const button = (label: string) => wrapper.findAll('button').find((one) => one.text() === label)
  const press = async (label: string) => {
    expect(button(label), label).toBeDefined()
    await button(label)!.trigger('click')
    await flushPromises()
  }
  const open = async () => press((kind === 'github' ? '#' : '!') + '12 CSV')
  const answer = async (reply: Reply) => {
    details.resolve(reply)
    await flushPromises()
  }
  return {
    wrapper,
    api,
    changes,
    local,
    online,
    fetchCommits,
    button,
    press,
    open,
    answer,
    store: usePullRequestsStore()
  }
}

describe.each(['github', 'azure-devops'] as const)('PRs auf %s', (kind) => {
  it('haben dieselben sechs Reiter und lokalen Aktionen', async () => {
    const { wrapper, changes, press, open, answer } = await page(kind)
    expect(wrapper.text()).toContain(names[kind] + ' abgleichen')
    await open()
    await answer({ value: inspected })
    const tabs = wrapper.findAll('nav button').map((tab) => tab.text())
    expect(tabs).toEqual(['Übersicht', 'Entwicklung', 'Änderungen', 'Diskussion', 'Review', 'Historie'])
    expect(wrapper.get('.description').text()).toBe('Der volle Text')
    await press('☆')
    await wrapper.get('.meta select').setValue('in-review')
    await flushPromises()
    expect(changes).toEqual([
      { kind: 'favorite', id: 'eins' },
      { kind: 'stage', id: 'eins', stage: 'in-review' }
    ])
    await press('Änderungen')
    expect(wrapper.text()).toContain('+neu')
    await press('Diskussion')
    expect(wrapper.text()).toContain('Kommentare auf ' + names[kind])
    expect(wrapper.text()).toContain('Alex · Bitte prüfen')
    await press('Review')
    await press('PR freigeben')
    expect(changes.at(-1)).toEqual({ kind: 'approve', id: 'eins', head, base })
  })
  it('nehmen Befunde auf und lassen sich vom Arbeitsstand lösen', async () => {
    const { wrapper, changes, press, open, answer } = await page(kind, {}, { contextId: 'alt' })
    await open()
    await answer({ value: inspected })
    await wrapper
      .findAll('select')
      .find((one) => one.find('option[value=alt]').exists())!
      .setValue('')
    await press('Zuordnen')
    expect(changes).toEqual([{ kind: 'assign', id: 'eins', contextId: null }])
    await press('Diskussion')
    await wrapper.get('form textarea[required]').setValue('Bitte umbenennen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(changes.at(-1)).toMatchObject({ kind: 'note', id: 'eins', head, text: 'Bitte umbenennen', resolved: false })
  })
  it('lassen sich mit denselben Knöpfen im Rang verschieben und nach Stufe filtern', async () => {
    const { wrapper, changes, press, store } = await page(kind)
    await wrapper
      .findAll('button')
      .find((one) => one.text() === '2')!
      .trigger('click')
    await press('Höher')
    expect(changes).toEqual([{ kind: 'rank', ids: ['meiner', 'eins'] }])
    store.stage = 'in-review'
    await flushPromises()
    expect(wrapper.findAll('.pr-title')).toHaveLength(0)
    store.stage = 'design'
    await flushPromises()
    expect(wrapper.findAll('.pr-title')).toHaveLength(2)
  })
  it('gehören dem angemeldeten Konto, wenn die Plattform das sagt, auch bei anderem Namen', async () => {
    const { wrapper, store } = await page(kind)
    const { items } = store.snapshot!
    const own = items.map((pr) => ({ ...pr, platform: { ...pr.platform!, own: pr.id === 'eins' } }))
    store.snapshot = { ...store.snapshot!, items: own }
    store.filter = 'mine'
    await flushPromises()
    expect(wrapper.findAll('.pr-title').map((title) => title.text().slice(1))).toEqual(['12 CSV'])
  })
  it('stehen unter „Meine“ und in der Suche nach Autor, Nummer und Repository', async () => {
    const { wrapper, store } = await page(kind)
    const shown = async () => {
      await flushPromises()
      return wrapper.findAll('.pr-title').map((title) => title.text().slice(1))
    }
    store.filter = 'mine'
    expect(await shown()).toEqual(['13 Meiner'])
    store.filter = 'all'
    for (const [query, found] of [
      ['alex', ['12 CSV']],
      [kind === 'github' ? '#13' : '!13', ['13 Meiner']],
      [platforms[kind].repository, ['12 CSV', '13 Meiner']],
      ['nirgends', []]
    ] as const) {
      store.query = query
      expect(await shown()).toEqual(found)
    }
  })
  it('zeigen den lokalen Vergleich, bevor die Plattform antwortet, und behalten ihn bei einem Fehler', async () => {
    const { wrapper, local, press, open, answer } = await page(kind)
    local.mockReturnValue({ value: { ...inspected, diff: '+lokal', onlyLocal: true, comments: [] } })
    await open()
    await press('Änderungen')
    expect(wrapper.text()).toContain('+lokal')
    expect(wrapper.text()).toContain('Lädt')
    await answer({ reason: 'timeout' })
    expect(wrapper.text()).toContain('Zeitüberschreitung.')
    expect(wrapper.text()).toContain('+lokal')
  })
  it('bereiten einen Review ohne Arbeitskopie vor', async () => {
    const { wrapper, press, open, answer } = await page(kind)
    await open()
    await answer({ value: inspected })
    await press('Review')
    await press('Auftrag im Composer vorbereiten')
    const text = wrapper.getComponent(PrComposer).props('prompt')
    expect(text).toContain('feature/csv → main')
    expect(text).toContain('12 CSV')
    expect(text).toContain(head)
  })
  it.each(['timeout', 'offline', 'signed-out', 'program-missing', 'switched-off'] as PrReason[])(
    'behalten den letzten Stand, wenn der Abgleich an „%s“ scheitert',
    async (reason) => {
      const { wrapper, api, press } = await page(kind)
      api.answer(pullRequests.sync, () => ({ reason }))
      await press(names[kind] + ' abgleichen')
      expect(wrapper.findAll('.pr-title')).toHaveLength(2)
      expect(wrapper.text()).toContain('Letzter Abgleich')
      expect(wrapper.get('[role="alert"]').text()).not.toBe('')
    }
  )
  it('nennen Checks mit Name und Zustand, und nur bestandene erlauben die Freigabe', async () => {
    const running = { name: 'Lint', state: 'running', required: true } as const
    const none = 'Keine Prüfungen vorhanden'
    for (const [more, word] of [
      [{ checks: [{ name: 'Build', state: 'passed' }], checksPassed: true }, 'Prüfungen bestanden'],
      [{ checks: [running], checksPassed: false }, 'Prüfungen offen oder fehlgeschlagen'],
      [{ checks: [], checksPassed: false }, none],
      [{ checks: [running] }, 'Prüfungen unbekannt']
    ] as [Partial<PrInspection>, string][]) {
      const { wrapper, button, press, open, answer } = await page(kind)
      await open()
      const { checksPassed: _passed, ...rest } = inspected
      await answer({ value: { ...rest, ...more } })
      await press('Review')
      expect(wrapper.text()).toContain(word)
      if (more.checks?.includes(running)) expect(wrapper.text()).toContain('LintPflicht · Läuft')
      expect(button('PR freigeben')?.attributes('disabled') === undefined).toBe(more.checksPassed === true)
      wrapper.unmount()
    }
  })
  it('sagen auch im Review, dass der Diff fehlt', async () => {
    const { wrapper, press, open, answer, fetchCommits } = await page(kind)
    await open()
    await answer({ value: { ...inspected, diff: '', diffMissing: true } })
    await press('Review')
    await wrapper
      .findAll('select')
      .find((one) => one.find('option[value=code]').exists())!
      .setValue('code')
    expect(wrapper.text()).toContain('Diff nicht verfügbar.')
    expect(wrapper.text()).not.toContain('Keine Unterschiede')
    await press('Commits holen')
    expect(fetchCommits).toHaveBeenCalledOnce()
  })
  it('behalten beim Abbrechen den lokalen Vergleich', async () => {
    const { wrapper, local, press, open, store } = await page(kind)
    local.mockReturnValue({ value: { ...inspected, onlyLocal: true } })
    await open()
    await press('Abbrechen')
    expect(store.inspecting).toBe(false)
    await press('Änderungen')
    expect(wrapper.text()).toContain('+neu')
  })
  it('zeigen offene Threads nach dem Öffnen auch in der Liste', async () => {
    const { open, answer, store } = await page(kind)
    await open()
    const signals = { ci: 'failed', requested: false, changesRequested: false, unresolved: 2, partial: false } as const
    await answer({ value: { ...inspected, signals } })
    expect(store.items.map((pr) => pr.platform?.signals?.unresolved)).toEqual([2, undefined])
  })
  it('fragen vor dem Senden nach, mit Konto und Text, und nennen dabei das Konto aus der Rückfrage', async () => {
    const { wrapper, changes, press, open, answer } = await page(kind, {}, { local: true, description: 'Lokal' })
    const { repository } = platforms[kind]
    const account = kind === 'github' ? {} : { account: 'konto-1' }
    const version = { repository, number: 12, head, login: 'Kim', ...account }
    const discussion = { ...version, description: 'Fern', threads: [{ id: 5, title: '#5 · Alex · Frage' }] }
    await open()
    await answer({ value: { ...inspected, login: 'Kim', discussion } })
    await press('Diskussion')
    await wrapper.get(`textarea[aria-label="Kommentar auf ${names[kind]}"]`).setValue('@datei')
    await wrapper.get('select[aria-label="Antwort auf Review-Kommentar"]').setValue('5')
    await wrapper.get(`textarea[aria-label="Kommentar auf ${names[kind]}"]`).setValue('@datei')
    await press('Kommentar vorschauen')
    expect(wrapper.text()).toContain('Anmeldung · Kim')
    expect(changes).toEqual([])
    await press(`Auf ${names[kind]} senden`)
    expect(changes).toEqual([
      { kind: 'remote', id: 'eins', request: { ...version, op: 'comment', body: '@datei', reply: 5 } }
    ])
    await press('Lokale Beschreibung veröffentlichen')
    expect(changes).toHaveLength(1)
    await press('Vorschau bestätigen')
    expect(changes[1]).toEqual({
      kind: 'remote',
      id: 'eins',
      request: { ...version, op: 'push', previous: 'Fern', local: 'Lokal' }
    })
  })
  it('behalten ohne Antwort Text und Vorschau; nur Azure DevOps verspricht nachzusehen', async () => {
    const { wrapper, api, button, press, open, answer } = await page(kind)
    const version = {
      repository: platforms[kind].repository,
      number: 12,
      head,
      login: 'Kim',
      ...(kind === 'azure-devops' && { account: 'k' })
    }
    await open()
    await answer({ value: { ...inspected, login: 'Kim', discussion: { ...version, description: '', threads: [] } } })
    await press('Diskussion')
    await wrapper.get(`textarea[aria-label="Kommentar auf ${names[kind]}"]`).setValue('Hallo')
    await press('Kommentar vorschauen')
    api.answer(pullRequests.change, () => {
      throw Error('Verbindung weg')
    })
    await press(`Auf ${names[kind]} senden`)
    const promise = 'Ausgang unbekannt. Erneut senden prüft zuerst nach.'
    expect(wrapper.text().includes(promise)).toBe(kind === 'azure-devops')
    expect(wrapper.text()).toContain('Hallo')
    expect(button(`Auf ${names[kind]} senden`)).toBeDefined()
  })
  it('bestätigen Veröffentlichen und Merge mit Konto, Repository und Commits; bei Azure DevOps mit Kennung', async () => {
    const { repository } = platforms[kind]
    const who = { login: 'Kim', repository, ...(kind === 'azure-devops' && { account: 'konto-1' }) }
    const confirmed = { id: 'eins', head, base, ...who, strategy: 'squash' }
    const fresh = await page(kind, {}, { local: true, platform: null })
    await fresh.press('CSV')
    await fresh.answer({ value: { ...inspected, ...who } })
    await fresh.press('Als Draft veröffentlichen')
    expect(fresh.wrapper.text()).toContain('Konto · Kim')
    expect(fresh.changes).toEqual([])
    await fresh.press('Bestätigen · Als Draft veröffentlichen')
    expect(fresh.changes).toEqual([{ kind: 'publish', ...confirmed }])
    const linked = await page(kind, {}, { approval: `${head}:${base}` })
    await linked.open()
    await linked.answer({ value: { ...inspected, ...who } })
    await linked.press('Zusammenführen')
    await linked.press('Bestätigen · Zusammenführen')
    expect(linked.changes).toEqual([{ kind: 'merge', ...confirmed }])
  })
  it('nennen einen Merge, der noch läuft, und lassen ihn noch einmal bestätigen', async () => {
    const { wrapper, api, press, open, answer, button, store } = await page(kind, {}, { approval: `${head}:${base}` })
    await open()
    await answer({ value: { ...inspected, login: 'Kim', repository: platforms[kind].repository } })
    await press('Zusammenführen')
    api.answer(pullRequests.change, () => ({ reason: 'merge-pending' }))
    await press('Bestätigen · Zusammenführen')
    expect(wrapper.text()).toContain('Merge beim Dienst noch nicht abgeschlossen.')
    expect(button('Bestätigen · Zusammenführen')?.attributes('disabled')).toBeUndefined()
    expect(store.selected?.merged).toBe(false)
  })
  it.each([
    ['Zusammenführen', { approval: `${head}:${base}` }],
    ['Als Draft veröffentlichen', { local: true, platform: null }]
  ])('nennen den Ausgang ohne Antwort nur bei Azure DevOps unbekannt: %s', async (label, more) => {
    const { wrapper, api, press, answer } = await page(kind, {}, more)
    await press('platform' in more ? 'CSV' : (kind === 'github' ? '#' : '!') + '12 CSV')
    const account = kind === 'azure-devops' ? { account: 'k' } : {}
    await answer({ value: { ...inspected, login: 'Kim', repository: platforms[kind].repository, ...account } })
    await press(label)
    api.answer(pullRequests.change, () => {
      throw Error('Verbindung weg')
    })
    await press('Bestätigen · ' + label)
    const promise = 'Ausgang unbekannt. Erneut senden prüft zuerst nach.'
    expect(wrapper.text().includes(promise)).toBe(kind === 'azure-devops')
  })
  it('zeigen fremde Texte nur als Text', async () => {
    const { wrapper, open, answer } = await page(kind, {}, { title: 'CSV', blockers: [HTML] })
    await open()
    await answer({ value: { ...inspected, description: HTML, comments: [HTML] } })
    expect(wrapper.get('.description').text()).toBe(HTML)
    for (const tab of wrapper.findAll('nav button')) {
      await tab.trigger('click')
      await flushPromises()
      expect(wrapper.find('img').exists()).toBe(false)
    }
  })
})

it('nennt unter „Meine“, dass das Konto fehlt', async () => {
  const { wrapper, store } = await page('azure-devops', { login: null })
  expect(wrapper.text()).not.toContain('Kein angemeldetes Konto ermittelt')
  store.filter = 'mine'
  await flushPromises()
  expect(wrapper.text()).toContain('Kein angemeldetes Konto ermittelt')
})
it('nennt statt des Formulars, dass das Konto oder der Stand der Plattform fehlt', async () => {
  const { wrapper, press, open, answer, store } = await page('azure-devops')
  await open()
  await answer({ value: inspected })
  await press('Diskussion')
  expect(wrapper.text()).toContain('Kein angemeldetes Konto ermittelt')
  expect(wrapper.find('textarea[aria-label="Kommentar auf Azure DevOps"]').exists()).toBe(false)
  store.inspection = { ...inspected, onlyLocal: true }
  await flushPromises()
  expect(wrapper.text()).toContain('Kein bestätigter Stand von Azure DevOps')
})
it('bietet bei fehlendem Diff „Commits holen“ an und liest danach neu; bis dahin keine Freigabe', async () => {
  const { wrapper, online, fetchCommits, button, press, open, answer } = await page('azure-devops')
  await open()
  await answer({ value: { ...inspected, diff: '', commits: [], diffMissing: true } })
  await press('Review')
  expect(button('PR freigeben')?.attributes('disabled')).toBeDefined()
  await press('Änderungen')
  expect(wrapper.text()).toContain('Diff nicht verfügbar.')
  online.mockReturnValue({ value: inspected })
  await press('Commits holen')
  expect(fetchCommits).toHaveBeenCalledOnce()
  expect(wrapper.text()).toContain('+neu')
  expect(wrapper.text()).not.toContain('Diff nicht verfügbar.')
})

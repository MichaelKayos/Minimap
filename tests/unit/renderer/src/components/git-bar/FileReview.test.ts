import { flushPromises } from '@vue/test-utils'
import { afterEach, it, expect } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { git } from '@src/shared/contract/git'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import TicketChanges from '@src/renderer/src/components/git-bar/TicketChanges.vue'
import type { FileReview } from '@src/shared/git/file-review'

let close: () => void
afterEach(() => close?.())
function setup(unreadable = false) {
  const saved = new Map<string, FileReview>()
  const api = createFakeApi()
  let version = 'a'
  const files = ['one', 'two', 'three'].map((path) => ({
    path,
    change: path === 'two' ? ('renamed' as const) : ('modified' as const),
    from: path === 'two' ? 'src/ALT' : null,
    added: 1,
    deleted: 1
  }))
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head: 'abc',
    ahead: 1,
    behind: 0,
    commits: [],
    files,
    fileCount: 3,
    uncommitted: []
  }))
  api.answer(git.reviewDiff, () => ({
    ...diffLinesOf('@@ -1 +1 @@\n-x\n+' + version + '\n'),
    stamp: version.repeat(64)
  }))
  api.answer(git.worktreeText, () => ({ text: version }))
  api.answer(git.fileReview, ({ ticket }) =>
    unreadable ? { reason: 'unavailable' as const } : (saved.get(ticket) ?? null)
  )
  api.answer(git.saveFileReview, ({ ticket, state }) => {
    saved.set(ticket, state)
    return true
  })
  async function show(path = 'a') {
    const { wrapper } = mountWithApp(TicketChanges, {
      api,
      attach: true,
      props: { ticket: ticket({ path, criteria: [{ checked: false, label: 'Prüfe `three`' }] }) }
    })
    close = () => wrapper.unmount()
    useWorktreesStore().worktrees = [
      {
        path: '/wt',
        base: 'main',
        branch: 'x',
        since: 0,
        owner: { kind: 'ticket', feature: 'alpha', number: '01' },
        state: null
      }
    ]
    await flushPromises()
    return wrapper
  }
  return {
    show,
    api,
    change: () => {
      version = 'b'
    }
  }
}
it('akzeptiert ausdrücklich ohne Sprung, navigiert 2 → 3 → 1 und nimmt zurück', async () => {
  const w = await setup().show()
  await w.get('.next').trigger('click')
  await flushPromises()
  const accept = w.get<HTMLButtonElement>('.accept')
  accept.element.focus()
  w.get('.diff').element.scrollTop = 42
  await accept.trigger('click')
  await flushPromises()
  expect(w.get('.title').text()).toBe('two')
  expect(w.get('.diff').element.scrollTop).toBe(42)
  expect(document.activeElement).toBe(accept.element)
  expect(w.text()).toContain('1 von 3 akzeptiert')
  for (const path of ['three', 'one']) {
    await w.get('.next-open').trigger('click')
    await flushPromises()
    expect(w.get('.title').text()).toBe(path)
    await w.get('.accept').trigger('click')
    await flushPromises()
  }
  expect(w.find('.next-open').exists()).toBe(false)
  expect(w.text()).toContain('3 von 3 akzeptiert')
  await w.get('.accept').trigger('click')
  expect(w.text()).toContain('2 von 3 akzeptiert')
})
it('sucht auch alte Namen, zeigt keine Treffer und leert mit Escape', async () => {
  const w = await setup().show()
  const search = w.get('input')
  await search.setValue('alt')
  expect(w.get('.title').text()).toBe('two')
  expect(w.text()).toContain('Datei 1 von 1')
  await search.setValue('xxx')
  expect(w.text()).toContain('Keine Treffer')
  await search.trigger('keydown', { key: 'Escape' })
  expect(w.text()).toContain('Datei 2 von 3')
})
it('trennt Tickets, stellt Gruppe und Leseposition wieder her und verwirft veraltete Akzeptanz', async () => {
  const { show, change } = setup()
  const w = await show()
  await w.get('.group-by').setValue('criterion')
  await w.get('.files button').trigger('click')
  await flushPromises()
  expect(w.get('.title').text()).toBe('three')
  await w.get('.accept').trigger('click')
  await w.get('.file-mode').trigger('click')
  w.get('.diff').element.scrollTop = 60
  await w.get('.diff').trigger('scroll')
  close()
  const other = await show('b')
  expect(other.text()).toContain('0 von 3 akzeptiert')
  close()
  const again = await show()
  expect(again.get('.title').text()).toBe('three')
  expect(again.get('pre').text()).toBe('a')
  expect(again.get('.diff').element.scrollTop).toBe(60)
  close()
  change()
  const changed = await show()
  expect(changed.text()).toContain('0 von 3 akzeptiert')
  await changed.get('.status-filter').setValue('changed')
  expect(changed.text()).toContain('Datei 1 von 1')
  expect(changed.get('.title').text()).toBe('three')
})

it('behält nach Akzeptanz im offenen Filter die Reihenfolge und setzt den verdeckenden Filter beim Fortsetzen zurück', async () => {
  const { show } = setup()
  const w = await show()
  await w.get('.status-filter').setValue('open')
  await w.get('.next').trigger('click')
  await flushPromises()
  await w.get('.accept').trigger('click')
  await flushPromises()
  expect(w.get('.title').text()).toBe('two')
  await w.get('.next-open').trigger('click')
  await flushPromises()
  expect(w.get('.title').text()).toBe('three')
  await w.get('.accept').trigger('click')
  await flushPromises()
  close()
  const again = await show()
  expect(again.get('.title').text()).toBe('three')
  expect(again.get<HTMLSelectElement>('.status-filter').element.value).toBe('all')
  expect(again.text()).toContain('2 von 3 akzeptiert')
})
it('zeigt nicht lesbare Abnahmen und speichert dann nichts', async () => {
  const { show, api } = setup(true)
  const w = await show()
  expect(w.get('[role=alert]').text()).toBe('Abnahmen nicht lesbar')
  expect(w.get<HTMLButtonElement>('.accept').element.disabled).toBe(true)
  await w.get('.next').trigger('click')
  await flushPromises()
  expect(api.git.saveFileReview).not.toHaveBeenCalled()
})

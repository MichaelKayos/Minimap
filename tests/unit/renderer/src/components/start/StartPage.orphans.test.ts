// Verwaiste Sandboxes auf der Startseite (sandbox-projekt/06): Karte, Rückfrage, Tastatur und Hinweise.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { RecentEnvironment } from '@src/shared/environment'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { SandboxChangesReply } from '@src/shared/sandbox/changes'
import { DELETION_REFUSALS, NOTED_REFUSALS } from '@src/shared/sandbox/deletion'
import { KEEP_REFUSALS } from '@src/shared/sandbox/keeping'
import type { OrphanedSandbox, OrphanKeepReply } from '@src/shared/sandbox/orphan'
import type { SandboxRemoveReply } from '@src/shared/sandbox/removal'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'
// Die Rückfrage lädt die Seite erst beim Fragen; hier ist sie schon da.
import '@src/renderer/src/components/start/SandboxRemoveDialog.vue'

const words = de.sandbox.orphan
const orphan = (id: string, notDeleted?: OrphanedSandbox['notDeleted']): OrphanedSandbox => ({
  path: `/sandboxes/sandbox-${id}`,
  name: `Sandbox ${id}`,
  createdAt: Date.parse('2026-12-01T10:00:00Z'),
  notDeleted
})
const project: RecentEnvironment = { name: 'Nordlicht', path: '/projekte/Nordlicht', openedAt: 1 }
const counts = (total: number, worktrees = 0): SandboxChangesReply => ({
  commits: total - worktrees,
  stashes: 0,
  drafts: 0,
  files: 0,
  worktrees,
  total
})

async function mountPage(
  orphans: OrphanedSandbox[],
  sandbox: {
    changes?: (path: string) => Promise<SandboxChangesReply>
    foreignWriters?: () => Promise<string[]>
    keepOrphan?: (path: string) => Promise<OrphanKeepReply>
    remove?: (path: string) => Promise<SandboxRemoveReply>
  } = {},
  recent: RecentEnvironment[] = [project]
) {
  const mounted = mountWithApp(StartPage, {
    attach: true,
    api: {
      environments: { recent: () => Promise.resolve(recent) },
      sessions: { overviews: () => Promise.resolve({}) },
      sandbox: {
        orphans: () => Promise.resolve(orphans),
        removing: async () => [],
        changes: async () => counts(4, 1),
        foreignWriters: async () => [],
        work: async () => ({ sessions: 0, terminals: 0 }),
        ...sandbox
      }
    }
  })
  await flushPromises()
  const cards = () => mounted.wrapper.findAll('.card')
  const button = (card: number, text: string) =>
    cards()
      .at(card)!
      .findAll('button')
      .find((one) => one.text() === text)!
  const inDialog = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('.sandbox-remove button')].find((one) =>
      one.textContent!.includes(text)
    )!
  return { ...mounted, cards, button, inDialog }
}

describe('Karte', () => {
  it('steht vor allen Ordnern, auch ohne Eintrag, mit Wort, Änderungen und Worktrees; sie öffnet nichts', async () => {
    const listed: RecentEnvironment = { ...project, name: 'alt', path: '/sandboxes/sandbox-b', sandbox: true }
    const { wrapper, cards } = await mountPage([orphan('a'), orphan('b', 'busy')], {}, [project, listed])
    expect(cards().map((card) => card.get('.name').text())).toEqual(['Sandbox a', 'Sandbox b', 'Nordlicht'])
    const [first, second] = cards()
    expect(first!.element.tagName).toBe('DIV')
    expect(first!.classes()).toContain('status-needs-you')
    expect(first!.get('.status-word').text()).toBe(words.orphaned)
    expect(first!.findAll('.changes').map((one) => one.text())).toEqual(['3 Änderungen', '1 Worktree'])
    expect(second!.get('.status-word').text()).toBe(words.notDeleted)
    expect(first!.find('.reason').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each(NOTED_REFUSALS)('nennt neben „Nicht gelöscht“ kurz den Grund %s, in beiden Sprachen', async (reason) => {
    const { wrapper, cards } = await mountPage([orphan('a', reason)])
    expect(cards()[0]!.get('.status-word').text()).toBe(words.notDeleted)
    expect(cards()[0]!.get('.reason').text()).toBe(words.notDeletedReason[reason])
    for (const { sandbox } of [de, en]) {
      const text = sandbox.orphan.notDeletedReason[reason]
      expect(text).toMatch(/^.{5,30}$/)
      expect(text).not.toBe(sandbox.orphan.outside)
    }
    wrapper.unmount()
  })

  it.each([
    ['foreign-writer', [words.outside]],
    ['busy', [words.notDeletedReason.busy, words.outside]]
  ] as const)('sagt bei %s nicht zweimal, dass dort vielleicht jemand arbeitet', async (reason, expected) => {
    const foreignWriters = async () => ['/sandboxes/sandbox-a']
    const { wrapper, cards } = await mountPage([orphan('a', reason)], { foreignWriters })
    const details = cards()[0]!.findAll('.card-details > span:not([class*="chip"], .state-word, .changes)')
    expect(details.map((one) => one.text())).toEqual(expected)
    wrapper.unmount()
  })

  it('steht auch da, wenn sonst kein Ordner in der Liste ist', async () => {
    const { wrapper, cards } = await mountPage([orphan('a')], {}, [])
    expect(cards()).toHaveLength(1)
    expect(wrapper.find('.empty').exists()).toBe(false)
    wrapper.unmount()
  })

  it('sperrt „Löschen“, solange jemand außerhalb arbeitet, und sieht beim Zurückkommen neu nach', async () => {
    const foreignWriters = vi.fn(async () => ['/sandboxes/sandbox-a'])
    const { wrapper, cards, button } = await mountPage([orphan('a')], { foreignWriters })
    expect(cards()[0]!.text()).toContain(words.outside)
    expect(button(0, words.remove).attributes('disabled')).toBeDefined()
    expect(button(0, words.keep).attributes('disabled')).toBeUndefined()
    foreignWriters.mockResolvedValue([])
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(cards()[0]!.text()).not.toContain(words.outside)
    expect(button(0, words.remove).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('folgt der Liste des Hauptprozesses', async () => {
    const { wrapper, api, cards } = await mountPage([])
    expect(cards()).toHaveLength(1)
    api.emit('sandbox.orphansChanged', [orphan('a')])
    await flushPromises()
    expect(cards()).toHaveLength(2)
    expect(cards()[0]!.findAll('.changes')).toHaveLength(2)
    api.emit('sandbox.orphansChanged', [])
    await flushPromises()
    expect(cards()).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('Löschen', () => {
  it('fragt mit Name, Änderungen und Worktrees; der Fokus liegt auf „Abbrechen“ und kommt danach zurück', async () => {
    const { wrapper, api, button, inDialog } = await mountPage([orphan('a')])
    ;(button(0, words.remove).element as HTMLElement).focus()
    await button(0, words.remove).trigger('click')
    await flushPromises()
    const dialog = document.querySelector('.sandbox-remove')!
    expect(dialog.getAttribute('role')).toBe('alertdialog')
    expect(dialog.querySelector('h1')!.textContent).toBe('„Sandbox a“ löschen?')
    expect(dialog.querySelector('.detail')!.textContent).toBe('3 Änderungen · 1 Worktree')
    // happy-dom folgt `autofocus` nicht; im Browser liegt der Fokus damit auf „Abbrechen“ (E2E).
    expect(inDialog(words.cancel).autofocus).toBe(true)
    expect(inDialog(words.remove).autofocus).toBe(false)
    inDialog(words.cancel).click()
    await flushPromises()
    expect(document.querySelector('.sandbox-remove')).toBeNull()
    expect(document.activeElement).toBe(button(0, words.remove).element)
    expect(api.sandbox.remove).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it.each<[string, SandboxChangesReply, string]>([
    ['gezählt', counts(4, 1), '3 Änderungen · 1 Worktree'],
    ['nicht lesbar', { reason: 'unknown' }, de.sandbox.changesUnknown]
  ])('sperrt „Löschen“, bis die Änderungen da sind: %s', async (_name, reply, text) => {
    let answer!: (reply: SandboxChangesReply) => void
    const { wrapper, button, inDialog } = await mountPage([orphan('a')], {
      changes: () => new Promise((resolve) => (answer = resolve))
    })
    await button(0, words.remove).trigger('click')
    await flushPromises()
    const detail = () => document.querySelector('.sandbox-remove .detail')!.textContent!.trim()
    expect(detail()).toBe(de.sandbox.removal.checking)
    expect(inDialog(words.remove).disabled).toBe(true)
    answer(reply)
    await flushPromises()
    expect(detail()).toBe(text)
    expect(inDialog(words.remove).disabled).toBe(false)
    wrapper.unmount()
  })

  it('löscht erst nach „Löschen“, zeigt die Arbeit an der Karte und setzt den Fokus auf den nächsten Eintrag', async () => {
    let finish!: (reply: SandboxRemoveReply) => void
    const { wrapper, api, cards, button, inDialog } = await mountPage([orphan('a'), orphan('b')], {
      remove: () => new Promise((resolve) => (finish = resolve))
    })
    await button(0, words.remove).trigger('click')
    await flushPromises()
    inDialog(words.remove).click()
    await flushPromises()
    expect(api.sandbox.remove).toHaveBeenCalledExactlyOnceWith('/sandboxes/sandbox-a')
    api.emit('sandbox.removingChanged', ['/sandboxes/sandbox-a'])
    await flushPromises()
    expect(cards()[0]!.attributes('aria-busy')).toBe('true')
    expect(cards()[0]!.get('.doing').text()).toBe(de.sandbox.removal.removing)
    expect(wrapper.get('main > [role="status"]').text()).toBe(`Sandbox a: ${de.sandbox.removal.removing}`)
    expect(button(1, words.keep).attributes('disabled')).toBeDefined()
    api.emit('sandbox.orphansChanged', [orphan('b')])
    api.emit('sandbox.removingChanged', [])
    finish({ deleted: true })
    await flushPromises()
    expect(document.activeElement).toBe(button(0, words.keep).element)
    expect(wrapper.find('.notice.error').exists()).toBe(false)
    wrapper.unmount()
  })

  it('behält den Fokus in der Liste, wenn ihr Eintrag erst danach aus „Zuletzt geöffnet“ verschwindet', async () => {
    const listed: RecentEnvironment = { ...project, name: 'Sandbox a', path: '/sandboxes/sandbox-a', sandbox: true }
    let finish!: (reply: SandboxRemoveReply) => void
    const { wrapper, api, cards, button, inDialog } = await mountPage(
      [orphan('a')],
      { remove: () => new Promise((resolve) => (finish = resolve)) },
      [listed, project]
    )
    await button(0, words.remove).trigger('click')
    await flushPromises()
    inDialog(words.remove).click()
    await flushPromises()
    api.emit('sandbox.orphansChanged', [])
    finish({ deleted: true })
    await flushPromises()
    expect(cards()).toHaveLength(2)
    api.emit('environments.recentChanged', [project])
    await flushPromises()
    expect(document.activeElement).toBe(cards()[0]!.element)
    wrapper.unmount()
  })

  it('schließt die Frage, wenn es die Sandbox inzwischen nicht mehr gibt', async () => {
    const { wrapper, api, cards, button } = await mountPage([orphan('a')])
    ;(button(0, words.remove).element as HTMLElement).focus()
    await button(0, words.remove).trigger('click')
    await flushPromises()
    api.emit('sandbox.orphansChanged', [])
    await flushPromises()
    expect(document.querySelector('.sandbox-remove')).toBeNull()
    expect(document.activeElement).toBe(cards()[0]!.element)
    wrapper.unmount()
  })

  it('schließt die Frage, wenn jemand sie inzwischen geöffnet hat: Danach war nicht gefragt', async () => {
    const listed: RecentEnvironment = { ...project, name: 'Sandbox a', path: '/sandboxes/sandbox-a', sandbox: true }
    const { wrapper, api, cards, button } = await mountPage([orphan('a')], {}, [listed, project])
    ;(button(0, words.remove).element as HTMLElement).focus()
    await button(0, words.remove).trigger('click')
    await flushPromises()
    api.emit('sandbox.orphansChanged', [])
    await flushPromises()
    expect(cards()).toHaveLength(2)
    expect(document.querySelector('.sandbox-remove')).toBeNull()
    expect(document.activeElement).toBe(cards()[0]!.element)
    await wrapper.get('.cards .remove').trigger('click')
    await flushPromises()
    expect(document.querySelector('.sandbox-remove')).not.toBeNull()
    wrapper.unmount()
  })

  it.each(DELETION_REFUSALS)('nennt den Grund %s, und die Karte bleibt', async (reason) => {
    const { wrapper, cards, button, inDialog } = await mountPage([orphan('a')], {
      remove: async () => ({ reason })
    })
    await button(0, words.remove).trigger('click')
    await flushPromises()
    inDialog(words.remove).click()
    await flushPromises()
    expect(wrapper.get('.notice.error p').text()).toBe(de.sandbox.removeFailed[reason])
    expect(cards()).toHaveLength(2)
    expect(document.activeElement).toBe(button(0, words.keep).element)
    wrapper.unmount()
  })
})

describe('Behalten', () => {
  const keepWith = async (reply: OrphanKeepReply) => {
    const mounted = await mountPage([orphan('a')], { keepOrphan: async () => reply })
    await mounted.button(0, words.keep).trigger('click')
    await flushPromises()
    return mounted
  }

  it.each(KEEP_REFUSALS)('nennt den Grund %s', async (reason) => {
    const { wrapper } = await keepWith({ reason })
    expect(wrapper.get('.notice.error p').text()).toBe(de.sandbox.keepFailed[reason])
    wrapper.unmount()
  })

  it.each<OrphanKeepReply>([
    { cancelled: true },
    { kept: true, path: '/neu', gaps: [] },
    { kept: true, path: '/neu', gaps: ['marker', 'data', 'source'] }
  ])('sagt nichts bei %j', async (reply) => {
    const { wrapper, api } = await keepWith(reply)
    expect(api.sandbox.keepOrphan).toHaveBeenCalledExactlyOnceWith('/sandboxes/sandbox-a')
    expect(wrapper.find('.notice.error').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each(['recents', 'links', 'worktrees'] as const)('nennt die Lücke %s mit dem neuen Ort', async (gap) => {
    const { wrapper } = await keepWith({ kept: true, path: '/neu/sandbox-a', gaps: ['data', gap] })
    expect(wrapper.get('.notice.error p').text()).toBe(de.sandbox.keptWithout[gap]('/neu/sandbox-a'))
    wrapper.unmount()
  })

  it('ist mit den Pfeiltasten erreichbar', async () => {
    const { wrapper, button } = await mountPage([orphan('a')])
    const keep = button(0, words.keep)
    ;(keep.element as HTMLElement).focus()
    await keep.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(wrapper.get('button.card').element)
    await wrapper.get('button.card').trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(keep.element)
    wrapper.unmount()
  })
})

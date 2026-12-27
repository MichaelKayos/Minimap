import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment, RecentEnvironment } from '@src/shared/environment'
import { de } from '@src/shared/i18n/de'
import type { SandboxReply } from '@src/shared/sandbox/model'
import type { SandboxRemoveReply, SandboxWorkReply } from '@src/shared/sandbox/removal'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import SandboxRemoveDialog from '@src/renderer/src/components/start/SandboxRemoveDialog.vue'
import FolderSwitcher from '@src/renderer/src/components/start/FolderSwitcher.vue'

const current = { name: 'Nordlicht', path: 'C:/projekte/Nordlicht' } as Environment
const recent: RecentEnvironment[] = [
  { name: 'Westlicht', path: 'C:/projekte/Westlicht', openedAt: 3 },
  { ...current, openedAt: 2 },
  { name: 'Suedlicht', path: 'C:/projekte/Suedlicht', openedAt: 1 }
]

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

function mountSwitcher(list: RecentEnvironment[] = recent, language: 'de' | 'en' = 'de') {
  const result = mountWithApp(FolderSwitcher, {
    props: { environment: current },
    attach: true,
    language,
    api: { environments: { recent: () => Promise.resolve(list) } }
  })
  mounted.push(result.wrapper)
  return result
}

const focused = (): string => document.activeElement?.textContent?.trim() ?? ''

describe('FolderSwitcher (app-rahmen/29)', () => {
  it('zeigt Logo, Ordnername und Branch; der Tooltip nennt den Pfad', async () => {
    const { wrapper, api } = mountSwitcher()
    const button = wrapper.get('button.switch')
    expect(button.find('svg.brand-logo').exists()).toBe(true)
    expect(button.get('.name').text()).toBe('Nordlicht')
    expect(button.attributes('title')).toBe('C:/projekte/Nordlicht')
    expect(button.attributes('aria-haspopup')).toBe('menu')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.branch').exists()).toBe(false)
    api.emit('git.branch', 'feature/umschalter')
    await flushPromises()
    expect(wrapper.get('.branch').text()).toBe('feature/umschalter')
  })

  it('meldet sich einmal für den Branch an', () => {
    const { api } = mountSwitcher()
    expect(api.git.watchBranch).toHaveBeenCalledOnce()
  })

  it('Klick öffnet das Menü: Überschrift, Einträge mit Name und Pfad, Häkchen am aktuellen, Ordner öffnen, Startseite', async () => {
    const { wrapper } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    expect(wrapper.get('button.switch').attributes('aria-expanded')).toBe('true')
    const menu = wrapper.get('[role="menu"]')
    expect(menu.text()).toContain('Zuletzt geöffnet')
    const radios = menu.findAll('[role="menuitemradio"]')
    expect(radios.map((item) => item.get('.entry-name').text())).toEqual(['Westlicht', 'Nordlicht', 'Suedlicht'])
    expect(radios[1]!.get('.path').text()).toBe('C:/projekte/Nordlicht')
    expect(radios.map((item) => item.attributes('aria-checked'))).toEqual(['false', 'true', 'false'])
    const actions = menu.findAll('[role="menuitem"]')
    expect(actions.map((item) => item.get('.text').text())).toEqual([
      'Ordner öffnen …',
      'Sandbox-Projekt',
      'Startseite'
    ])
    expect(actions[0]!.get('kbd').text()).toBe('Ctrl+Shift+O')
  })

  it('der aktuelle Ordner steht im Menü, auch wenn er nicht in der Liste ist', async () => {
    const { wrapper } = mountSwitcher([recent[0]!])
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    const radios = wrapper.findAll('[role="menuitemradio"]')
    expect(radios.map((item) => item.attributes('aria-checked'))).toEqual(['true', 'false'])
  })

  it('Tastatur: Enter öffnet mit Fokus am aktuellen Ordner, Pfeile laufen im Kreis, Pos1 und Ende springen, Esc gibt den Fokus zurück', async () => {
    const { wrapper } = mountSwitcher()
    const button = wrapper.get('button.switch')
    ;(button.element as HTMLElement).focus()
    await button.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(focused()).toContain('Nordlicht')

    const menu = wrapper.get('[role="menu"]')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Suedlicht')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Ordner öffnen')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Sandbox-Projekt')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Startseite')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Westlicht')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('Startseite')
    await menu.trigger('keydown', { key: 'Home' })
    expect(focused()).toContain('Westlicht')
    await menu.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('Startseite')

    await menu.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button.element)
  })

  it('Leertaste und Pfeil runter öffnen ebenfalls; Tab verlässt das Menü', async () => {
    const { wrapper } = mountSwitcher()
    const button = wrapper.get('button.switch')
    await button.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    await button.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
  })

  it('ein anderer Ordner öffnet sich neben diesem Fenster, der aktuelle schließt nur das Menü', async () => {
    const { wrapper, api } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitemradio"]')[1]!.trigger('click')
    expect(api.environments.openBeside).not.toHaveBeenCalled()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitemradio"]')[0]!.trigger('click')
    expect(api.environments.openBeside).toHaveBeenCalledExactlyOnceWith('C:/projekte/Westlicht')
    expect(api.environments.open).not.toHaveBeenCalled()
  })

  it('„Ordner öffnen …“ und „Startseite“ gehen ihren Weg', async () => {
    const { wrapper, api } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitem"]')[0]!.trigger('click')
    expect(api.environments.chooseBeside).toHaveBeenCalledOnce()
    expect(api.environments.choose).not.toHaveBeenCalled()

    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitem"]')[2]!.trigger('click')
    expect(api.app.showStartPage).toHaveBeenCalledOnce()
  })

  describe('Öffnen im Gang', () => {
    const mountBeside = (environments: { openBeside?: () => Promise<void>; chooseBeside?: () => Promise<void> }) => {
      const result = mountWithApp(FolderSwitcher, {
        props: { environment: current },
        attach: true,
        api: { environments: { recent: () => Promise.resolve(recent), ...environments } }
      })
      mounted.push(result.wrapper)
      return result
    }
    const pick = async (wrapper: VueWrapper, selector: string, index: number) => {
      await wrapper.get('button.switch').trigger('click')
      await flushPromises()
      await wrapper.findAll(selector)[index]!.trigger('click')
    }

    it('zeigt am Knopf Kreis und Wort, bis der andere Ordner geöffnet ist', async () => {
      let finish!: () => void
      const { wrapper } = mountBeside({ openBeside: () => new Promise<void>((resolve) => (finish = resolve)) })
      await pick(wrapper, '[role="menuitemradio"]', 0)
      const button = wrapper.get('button.switch')
      expect(button.attributes('aria-busy')).toBe('true')
      expect(button.get('.busy-word').text()).toBe('Ordner wird geöffnet …')
      expect(button.find('.spinner').exists()).toBe(true)
      finish()
      await flushPromises()
      expect(button.attributes('aria-busy')).toBe('false')
      expect(button.find('.busy-word').exists()).toBe(false)
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('„Ordner öffnen …“ zeigt es auch, und ein Abbruch im Dialog räumt es sofort weg', async () => {
      let cancel!: () => void
      const { wrapper } = mountBeside({ chooseBeside: () => new Promise<void>((resolve) => (cancel = resolve)) })
      await pick(wrapper, '[role="menuitem"]', 0)
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('true')
      cancel()
      await flushPromises()
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('false')
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('zeigt einen Hinweis, wenn das Öffnen scheitert, und schließt ihn auf Wunsch', async () => {
      const { wrapper } = mountBeside({ openBeside: () => Promise.reject(new Error('nein')) })
      await pick(wrapper, '[role="menuitemradio"]', 0)
      await flushPromises()
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('false')
      expect(wrapper.get('.failure').attributes('role')).toBe('alert')
      expect(wrapper.get('.failure').text()).toContain('Der Ordner ließ sich nicht öffnen')
      await wrapper.get('.failure button').trigger('click')
      expect(wrapper.find('.failure').exists()).toBe(false)
    })
  })

  describe('Sandbox-Projekt (ADR 0048)', () => {
    it('trägt den Chip am Knopf und in der Liste, ein gewöhnlicher Ordner nicht', async () => {
      const sandbox: RecentEnvironment = {
        name: 'Sandbox · 22.12.2026 14:05',
        path: 'C:/s',
        openedAt: 4,
        sandbox: true
      }
      const { wrapper } = mountWithApp(FolderSwitcher, {
        props: { environment: { name: sandbox.name, path: sandbox.path, sandbox: true } },
        attach: true,
        api: { environments: { recent: () => Promise.resolve([sandbox, ...recent]) } }
      })
      mounted.push(wrapper)
      const button = wrapper.get('button.switch')
      expect(button.get('.name').text()).toBe(sandbox.name)
      expect(button.get('.sandbox-chip').text()).toBe('Sandbox')
      await button.trigger('click')
      await flushPromises()
      const rows = wrapper.findAll('[role="menuitemradio"]')
      expect(rows.map((row) => row.find('.sandbox-chip').exists())).toEqual([true, false, false, false])
      expect(mountSwitcher().wrapper.find('.sandbox-chip').exists()).toBe(false)
    })

    const openSandbox = async (createBeside: () => Promise<SandboxReply>) => {
      const { wrapper, api } = mountWithApp(FolderSwitcher, {
        props: { environment: current },
        attach: true,
        api: { environments: { recent: () => Promise.resolve(recent) }, sandbox: { createBeside } }
      })
      mounted.push(wrapper)
      await wrapper.get('button.switch').trigger('click')
      await flushPromises()
      await wrapper.get('[data-command="folder-sandbox"]').trigger('click')
      return { wrapper, api }
    }

    it('legt es neben diesem Fenster an und sagt so lange, was geschieht', async () => {
      let finish!: (reply: SandboxReply) => void
      const { wrapper, api } = await openSandbox(() => new Promise((resolve) => (finish = resolve)))
      expect(wrapper.get('.busy-word').text()).toBe(de.sandbox.creating)
      expect(api.sandbox.create).not.toHaveBeenCalled()
      finish({ created: true })
      await flushPromises()
      expect(wrapper.find('.busy-word').exists()).toBe(false)
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('nennt den Grund, wenn es nicht geht', async () => {
      const { wrapper } = await openSandbox(() => Promise.resolve({ reason: 'no-space' }))
      await flushPromises()
      expect(wrapper.get('.failure p').text()).toBe(de.sandbox.failed['no-space'])
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('false')
    })
  })

  describe('Sandbox löschen … (sandbox-projekt/08)', () => {
    const sandbox: Environment = { name: 'Sandbox · 22.12.2026 14:05', path: 'C:/s', sandbox: true }
    const total = 3
    const changes = { commits: 0, stashes: 0, files: total, drafts: 0, worktrees: 0, total }
    const mountSandbox = async (overrides: NonNullable<FakeApiOverrides['sandbox']> = {}, pick = true) => {
      const result = mountWithApp(FolderSwitcher, {
        props: { environment: sandbox },
        attach: true,
        // Der Ersatz für Teleport hängte die Rückfrage bei jedem Zeichnen neu ein.
        stubs: { teleport: false },
        api: {
          environments: { recent: () => Promise.resolve([{ ...sandbox, openedAt: 4 }]) },
          sandbox: {
            changes: async () => changes,
            work: async () => ({ sessions: 0, terminals: 0 }),
            takeRefusal: async () => null,
            ...overrides
          }
        }
      })
      mounted.push(result.wrapper)
      await flushPromises()
      if (pick) {
        await result.wrapper.get('button.switch').trigger('click')
        await flushPromises()
        await result.wrapper.get('[data-command="folder-sandbox-remove"]').trigger('click')
        await flushPromises()
      }
      return { ...result, dialog: result.wrapper.findComponent(SandboxRemoveDialog) }
    }
    const words = de.sandbox

    it('steht nur im Fenster einer Sandbox, zuletzt und getrennt; die Tastatur erreicht es', async () => {
      const plain = mountSwitcher().wrapper
      await plain.get('button.switch').trigger('click')
      await flushPromises()
      expect(plain.find('[data-command="folder-sandbox-remove"]').exists()).toBe(false)
      const { wrapper } = await mountSandbox({}, false)
      const button = wrapper.get('button.switch')
      await button.trigger('keydown', { key: 'Enter' })
      await flushPromises()
      await wrapper.get('[role="menu"]').trigger('keydown', { key: 'End' })
      expect(focused()).toBe(words.removal.action)
      expect(wrapper.findAll('.item.separated .text').map((item) => item.text())).toEqual([words.removal.action])
    })

    it('fragt mit Name, Änderungen und Laufendem; Abbrechen gibt den Fokus zurück und löscht nichts', async () => {
      const { wrapper, api, dialog } = await mountSandbox({ work: async () => ({ sessions: 2, terminals: 1 }) })
      expect(dialog.get('h1').text()).toBe(words.orphan.removeTitle(sandbox.name))
      expect(dialog.get('.detail').text()).toBe('3 Änderungen · 2 Sessions laufen · 1 Terminal läuft')
      expect(dialog.get('.danger').text()).toBe('Stoppen und löschen')
      expect((dialog.get('.cancel').element as HTMLButtonElement).autofocus).toBe(true)
      await dialog.get('.cancel').trigger('click')
      expect(wrapper.findComponent(SandboxRemoveDialog).exists()).toBe(false)
      expect(document.activeElement).toBe(wrapper.get('button.switch').element)
      expect(api.sandbox.remove).not.toHaveBeenCalled()
    })

    it('fragt auch ohne Änderungen, und Unbekanntes heißt so', async () => {
      const unchanged = await mountSandbox({ changes: async () => ({ ...changes, files: 0, total: 0 }) })
      expect(unchanged.dialog.get('.detail').text()).toBe(words.unchanged)
      expect(unchanged.dialog.get('.danger').text()).toBe(words.orphan.remove)
      const unknown = await mountSandbox({
        changes: () => Promise.reject(new Error('nein')),
        work: async () => ({ reason: 'unknown' })
      })
      expect(unknown.dialog.get('.detail').text()).toBe(`${words.changesUnknown} · ${words.removal.workUnknown}`)
      expect(unknown.dialog.get('.danger').text()).toBe(words.quit.stopAndRemove)
    })

    it('löscht nach der Zustimmung und sagt so lange, was geschieht; bleibt sie, steht der Grund da', async () => {
      let finish!: (reply: SandboxRemoveReply) => void
      const { wrapper, api, dialog } = await mountSandbox({
        remove: () => new Promise((resolve) => (finish = resolve))
      })
      await dialog.get('.danger').trigger('click')
      expect(api.sandbox.remove).toHaveBeenCalledExactlyOnceWith(sandbox.path)
      expect(wrapper.get('.busy-word').text()).toBe(words.removal.removing)
      finish({ reason: 'foreign-writer' })
      await flushPromises()
      expect(wrapper.get('.failure p').text()).toBe(words.removeFailed['foreign-writer'])
      expect(wrapper.find('.busy-word').exists()).toBe(false)
    })

    it('sagt nichts, wenn der Nutzer Ungespeichertes behält', async () => {
      const { wrapper, dialog } = await mountSandbox({ remove: async () => ({ cancelled: true }) })
      await dialog.get('.danger').trigger('click')
      await flushPromises()
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('fragt sofort; Abbrechen gibt den Umschalter frei, und die späte Antwort zeigt nichts', async () => {
      let answer!: (reply: SandboxWorkReply) => void
      const { wrapper, dialog } = await mountSandbox({ work: () => new Promise((resolve) => (answer = resolve)) })
      expect(dialog.get('.detail').text()).toBe(`3 Änderungen · ${words.removal.checking}`)
      expect(dialog.get('.danger').attributes('disabled')).toBeDefined()
      expect(wrapper.find('.busy-word').exists()).toBe(false)
      await dialog.get('.cancel').trigger('click')
      expect(document.activeElement).toBe(wrapper.get('button.switch').element)
      answer({ reason: 'foreign-writer' })
      await flushPromises()
      expect(wrapper.findComponent(SandboxRemoveDialog).exists()).toBe(false)
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('schließt die Frage, wo Fremdes arbeitet, und nennt den Grund', async () => {
      const { wrapper } = await mountSandbox({ work: async () => ({ reason: 'foreign-writer' }) })
      expect(wrapper.findComponent(SandboxRemoveDialog).exists()).toBe(false)
      expect(wrapper.get('.failure p').text()).toBe(words.removeFailed['foreign-writer'])
      const toggle = wrapper.get('button.switch').element
      expect(document.activeElement).toBe(toggle)
      const close = wrapper.get('.failure button')
      ;(close.element as HTMLElement).focus()
      await close.trigger('click')
      expect(wrapper.find('.failure').exists()).toBe(false)
      expect(document.activeElement).toBe(toggle)
    })

    it('nennt nach dem Wiederöffnen, warum das Löschen scheiterte', async () => {
      const { wrapper } = await mountSandbox({ takeRefusal: async () => 'busy' }, false)
      expect(wrapper.get('.failure p').text()).toBe(words.removeFailed.busy)
    })
  })

  it('ein Klick daneben schließt das Menü', async () => {
    const { wrapper } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('auf Englisch', async () => {
    const { wrapper } = mountSwitcher(recent, 'en')
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="menu"]').text()).toContain('Recently opened')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.get('.text').text())).toEqual([
      'Open folder …',
      'Sandbox project',
      'Home'
    ])
  })
})

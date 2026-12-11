import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, type PropType } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import type { Session } from '@src/shared/session'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { contract } from '@src/shared/contract'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { settingDefaults } from '@src/shared/settings'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

/**
 * Die Kachel hat eigene Tests (`SessionTile.test.ts`). Hier steht sie nur mit
 * Titel und dem Knopf, der im Raster den Fokus trägt.
 */
const TileStub = defineComponent({
  props: { session: { type: Object as PropType<Session>, required: true }, provisional: Boolean },
  emits: ['open'],
  setup(props, { emit }) {
    return () =>
      h('article', [
        h('h2', [h('button', { class: 'open-session', onClick: () => emit('open') }, props.session.title)])
      ])
  }
})

const searchSessions = vi.fn(() => Promise.resolve())

/** Die Seitenleiste hat eigene Tests; die Umgebung ruft nur ihre Methoden. */
const SidePanelStub = defineComponent({
  setup(_props, { expose }) {
    expose({ show: () => Promise.resolve(), focusCurrent: () => Promise.resolve(), reveal: () => {}, searchSessions })
    return () => h('div', { class: 'side-panel-stub' })
  }
})

/** Alles, was eigene Tests hat oder happy-dom nicht kann (xterm), bleibt außen vor. */
const stubs = {
  SessionTile: TileStub,
  TerminalPane: true,
  ShellTerminal: true,
  StartTerminal: true,
  FileExplorer: true,
  ProjectSetup: true,
  WorkflowView: true,
  TemplatePicker: true,
  TemplateSplitButton: true,
  SessionPicker: true,
  NewSessionDialog: true,
  SplitDivider: true,
  FilePreview: true,
  FileSearch: true,
  ReadingView: true,
  ArchiveList: defineComponent({ setup: () => () => h('section', { class: 'archive' }, [h('h1', 'Archiv')]) }),
  EndedList: true,
  StartSteps: true,
  RenameDialog: true,
  StopQuestionDialog: true,
  AskDialog: true,
  SessionHeader: true,
  EdgeDropZones: true,
  SidePanel: SidePanelStub
}

const environment: Environment = { name: 'demo', path: '/projekte/demo' } as Environment

const review = session({ id: 'a', title: 'Review', status: 'needs-you', location: 'background' })
const finished = session({ id: 'b', title: 'Fertig', status: 'free', location: 'background' })
const live = session({ id: 'c', title: 'Live', status: 'free', location: 'background' })

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function view(sessions: Session[] = [review, finished, live]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  // Das Board liest seine Daten selbst; hier geht es nur ums Raster.
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const terminals = useTerminalsStore()
  const { wrapper, api } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: {
      sessions: { list: () => Promise.resolve({ revision: 1, sessions }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    pinia,
    stubs,
    attach: true
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api, terminals }
}

describe('EnvironmentView: Stores folgen dem Hauptprozess, solange die Ansicht steht (technik/179)', () => {
  it('meldet sich an und gibt beim Abbau jeden Zuhörer frei', async () => {
    const { wrapper, api } = await view()
    expect(api.listeners('terminal.exit')).toBe(1)
    expect(api.listeners('explorer.listing')).toBe(1)
    expect(api.listeners('sessions.changed')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    const events = Object.entries(contract).flatMap(([area, entries]) =>
      Object.entries(entries)
        .filter(([, entry]) => entry.kind === 'event')
        .map(([name]) => `${area}.${name}` as Parameters<typeof api.listeners>[0])
    )
    expect(events.filter((name) => api.listeners(name) > 0)).toEqual([])
  })
})

describe('EnvironmentView: Git-Branch in der Statusleiste', () => {
  it('meldet sich an, zeigt den Branch und folgt einem Wechsel', async () => {
    const { wrapper, api } = await view()
    expect(api.git.watchBranch).toHaveBeenCalledOnce()
    expect(wrapper.find('.statusbar .branch').exists()).toBe(false)
    expect(wrapper.get('.statusbar').text()).toContain('/projekte/demo')

    api.emit('git.branch', 'codex/anzeige')
    await flushPromises()
    const branch = wrapper.get('.statusbar .branch')
    expect(branch.text()).toBe('codex/anzeige')
    expect(branch.attributes('title')).toBe('Branch: codex/anzeige')

    // Ein abgetrennter HEAD kommt als kurze Commit-ID aus dem Hauptprozess.
    api.emit('git.branch', 'a1b2c3d')
    await flushPromises()
    expect(wrapper.get('.statusbar .branch').text()).toBe('a1b2c3d')

    api.emit('git.branch', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .branch').exists()).toBe(false)
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await view()
    expect(api.listeners('git.branch')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    expect(api.listeners('git.branch')).toBe(0)
  })
})

describe('EnvironmentView: Zustand des Checkouts in der Statusleiste (app-rahmen/48)', () => {
  const clean = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }

  it('meldet sich an und zeigt „sauber“ grün neben dem Branch', async () => {
    const { wrapper, api } = await view()
    expect(api.git.watchCheckout).toHaveBeenCalledOnce()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', clean)
    await flushPromises()
    expect(wrapper.get(".statusbar .checkout [data-kind='clean']").text()).toBe('sauber')
  })

  it('zeigt Änderungen, Konflikte, Operation und Abstand zum Upstream', async () => {
    const { wrapper, api } = await view()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', { changes: 4, conflicts: 1, ahead: 2, behind: 1, operation: 'merge' })
    await flushPromises()
    expect(wrapper.get('.statusbar .checkout').text()).toBe('Merge läuft1 Konflikt4 Änderungen↑2↓1')
    expect(wrapper.find(".statusbar .checkout [data-kind='clean']").exists()).toBe(false)
    expect(wrapper.get(".statusbar .checkout [data-kind='changes']").text()).toBe('4 Änderungen')
    expect(wrapper.get(".statusbar .checkout [data-kind='ahead']").attributes('title')).toBe('2 voraus')
    expect(wrapper.get(".statusbar .checkout [data-kind='behind']").attributes('title')).toBe('1 zurück')
  })

  it('ohne Git oder ohne Branch nur der Branch', async () => {
    const { wrapper, api } = await view()
    api.emit('git.branch', 'main')
    api.emit('git.checkout', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .checkout').exists()).toBe(false)
    api.emit('git.checkout', clean)
    api.emit('git.branch', null)
    await flushPromises()
    expect(wrapper.find('.statusbar .checkout').exists()).toBe(false)
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await view()
    expect(api.listeners('git.checkout')).toBe(1)
    wrapper.unmount()
    mounted = undefined
    expect(api.listeners('git.checkout')).toBe(0)
  })
})

describe('EnvironmentView: Zähler filtern das Raster (U6, F14)', () => {
  const counter = (wrapper: Awaited<ReturnType<typeof view>>['wrapper'], word: string) =>
    wrapper
      .get('ul[aria-label="Sessions je Status"]')
      .findAll('button')
      .find((b) => b.text().includes(word))!
  const shown = (wrapper: Awaited<ReturnType<typeof view>>['wrapper']) =>
    wrapper
      .findAll('.raster > article')
      .filter((tile) => !tile.classes('filtered-out'))
      .map((tile) => tile.text())

  it('zeigt je Status die Zahl; ohne Sessions dieses Status ist der Zähler aus', async () => {
    const { wrapper } = await view()
    const counts = wrapper.get('ul[aria-label="Sessions je Status"]')
    expect(counts.findAll('li').map((li) => li.text())).toEqual(['1 braucht dich', '2 frei', '0 laufen'])
    expect(counter(wrapper, 'laufen').attributes('disabled')).toBeDefined()
    expect(counter(wrapper, 'frei').attributes('disabled')).toBeUndefined()
    // Am Zähler „braucht dich“ das Kürzel zur nächsten wartenden Session (sessions/40).
    expect(counter(wrapper, 'braucht dich').attributes('title')).toMatch(/(Cmd|Ctrl)\+Shift\+A/)
    expect(counter(wrapper, 'frei').attributes('title')).toBe('Nur diese zeigen, noch einmal klicken für alle')
    expect(counter(wrapper, 'frei').attributes('aria-describedby')).toBe('count-filter-hint')
  })

  it('ein Klick filtert, ein zweiter zeigt wieder alle; ausgeblendete Kacheln bleiben im Raster', async () => {
    const { wrapper } = await view()
    const all = shown(wrapper)
    expect(all).toEqual(['Review', 'Fertig', 'Live'])
    expect(wrapper.find('.counts .show-all').exists()).toBe(false)

    const needsYou = counter(wrapper, 'braucht dich')
    expect(needsYou.element.tagName).toBe('BUTTON')
    expect(needsYou.attributes('aria-pressed')).toBe('false')
    await needsYou.trigger('click')
    expect(needsYou.attributes('aria-pressed')).toBe('true')
    expect(shown(wrapper)).toEqual(['Review'])
    expect(wrapper.findAll('.raster > article')).toHaveLength(3)
    expect(wrapper.find('.new-session').exists()).toBe(true)
    expect(wrapper.find('.counts .show-all').exists()).toBe(true)

    await needsYou.trigger('click')
    expect(needsYou.attributes('aria-pressed')).toBe('false')
    expect(shown(wrapper)).toEqual(all)
  })

  it('Shells stehen als eigener Block hinter den Sessions, zählen nicht und fallen unter jeden Filter (terminal/42)', async () => {
    const { wrapper } = await view()
    useShellsStore().shells = [
      { id: '1', state: 'open', connected: true, folder: '/projekte/demo' },
      { id: '2', state: 'open', connected: true, folder: '/projekte/demo' }
    ]
    await nextTick()
    const tiles = wrapper.findAll('.raster > article')
    expect(tiles.map((tile) => tile.classes('shell'))).toEqual([false, false, false, true, true])
    // Gleiche Titel: die zweite mit Nummer (terminal/47, Entscheidung 19).
    expect(tiles.slice(3).map((tile) => tile.get('.open-session').text())).toEqual([
      'Terminal · demo',
      'Terminal · demo (2)'
    ])
    const counts = wrapper.get('ul[aria-label="Sessions je Status"]')
    expect(counts.findAll('li').map((li) => li.text())).toEqual(['1 braucht dich', '2 frei', '0 laufen'])
    await counter(wrapper, 'braucht dich').trigger('click')
    expect(shown(wrapper)).toEqual(['Review'])
  })

  it('ohne Sessions stehen die Shells trotzdem im Raster (terminal/42)', async () => {
    const { wrapper } = await view([])
    useShellsStore().shells = [{ id: '1', state: 'open', connected: true }]
    await nextTick()
    expect(wrapper.get('.raster').classes()).not.toContain('empty')
    expect(wrapper.findAll('.raster > article.shell')).toHaveLength(1)
  })

  it('Esc im Raster hebt den Filter auf und gibt dem Zähler den Fokus', async () => {
    const { wrapper } = await view()
    await counter(wrapper, 'braucht dich').trigger('click')
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('.raster .new-session').element.dispatchEvent(escape)
    await flushPromises()
    expect(escape.defaultPrevented).toBe(true)
    expect(counter(wrapper, 'braucht dich').attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(counter(wrapper, 'braucht dich').element)
    expect(shown(wrapper)).toEqual(['Review', 'Fertig', 'Live'])

    // Ohne Filter geht Esc weiter.
    const again = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper.get('.raster .new-session').element.dispatchEvent(again)
    expect(again.defaultPrevented).toBe(false)
  })

  it('„Alle zeigen“ hebt den Filter auf und gibt dem Zähler den Fokus', async () => {
    const { wrapper } = await view()
    await counter(wrapper, 'frei').trigger('click')
    expect(shown(wrapper)).toEqual(['Fertig', 'Live'])
    const showAll = wrapper.get('.counts .show-all button')
    expect(showAll.text()).toBe('Alle zeigen')
    expect(showAll.attributes('title')).toBe('Alle zeigen (Esc)')
    await showAll.trigger('click')
    await flushPromises()
    expect(counter(wrapper, 'frei').attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(counter(wrapper, 'frei').element)
    expect(wrapper.find('.counts .show-all').exists()).toBe(false)
  })

  it('hat keine Session mehr den Status, zeigt das Raster wieder alle', async () => {
    const { wrapper, api } = await view()
    await counter(wrapper, 'braucht dich').trigger('click')
    api.emit('sessions.changed', { revision: 2, sessions: [{ ...review, status: 'running' }, finished, live] })
    await flushPromises()
    // Jetzt „0 brauchen dich“: aus und nicht mehr gedrückt.
    const needsYou = wrapper.get('.counts .status-needs-you .count-filter')
    expect(needsYou.text()).toBe('0 brauchen dich')
    expect(needsYou.attributes('aria-pressed')).toBe('false')
    expect(needsYou.attributes('disabled')).toBeDefined()
    // Alle wieder sichtbar; die laufende rückt hinter die freien.
    expect(shown(wrapper)).toEqual(['Fertig', 'Live', 'Review'])
  })

  it('ohne Sessions oder ohne bekannten Stand keine Zähler (L7)', async () => {
    const empty = await view([])
    expect(empty.wrapper.find('.counts').exists()).toBe(false)
    expect(empty.wrapper.get('.empty-raster').text()).not.toBe('')
    empty.wrapper.unmount()

    const unknown = await view([session({ id: 'x', title: 'Ohne Stand' })])
    expect(unknown.wrapper.find('.counts').exists()).toBe(false)
  })
})

describe('EnvironmentView: Tastatur im Raster (sessions/40)', () => {
  const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  it('Pfeile, Pos1 und Ende führen von Kachel zu Kachel; mit Umschalt geschieht nichts', async () => {
    const { wrapper } = await view()
    const targets = () => [
      ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>(
        '.new-session, .raster > article:not(.filtered-out) .open-session'
      )
    ]
    expect(targets()).toHaveLength(4)
    targets()[0]!.focus()
    const step = (key: string, init?: KeyboardEventInit) => press(document.activeElement!, key, init)
    const focused = () => targets().indexOf(document.activeElement as HTMLElement)

    expect(step('ArrowRight').defaultPrevented).toBe(true)
    expect(focused()).toBe(1)
    step('ArrowRight')
    expect(focused()).toBe(2)
    step('ArrowLeft')
    expect(focused()).toBe(1)
    step('End')
    expect(focused()).toBe(3)
    step('Home')
    expect(focused()).toBe(0)
    expect(step('ArrowRight', { shiftKey: true }).defaultPrevented).toBe(false)
    expect(focused()).toBe(0)
    expect(step('ArrowLeft').defaultPrevented).toBe(true)
    expect(focused()).toBe(0)
  })

  it('überspringt ausgeblendete Kacheln', async () => {
    const { wrapper } = await view()
    const free = wrapper
      .get('ul[aria-label="Sessions je Status"]')
      .findAll('button')
      .find((b) => b.text().includes('frei'))!
    await free.trigger('click')
    wrapper.get<HTMLElement>('.new-session').element.focus()
    press(document.activeElement!, 'ArrowRight')
    expect(document.activeElement?.textContent).toBe('Fertig')
    press(document.activeElement!, 'End')
    expect(document.activeElement?.textContent).toBe('Live')
  })

  it('eine Kachel öffnet ihre Session in der Detailansicht und behält den Workspace', async () => {
    const { wrapper } = await view()
    const main = useViewStore()
    await main.open({ kind: 'file', path: 'a.md' })
    await main.park()
    const workspace = main.parked
    await wrapper.findAll('.raster .open-session')[1]!.trigger('click')
    expect(main.view.kind).toBe('detail')
    expect(main.activeTerminal).toBe(finished.id)
    expect(main.arrangement).toBe(workspace)
  })

  it('markiert Karten, wenn die gelesenen Einstellungen keine Darstellungswahl enthalten', async () => {
    const { wrapper, api } = await view()
    const stored = settingDefaults()
    Reflect.deleteProperty(stored, 'sessionsLayout')
    api.settings.all.mockResolvedValue(stored)
    useSettingsStore().follow()
    await flushPromises()
    expect(wrapper.find('.sessions-table').exists()).toBe(false)
    expect(wrapper.get('.view-switch button:first-child').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.view-switch button:last-child').attributes('aria-pressed')).toBe('false')
  })

  it('merkt die Tabelle und behält die Kacheln beim Umschalten', async () => {
    const { wrapper, api } = await view()
    useSettingsStore().follow()
    const card = wrapper.findAll<HTMLElement>('.raster .open-session')[0]!.element
    await wrapper.get('.view-switch button:last-child').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sessionsLayout', value: 'table' })
    expect(wrapper.get('.sessions-table tbody tr:first-child th').text()).toContain('Review')
    expect(wrapper.findAll('.raster .open-session')[0]!.element).toBe(card)
    await wrapper.get('.view-switch button:first-child').trigger('click')
    expect(wrapper.find('.sessions-table').exists()).toBe(false)
    expect(wrapper.findAll('.raster .open-session')[0]!.element).toBe(card)
    card.focus()
    api.emit('settings.changed', { key: 'sessionsLayout', value: 'table' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.view-switch button:last-child').element)
  })
})

describe('EnvironmentView: Seitenleiste ein- und ausklappen (app-rahmen/31)', () => {
  it('der Knopf klappt im breiten Fenster ein und aus und merkt es', async () => {
    const { wrapper, api } = await view()
    const drawer = useDrawerStore()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')

    drawer.toggle()
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    expect(useSidebarStore().collapsed).toBe(true)

    drawer.toggle()
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })

  it('übernimmt den gemerkten Stand beim Start und folgt einem anderen Fenster', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
    const { wrapper, api } = mountWithApp(EnvironmentView, {
      props: { environment },
      api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarCollapsed: true }) } },
      pinia,
      stubs,
      attach: true
    })
    mounted = wrapper
    // Den Einstellungen folgt die App für das ganze Fenster (technik/179).
    useSettingsStore(pinia).follow()
    await flushPromises()
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    api.emit('settings.changed', { key: 'sidebarCollapsed', value: false })
    await nextTick()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })

  it('„Ansicht → Seitenleiste“ tut dasselbe wie der Knopf', async () => {
    const { wrapper, api } = await view()
    api.emit('app.commandRequested', 'sidebar-toggle')
    await flushPromises()
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarCollapsed', value: true })
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
  })

  it('beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf', async () => {
    const { wrapper } = await view()
    const drawer = useDrawerStore()
    const button = document.createElement('button')
    document.body.append(button)
    drawer.handleFocus(() => button.focus())
    const explorer = wrapper.get('#environment-explorer').element as HTMLElement
    explorer.focus()
    expect(document.activeElement).toBe(explorer)

    drawer.toggle()
    await flushPromises()
    expect(document.activeElement).toBe(button)
    button.remove()
  })

  it('ein Kürzel für einen Reiter klappt die eingeklappte Seitenleiste wieder auf', async () => {
    const { wrapper, api } = await view()
    useSidebarStore().setCollapsed(true)
    await nextTick()
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    api.emit('app.commandRequested', 'go-sessions')
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })
})

describe('EnvironmentView: „Neues Terminal“ per Kürzel und Menü (terminal/46)', () => {
  const press = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    window.dispatchEvent(event)
    return event
  }

  it('Strg+Umschalt+T öffnet genau eine Shell', async () => {
    await view()
    const event = press({ key: 'T', ctrlKey: true, shiftKey: true })
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(useShellsStore().shells.map(({ id }) => id)).toEqual(['1'])
    press({ key: 'Dead', code: 'Backquote', ctrlKey: true, shiftKey: true })
    press({ key: 't', ctrlKey: true })
    press({ key: 'T', ctrlKey: true, shiftKey: true, repeat: true })
    expect(useShellsStore().shells).toHaveLength(1)
  })

  it('der Eintrag im Menü öffnet eine Shell', async () => {
    const { api } = await view()
    api.emit('app.commandRequested', 'new-terminal')
    expect(useShellsStore().shells).toHaveLength(1)
  })
})

describe('EnvironmentView: Strg+F sucht Sessions, „Alle Sessions“ und „Features“ über dem Baum', () => {
  const ctrlF = (target: EventTarget = window) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))

  it('Strg+F klappt die Seitenleiste auf und setzt den Fokus in die Session-Suche', async () => {
    searchSessions.mockClear()
    const { api } = await view()
    useSidebarStore().setCollapsed(true)
    await nextTick()
    const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(searchSessions).toHaveBeenCalledOnce()
  })

  it('lässt Strg+F in der Feature-Übersicht deren Suche, außer der Fokus steht in der Seitenleiste', async () => {
    searchSessions.mockClear()
    const { wrapper } = await view()
    useWorkflowNavigationStore().showFeatures()
    await nextTick()
    ctrlF()
    await flushPromises()
    expect(searchSessions).not.toHaveBeenCalled()
    ctrlF(wrapper.get('#environment-explorer').element)
    await flushPromises()
    expect(searchSessions).toHaveBeenCalledOnce()
  })

  it('„Alle Sessions“ führt aus den Features ins Raster, „Features“ in die Übersicht', async () => {
    await view()
    const actions = useSidebarActions()
    actions.features()
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    await actions.allSessions()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
  })

  it('das Plus neben „Features“ führt aus dem Raster in die Features und öffnet „Neues Feature“', async () => {
    await view()
    expect(useViewStore().workflowView).toBeUndefined()
    useSidebarActions().newFeature()
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    expect(useWorkflowDialogsStore().current?.kind === 'new-feature').toBe(true)
  })

  it('das Plus neben „Alle Sessions“ öffnet „Neue Session“ über dem Raster, nicht über den Features', async () => {
    await view()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(openDialog).toHaveBeenCalledExactlyOnceWith()
  })

  it('auch aus dem Vollbild einer Datei, die über den Features offen ist', async () => {
    const { wrapper } = await view()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    useWorkflowNavigationStore().showFeatures()
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(wrapper.find('workflow-view-stub').exists()).toBe(false)
    expect(openDialog).toHaveBeenCalledOnce()
  })
})

describe('EnvironmentView: Listen statt des Rasters', () => {
  it('die gezeigte Liste bekommt mit ihrer Überschrift den Fokus, auch per Zurück und Vor', async () => {
    const { wrapper } = await view()
    void useViewStore().navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    const heading = wrapper.get<HTMLHeadingElement>('.archive h1').element
    expect(document.activeElement).toBe(heading)
    expect(heading.tabIndex).toBe(-1)
    // Im Vollbild bleibt der Fokus, wo er ist.
    heading.blur()
    void useViewStore().navigate({ type: 'grid' })
    await flushPromises()
    void useViewStore().navigate({ type: 'page', kind: 'archive' })
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    expect(document.activeElement).not.toBe(heading)
  })
})

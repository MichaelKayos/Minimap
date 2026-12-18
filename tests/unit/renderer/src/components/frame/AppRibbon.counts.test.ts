import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import type { Session } from '@src/shared/session'
import { session } from '@tests/unit/builders'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'
import TitleAttention from '@src/renderer/src/components/frame/TitleAttention.vue'
import { RIBBON_WIDTH } from '@src/renderer/src/frame/sidebar-width'

const folder = '/projekte/demo'
const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()))

const question = (number: number) =>
  message(number, {
    from: 'agent:tester',
    to: ['human:owner'],
    question: { reason: 'Grund', recommendation: 'A', waiting: ['Prüfer'], options: ['A', 'B'] }
  })

const needing = (count: number, more: Partial<Session> = {}) =>
  Array.from({ length: count }, (_, index) => session({ id: `s${index}`, status: 'needs-you', ...more }))

/** Ribbon und Titelzeile an denselben Stores; drei Sessions und zwei Einträge der Inbox brauchen dich. */
async function frame(values: Partial<SettingValues> = {}) {
  const choose = vi.fn<(area: RibbonArea) => Promise<void>>().mockResolvedValue(undefined)
  const { wrapper, pinia, api } = mountWithApp(AppRibbon, {
    props: { environmentPath: folder, choose },
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) },
      inbox: { list: vi.fn().mockResolvedValue(snapshot([question(1), question(2)])) }
    }
  })
  const title = mountWithApp(TitleAttention, { pinia, api }).wrapper
  mounted.push(wrapper, title)
  useSettingsStore().follow()
  useInboxStore().follow()
  useSessionsStore().sessions = needing(3)
  if (values.ribbonExpanded) useSidebarStore().setRibbonExpanded(true)
  await flushPromises()
  return { wrapper, title }
}

type Wrapper = Awaited<ReturnType<typeof frame>>['wrapper']
const badge = (wrapper: Wrapper, area: RibbonArea) => wrapper.find(`#ribbon-${area} .badge`)
const badgeSum = (wrapper: Wrapper) =>
  wrapper.findAll('.badge').reduce((sum, element) => sum + Number(element.text()), 0)
const titleCount = (title: VueWrapper) => Number.parseInt(title.text(), 10) || 0

describe('AppRibbon: Zahl auf dem Symbol, eingeklappt (app-rahmen/69)', () => {
  it('nur die Sessions (am Workspace) und die Inbox tragen eine Zahl; sie ist für Vorleser still, der Name des Knopfs trägt das Wort', async () => {
    const { wrapper } = await frame()
    expect(wrapper.get('nav').classes()).not.toContain('open')
    expect(wrapper.findAll('.badge').map((element) => element.text())).toEqual(['3', '2'])
    expect(badge(wrapper, 'workspace').attributes('aria-hidden')).toBe('true')
    expect(badge(wrapper, 'inbox').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('#ribbon-workspace').attributes('aria-label')).toBe('Workspace, 3 brauchen dich')
    expect(wrapper.get('#ribbon-inbox').attributes('aria-label')).toBe('Inbox, 2 brauchen dich')
    // Eingeklappt steht kein Wort neben dem Symbol: Es steht in der Titelzeile.
    expect(wrapper.find('.word').exists()).toBe(false)
  })

  it('die Zahl liegt im Knopf und verbreitert die 44 px breite Leiste nicht', async () => {
    const { wrapper } = await frame()
    const source = (await import('@src/renderer/src/components/frame/AppRibbon.vue?raw')).default
    const button = (await import('@src/renderer/src/components/frame/RibbonButton.vue?raw')).default
    // Die 44 px kommen aus `RIBBON_WIDTH` (`frame/sidebar-width.ts`) über `--ribbon-width`.
    expect(source).toMatch(/\.ribbon \{[^}]*width: var\(--ribbon-width\);/)
    expect(RIBBON_WIDTH).toBe(44)
    expect(button).toMatch(/\.badge \{\s*position: absolute;/)
    expect(button).toMatch(/\.ribbon-item \{\s*position: relative;/)
    expect(badge(wrapper, 'workspace').element.parentElement?.id).toBe('ribbon-workspace')
  })

  it('ab 10 steht „9+“ auf dem Symbol, das Wort nennt die ganze Zahl', async () => {
    const { wrapper } = await frame()
    useSessionsStore().sessions = needing(12)
    await flushPromises()
    expect(badge(wrapper, 'workspace').text()).toBe('9+')
    expect(wrapper.get('#ribbon-workspace').attributes('aria-label')).toBe('Workspace, 12 brauchen dich')
  })

  it('im schmalen Fenster bleibt die Zahl, auch wenn das Ribbon gemerkt ausgeklappt ist', async () => {
    const { wrapper } = await frame({ ribbonExpanded: true })
    useDrawerStore().narrow = true
    await flushPromises()
    expect(wrapper.findAll('.badge')).toHaveLength(2)
  })
})

describe('AppRibbon: Titelzeile ist die Summe der Zahlen im Ribbon (app-rahmen/69)', () => {
  it('stimmt am Anfang, nach einer Antwort in der Inbox und nach dem Archivieren einer Session', async () => {
    const { wrapper, title } = await frame()
    expect(title.text()).toBe('5 brauchen dich')
    expect(titleCount(title)).toBe(badgeSum(wrapper))

    useInboxStore().snapshot = snapshot([question(1)])
    await flushPromises()
    expect(titleCount(title)).toBe(4)
    expect(titleCount(title)).toBe(badgeSum(wrapper))

    useSessionsStore().sessions = [...needing(2), session({ id: 's2', status: 'needs-you', archived: true })]
    await flushPromises()
    expect(titleCount(title)).toBe(3)
    expect(titleCount(title)).toBe(badgeSum(wrapper))
  })
})

describe('AppRibbon: Wörter unter dem Namen, ausgeklappt (app-rahmen/69)', () => {
  it('Sessions (am Workspace) und Inbox in Amber, keine Zahl auf dem Symbol, Feature Backlog ohne Amber', async () => {
    const { wrapper } = await frame({ ribbonExpanded: true })
    expect(wrapper.get('nav').classes()).toContain('open')
    expect(wrapper.find('.badge').exists()).toBe(false)
    const sessions = wrapper.get('#ribbon-workspace .word')
    expect(sessions.text()).toBe('3 brauchen dich')
    expect(sessions.classes()).toEqual(expect.arrayContaining(['status-word', 'status-needs-you']))
    expect(wrapper.get('#ribbon-inbox .word').classes()).toContain('status-needs-you')
    expect(wrapper.findAll('.status-needs-you')).toHaveLength(2)
    expect(wrapper.find('#ribbon-features .status-word').exists()).toBe(false)
  })

  it('läuft in Blau, wenn keine Session dich braucht', async () => {
    const { wrapper } = await frame({ ribbonExpanded: true })
    useSessionsStore().sessions = [session({ id: 'a', status: 'running' })]
    await flushPromises()
    const word = wrapper.get('#ribbon-workspace .word')
    expect(word.text()).toBe('1 läuft')
    expect(word.classes()).toContain('status-running')
    expect(wrapper.get('#ribbon-workspace').attributes('aria-label')).toBe('Workspace, 1 läuft')
  })
})

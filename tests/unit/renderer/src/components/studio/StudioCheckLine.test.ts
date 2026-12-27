/**
 * Die Zeile „Prüftab“ und der Dialog „Prüftab freigeben“ (design-studio/20, N15,
 * Clickdummy C08): Fähigkeit je Anbieter als Wort, Dialog mit Fakten und Umfang,
 * aktiv mit „Widerrufen“, beendet mit Grund; Belege mit Herkunft, Zeit, Viewport.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import StudioNotesColumn from '@src/renderer/src/components/studio/StudioNotesColumn.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioCheckStore } from '@src/renderer/src/stores/studio-check'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import { emptyStudio } from '@src/shared/studio/model'
import { emptyNotes } from '@src/shared/studio/note'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const proto = 'pr-01m9fh5nt0garhjtdh'
const handoff = 'ho-01m9j8wh4r6m9wcn36'
const note = 'an-01m9j631vryj1tbam6'
const session = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
const source = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const

const sent = (extra: Partial<HandoffRecord> = {}): HandoffRecord => ({
  id: handoff,
  prototype: proto,
  session,
  notes: [note],
  state: 'sent',
  path: `.minimap/studio/handoffs/${handoff}.md`,
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z',
  via: { kind: 'tool' },
  ...extra
})

async function mountStrip(record: HandoffRecord) {
  const { wrapper, api } = mountWithApp(StudioNotesColumn, { attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  await useBrowserTabsStore().openTab(source, { prototypeId: proto })
  useStudioStore().snapshot = {
    ...emptyStudio(1),
    prototypes: [
      {
        kind: 'editable',
        file: `${proto}.json`,
        version: 'v',
        openNotes: 1,
        session,
        id: proto,
        name: 'Kundenliste',
        createdAt: '2026-12-11T09:00:00Z',
        source
      }
    ]
  }
  useStudioNotesStore().snapshot = {
    ...emptyNotes(1),
    notes: [
      {
        kind: 'editable',
        file: `${note}.md`,
        version: 'v',
        id: note,
        prototype: proto,
        createdAt: '2026-12-11T09:00:00Z',
        revision: 1,
        route: '/kunden',
        viewport: { width: 1440, height: 900 },
        review: 'in-review',
        comment: 'Text'
      }
    ]
  }
  useStudioHandoffsStore().snapshot = { revision: 1, handoffs: [record], files: [] }
  await flushPromises()
  return { wrapper, api, check: useStudioCheckStore() }
}

describe('Prüftab freigeben (design-studio/20)', () => {
  it('fremd gestartete Terminal-Session: nicht verfügbar mit Grund und „Neue Session …“', async () => {
    const { wrapper } = await mountStrip(sent({ via: { kind: 'file', reason: 'not-studio-started' } }))
    expect(wrapper.find('[data-check-off]').text()).toBe('nicht verfügbar · nicht aus dem Studio gestartet')
    expect(wrapper.find('[data-check-new-session]').text()).toBe('Neue Session …')
    expect(wrapper.find('[data-check-open]').exists()).toBe(false)
  })

  it('Claude nativ (Lauf aus dem Agenten-Chat): aus, Grund als Wort, ohne „Neue Session …“', async () => {
    const { wrapper } = await mountStrip(sent({ run: 'r1' }))
    expect(wrapper.find('[data-check-off]').text()).toBe('nicht verfügbar · für diesen Anbieter noch nicht')
    expect(wrapper.find('[data-check-new-session]').exists()).toBe(false)
  })

  it('Dialog: Fakten und Umfang; „Freigeben“ öffnet den Prüftab und gibt ihn mit dem Umfang frei', async () => {
    const { wrapper, api } = await mountStrip(sent())
    api.studioCheck.approve.mockResolvedValue({ ok: true })
    await wrapper.find('[data-check-open]').trigger('click')
    const dialog = wrapper.find('.studio-check')
    expect(dialog.find('h1').text()).toBe('Prüftab freigeben')
    const facts = dialog.find('[data-check-facts]').text()
    for (const fact of ['Kundenliste', 'http://localhost:5173/kunden', '15 Minuten', 'frisch, ohne Anmeldungen'])
      expect(facts).toContain(fact)
    expect(dialog.findAll('input[type="radio"]').map((input) => (input.element as HTMLInputElement).checked)).toEqual([
      true,
      false
    ])
    await dialog.find('[data-check-scope="test"]').setValue(true)
    await dialog.find('form').trigger('submit')
    await flushPromises()
    const opened = api.browser.openTab.mock.calls.at(-1)![0]
    expect(opened).toMatchObject({ source, prototypeId: proto, check: true })
    expect(api.studioCheck.approve).toHaveBeenCalledWith({ session, tabId: opened.tabId, scope: 'test' })
    expect(wrapper.find('.studio-check').exists()).toBe(false)
    expect(useBrowserTabsStore().tabs.filter((tab) => tab.check)).toHaveLength(1)
  })

  it('abgewiesen: der Grund als Wort im Dialog', async () => {
    const { wrapper, api } = await mountStrip(sent())
    api.studioCheck.approve.mockResolvedValue({ reason: 'no-identity' })
    await wrapper.find('[data-check-open]').trigger('click')
    await wrapper.find('.studio-check form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-check-problem]').text()).toBe('Session nicht verbunden')
  })

  it('aktiv mit Umfang und „Widerrufen“; beendet mit Grund und „Neu freigeben …“', async () => {
    const { wrapper, api, check } = await mountStrip(sent())
    check.state = { session, tabId: 'bt-1', scope: 'observe', state: 'active', expiresAt: Date.now() + 60_000 }
    await flushPromises()
    expect(wrapper.find('[data-check-state="active"]').text()).toBe('aktiv')
    expect(wrapper.find('[data-check-line]').text()).toContain('Nur beobachten')
    await wrapper.find('[data-check-revoke]').trigger('click')
    expect(api.studioCheck.revoke).toHaveBeenCalled()
    check.state = { ...check.state, state: 'ended', end: 'expired' }
    await flushPromises()
    expect(wrapper.find('[data-check-state="ended"]').text()).toBe('Zugriff beendet · abgelaufen')
    expect(wrapper.find('[data-check-open]').text()).toBe('Neu freigeben …')
  })

  it('Belege aus dem Prüftab an der Rückmeldung: Herkunft, Zeit, Viewport; „im Prüftab geprüft“', async () => {
    const at = '2026-12-12T10:05:00.000Z'
    const evidence = {
      finding: { kind: 'visible' as const, role: 'button', name: 'Kunde anlegen' },
      passed: true,
      origin: 'http://localhost:5173',
      at,
      viewport: { width: 390, height: 844 }
    }
    const { wrapper } = await mountStrip(sent({ reviewed: [note], checks: [evidence] }))
    await wrapper.find('[data-note-row]').trigger('click')
    expect(wrapper.find('[data-agent-note]').exists()).toBe(true)
    const line = wrapper.find('[data-check-evidence] li').text()
    const time = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    for (const part of ['„Kunde anlegen“ sichtbar', 'erfüllt', 'http://localhost:5173', time, '390 × 844'])
      expect(line).toContain(part)
  })
})

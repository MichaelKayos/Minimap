import { useInterviewsStore } from '@src/renderer/src/stores/studio-assistants/interviews'
import { begin } from '@src/renderer/src/studio-assistants/interview'
import { contract } from '@src/shared/contract'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import StudioAssignDialog from '@src/renderer/src/components/studio/StudioAssignDialog.vue'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { dialogRequest } from '@src/renderer/src/sessions/dialog-preset'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemApplyStore } from '@src/renderer/src/stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { emptyDesignSystems } from '@src/shared/studio/design-systems-model'
import type { StudioSnapshot } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const studioSnapshot: StudioSnapshot = {
  revision: 3,
  prototypes: [
    {
      kind: 'editable',
      file: '.minimap/studio/prototypes/pr-01m9k00000000000aa.json',
      version: 'v1',
      id: 'pr-01m9k00000000000aa',
      name: 'Kundenliste',
      createdAt: '2026-12-12T09:00:00.000Z',
      source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' },
      openNotes: 2,
      session: sid('s-1')
    },
    {
      kind: 'newer',
      file: '.minimap/studio/prototypes/pr-01m9k00000000000ab.json',
      version: 'v2',
      id: 'pr-01m9k00000000000ab',
      name: 'Zukunft',
      schemaVersion: 3,
      openNotes: 0
    }
  ],
  problems: [{ file: '.minimap/studio/prototypes/pr-kaputt.json', reason: 'invalid-format' }],
  unset: [{ path: '.scratch/kunden/prototype/karte/clickdummy.html', area: 'kunden', topic: 'karte' }]
}

async function panel(language: 'de' | 'en' = 'de') {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true, language, api: { host: { id: 'win32' } } })
  mounted = wrapper
  useSessionsStore().sessions = [session({ id: 's-1', title: 'Kunden bauen', status: 'free' })]
  useStudioStore().snapshot = studioSnapshot
  await flushPromises()
  return { wrapper, api }
}

describe('Reiter „Studio“ (design-studio/08, Q17)', () => {
  it('zeigt aktive Interviews vor den Prototypen und markiert das gewählte Gespräch', async () => {
    const { wrapper } = await panel()
    const interviews = useInterviewsStore()
    const talk = begin('sam')
    talk.values.idea = 'Ideen sammeln'
    interviews.state.interviews.push(talk)
    interviews.select(talk.id)
    interviews.visible = true
    await flushPromises()
    expect(wrapper.text().indexOf('Aktive Interviews')).toBeLessThan(wrapper.text().indexOf('Kundenliste'))
    const link = wrapper.get('[data-interview-link]')
    expect(link.text()).toContain('Ideen sammeln')
    expect(link.attributes('aria-current')).toBe('true')
  })
  it('zeigt Name, Quelle, Session mit Statuswort und offene Rückmeldungen', async () => {
    const { wrapper } = await panel()
    const rows = wrapper.findAll('[data-studio-prototype]')
    expect(rows[0]!.text()).toContain('Kundenliste')
    expect(rows[0]!.text()).toContain('http://localhost:5173/kunden')
    expect(rows[0]!.text()).toContain('Kunden bauen')
    // Der Status steht sichtbar als Wort, nicht nur als Punkt (wie in „Alle Sessions“).
    const word = rows[0]!.find('.status-word')
    expect(word.text()).toBe('frei')
    expect(word.classes()).not.toContain('visually-hidden')
    expect(rows[0]!.text()).toContain('2 offen')
    expect(rows[1]!.text()).toContain('Mit neuerer Version gespeichert')
    expect(rows[1]!.text()).toContain('ohne Session')
    expect(wrapper.text()).toContain('Nicht eingerichtet (1)')
    expect(wrapper.text()).toContain('kunden · karte')
    expect(wrapper.text()).toContain('Kein gültiges JSON')
  })

  it('spricht Englisch mit denselben Schlüsseln', async () => {
    const { wrapper } = await panel('en')
    // „Prototypes“ benennt die Liste; die Kopfzeile „Studio“ trägt die Seitenleiste (app-rahmen/66).
    expect(wrapper.get('ul.side-items').attributes('aria-label')).toBe('Prototypes')
    expect(wrapper.text()).toContain('2 open')
    expect(wrapper.text()).toContain('Not set up (1)')
  })

  it('wählt beim Klick einen Prototyp und legt einen Clickdummy erst beim Öffnen an', async () => {
    const { wrapper, api } = await panel()
    api.answer(contract.studio.create, () => ({ ok: true }))
    api.answer(contract.browser.restore, () => ({ tabs: [], active: 0, draft: null }))
    api.answer(contract.browser.openTab, () => ({ documentEpoch: 1 }))
    await wrapper.find('[data-studio-prototype]').trigger('click')
    expect(useStudioStore().selected).toBe('pr-01m9k00000000000aa')
    expect(api.studio.create).not.toHaveBeenCalled()
    await wrapper.find('[data-studio-unset]').trigger('click')
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'karte',
        source: { kind: 'file', path: '.scratch/kunden/prototype/karte/clickdummy.html' }
      })
    )
  })

  it('sperrt im Menü einer neueren Fassung Ändern und Entfernen', async () => {
    const { wrapper } = await panel()
    await wrapper.findAll('[data-studio-prototype]')[1]!.trigger('contextmenu')
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Öffnen',
      'Session zuordnen …',
      'Neue Session …',
      'Designsystem wählen …',
      'Entfernen'
    ])
    expect(
      items.slice(1).every((item) => item.getAttribute('aria-disabled') === 'true' || item.hasAttribute('disabled'))
    ).toBe(true)
  })
})

it('öffnet „Designsystem wählen“ aus dem Menü, auch für eine Dev-URL (D6a, D11)', async () => {
  const { wrapper } = await panel()
  await wrapper.findAll('[data-studio-prototype]')[0]!.trigger('contextmenu')
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (one) => one.textContent?.trim() === 'Designsystem wählen …'
  )
  item!.click()
  expect(useStudioDesignSystemApplyStore().choosing).toBe('pr-01m9k00000000000aa')
})

describe('Tastatur im Reiter „Studio“', () => {
  it('wandert mit den Pfeiltasten durch Prototypen und nicht eingerichtete Clickdummies', async () => {
    const { wrapper } = await panel()
    const items = wrapper.findAll<HTMLElement>('[data-studio-prototype], [data-studio-unset]')
    items[0]!.element.focus()
    await items[0]!.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[0]!.element)
    await items[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1]!.element)
    await items[1]!.trigger('keydown', { key: 'ArrowDown' })
    await items[2]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[2]!.element)
    await items[2]!.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[1]!.element)
  })

  it('nimmt Designsysteme und ihre DESIGN.md über den Prototypen in die Pfeiltasten auf (design-systems/05)', async () => {
    const { wrapper } = await panel()
    useStudioDesignSystemsStore().snapshot = {
      ...emptyDesignSystems(2),
      systems: [
        {
          id: 'ds-01m9ka00000000000a',
          folder: '.minimap/studio/design-systems/ds-01m9ka00000000000a',
          hasPreview: true
        }
      ],
      unset: [{ path: 'DESIGN.md' }]
    }
    await flushPromises()
    const system = wrapper.get<HTMLElement>('[data-studio-design-system]')
    const unset = wrapper.get<HTMLElement>('[data-studio-design-unset]')
    system.element.focus()
    await system.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(unset.element)
    await unset.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(wrapper.get('[data-studio-prototype]').element)
  })

  it('lässt andere Tasten und einen Fokus außerhalb der Liste in Ruhe', async () => {
    const { wrapper } = await panel()
    const first = wrapper.find<HTMLElement>('[data-studio-prototype]')
    first.element.focus()
    await first.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(first.element)
    first.element.blur()
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    first.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  it('öffnet einen Prototyp mit Enter und Leertaste und zeigt sein Menü mit der Kontextmenütaste', async () => {
    const { wrapper, api } = await panel()
    api.answer(contract.browser.restore, () => ({ tabs: [], active: 0, draft: null }))
    api.answer(contract.browser.openTab, () => ({ documentEpoch: 1 }))
    const row = wrapper.find('[data-studio-prototype]')
    await row.trigger('keydown', { key: 'Enter' })
    expect(useStudioStore().selected).toBe('pr-01m9k00000000000aa')
    useStudioStore().selected = undefined
    await row.trigger('keydown', { key: ' ' })
    expect(useStudioStore().selected).toBe('pr-01m9k00000000000aa')
    await row.trigger('keydown', { key: 'a' })
    expect(document.querySelector('[role="menuitem"]')).toBeNull()
    await row.trigger('keydown', { key: 'F10', shiftKey: true })
    expect(document.querySelectorAll('[role="menuitem"]').length).toBeGreaterThan(0)
  })

  it('öffnet das Menü auch mit der Taste „Kontextmenü“', async () => {
    const { wrapper } = await panel()
    await wrapper.find('[data-studio-prototype]').trigger('keydown', { key: 'ContextMenu' })
    expect(document.querySelectorAll('[role="menuitem"]').length).toBeGreaterThan(0)
  })
})

it('sperrt eine native Session vor dem Zuordnen und erklärt den Grund', async () => {
  const { wrapper, api } = mountWithApp(StudioAssignDialog, {
    props: { prototypeId: studioSnapshot.prototypes[0]!.id },
    attach: true
  })
  mounted = wrapper
  useSessionsStore().sessions = [session({ id: 's-1', kind: 'native', providerId: 'claude' }), session({ id: 's-2' })]
  await flushPromises()
  expect(wrapper.findAll('input')[0]!.attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('Studio-Rückmeldungen')
  await wrapper.get('form').trigger('submit')
  expect(api.studio.assign).not.toHaveBeenCalled()
  api.answer(contract.studio.assign, () => ({ ok: true }))
  await wrapper.findAll('input')[1]!.setValue()
  await wrapper.get('form').trigger('submit')
  expect(api.studio.assign).toHaveBeenCalledExactlyOnceWith({ id: studioSnapshot.prototypes[0]!.id, session: 's-2' })
})

it('gibt den Fokus nach dem Schließen dorthin zurück, wo er vor „Session zuordnen“ war', () => {
  const { wrapper } = mountWithApp(StudioAssignDialog, {
    props: { prototypeId: studioSnapshot.prototypes[0]!.id },
    attach: true
  })
  // Den Fokus gibt der Browser beim Schließen des Dialogs zurück; happy-dom kann das nicht, darum zählt das Schließen.
  const close = vi.spyOn(wrapper.get('dialog').element as HTMLDialogElement, 'close')
  wrapper.unmount()
  expect(close).toHaveBeenCalledOnce()
})

it('repariert das Anlegen über das Studio, ohne den gestarteten Prozess zu wiederholen', async () => {
  const { wrapper, api } = await panel()
  const studio = useStudioStore()
  studio.follow()
  const prototype = 'pr-01m9k00000000000ac'
  const form = { folder: '', name: 'Neu', prompt: 'Start' }
  api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
  let creates = 0
  api.answer(contract.studio.create, () => (++creates === 1 ? { reason: 'failed' } : { ok: true }))
  api.answer(contract.studio.assign, () => ({ ok: true }))
  await useNewSessionStore().startNewSession(dialogRequest(form, { ...form, prototype, createPrototype: true }))
  await flushPromises()
  expect(api.studio.assign).not.toHaveBeenCalled()
  await wrapper.get('[data-retry-assignment]').trigger('click')
  await flushPromises()
  expect(api.newSession.start).toHaveBeenCalledTimes(1)
  expect(api.studio.assign).toHaveBeenCalledExactlyOnceWith({ id: prototype, expected: null, session: 'neu' })
  expect(wrapper.find('[data-retry-assignment]').exists()).toBe(false)
})

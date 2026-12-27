import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { parse } from 'valibot'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeContextDetails from '@src/renderer/src/components/sessions/NativeContextDetails.vue'
import NativeContextUsage from '@src/renderer/src/components/sessions/NativeContextUsage.vue'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import type { SessionId } from '@src/shared/brands'
import { nativeSnapshot } from '@src/shared/sessions/native-session'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const config = { cwd: '/repo', model: 'gross', effort: null, profile: 'read-only' }
function snapshot(providerId: string, contextUsage?: object) {
  return parse(nativeSnapshot, {
    sessionId,
    providerId,
    accountId: 'konto',
    threadId: 'thread',
    sequence: 3,
    phase: 'free',
    lastRun: { runId: 'run', config, result: { kind: 'completed' } },
    ...(contextUsage ? { contextUsage } : {})
  })
}
const text = (value: string) => value.replace(/\s+/g, ' ')
function usage(state: ReturnType<typeof snapshot>, model = 'gross') {
  const draft = { ...newDraft(), options: { model, effort: null, profile: 'read-only' as const } }
  return mountWithApp(NativeContextUsage, { props: { snapshot: state, draft } }).wrapper
}

describe('Kontextmessung im Popover', () => {
  it.each(['claude', 'codex'])('zeigt bei %s Herkunft, Modell und unbekannte Anteile', (provider) => {
    const reported = { used: 72000, limit: 100000, origin: 'reported', model: 'gross', current: true }
    const view = usage(snapshot(provider, reported))
    expect(text(view.text())).toContain('72.000 von 100.000 Tokens · 28.000 frei')
    expect(view.get('.origin').text()).toBe('Gemeldet')
    expect(view.get('[role=status]').text()).toBe('Kontext füllt sich')
    const parts = view.get('.parts').text()
    for (const name of ['Anweisungen', 'Skills', 'Dateien', 'Gespräch']) expect(parts).toContain(name + 'Unbekannt')
    expect(view.text()).not.toMatch(/Kosten|Abrechnung|€|\$/)
    view.unmount()
  })

  it.each(['claude', 'codex'])('zeigt bei %s nach Wiederanbindung den letzten Wert ohne Prozent', (provider) => {
    const known = { used: 96000, limit: 100000, origin: 'estimated', model: 'gross', current: false }
    const view = usage(snapshot(provider, known))
    expect(view.get('.origin').text()).toBe('Zuletzt bekannt')
    expect(view.get('.caption b').text()).toBe('—')
    expect(view.find('meter').exists()).toBe(false)
    expect(view.find('[role=status]').exists()).toBe(false)
    expect(text(view.text())).toContain('96.000 von 100.000 Tokens')
    expect(view.text()).not.toContain('frei')
    view.unmount()
  })

  it('kennzeichnet eine Schätzung und entwertet sie für ein anderes Modell', () => {
    const estimated = { used: 86000, limit: 100000, origin: 'estimated', model: 'gross', current: true }
    const same = usage(snapshot('claude', estimated))
    expect(same.get('.origin').text()).toBe('Geschätzt')
    expect(same.get('[role=status]').text()).toBe('Verdichtung oder Übergabe empfohlen')
    same.unmount()
    const other = usage(snapshot('claude', estimated), 'klein')
    expect(other.get('.origin').text()).toBe('Unbekannt')
    expect(other.text()).toContain('klein')
    expect(other.text()).not.toContain('86.000')
    other.unmount()
  })

  it('zeigt gemeldete Anteile und lässt fehlende unbekannt', () => {
    const parts = { files: 3400, conversation: 12000 }
    const reported = { used: 20000, limit: 100000, origin: 'reported', model: 'gross', current: true, parts }
    const view = usage(snapshot('codex', reported))
    const list = view.get('.parts').text()
    expect(list).toContain('Dateien3.400')
    expect(list).toContain('Gespräch12.000')
    expect(list).toContain('AnweisungenUnbekannt')
    view.unmount()
  })
})

it('folgt den gespeicherten Schwellen für die Hinweise', async () => {
  const reported = { used: 72000, limit: 100000, origin: 'reported', model: 'gross', current: true }
  const draft = { ...newDraft(), options: { model: 'gross', effort: null, profile: 'read-only' as const } }
  const { wrapper, api } = mountWithApp(NativeContextUsage, { props: { snapshot: snapshot('codex', reported), draft } })
  useSettingsStore().follow()
  await flushPromises()
  expect(wrapper.get('[role=status]').text()).toBe('Kontext füllt sich')
  api.emit('settings.changed', { key: 'contextThresholds', value: [50, 60, 72] })
  await flushPromises()
  expect(wrapper.get('[role=status]').text()).toBe('Nur wenig Kontext verfügbar')
  api.emit('settings.changed', { key: 'contextThresholds', value: [80, 90, 95] })
  await flushPromises()
  expect(wrapper.find('[role=status]').exists()).toBe(false)
  wrapper.unmount()
})

describe('Entwurfsbezüge im Kontext', () => {
  function details(viewOnly = false) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const draft = useNativeChatStore().draftFor(sessionId as SessionId)
    draft.text = 'Bitte /review ansehen'
    draft.quote = 'Zitat aus dem Verlauf'
    draft.references = [
      { kind: 'file', entry: 'src/a.ts' },
      { kind: 'skill', id: 'review' },
      { kind: 'file', entry: 'src/b.ts' }
    ] as typeof draft.references
    const mounted = mountWithApp(NativeContextDetails, {
      attach: true,
      pinia,
      props: { snapshot: snapshot('codex'), draft, viewOnly }
    })
    return { ...mounted, draft }
  }

  it('entfernt per Tastatur nur aus dem ungesendeten Entwurf und hält den Fokus in der Liste', async () => {
    const { wrapper, draft, api } = details()
    const buttons = () => wrapper.findAll<HTMLButtonElement>('.remove')
    expect(buttons().map((item) => item.attributes('aria-label'))).toEqual([
      'Zitat aus dem Entwurf entfernen',
      'src/a.ts aus dem Entwurf entfernen',
      'src/b.ts aus dem Entwurf entfernen'
    ])
    buttons()[1]!.element.focus()
    await buttons()[1]!.trigger('click')
    await flushPromises()
    expect(draft.references).toEqual([
      { kind: 'skill', id: 'review' },
      { kind: 'file', entry: 'src/b.ts' }
    ])
    expect(draft.text).toBe('Bitte /review ansehen')
    expect(document.activeElement?.closest('li')?.textContent).toContain('b.ts')
    await buttons()[0]!.trigger('click')
    await flushPromises()
    expect(draft.quote).toBe('')
    expect(api.native.saveDraft).not.toHaveBeenCalled()
    expect(api.native.start).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('bietet im Beobachtermodus kein Entfernen an', () => {
    const { wrapper } = details(true)
    expect(wrapper.findAll('.remove')).toHaveLength(0)
    wrapper.unmount()
  })
})

import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import NativeWorkspace from '@src/renderer/src/components/sessions/NativeWorkspace.vue'
import NativeVerification from '@src/renderer/src/components/sessions/NativeVerification.vue'
import NativeChatHeader from '@src/renderer/src/components/sessions/NativeChatHeader.vue'
import type { NativeSessionAction } from '@src/shared/pane-menu-commands'
import { h } from 'vue'
const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'claude',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const sessionId = snapshot.sessionId
const mounted: { unmount(): void }[] = []
afterEach(async () => {
  await vi.dynamicImportSettled()
  for (const m of mounted.splice(0)) m.unmount()
})
function desk(api: FakeApiOverrides = {}) {
  const draft = newDraft()
  draft.text = 'Behalten'
  const props = { draft, snapshot, cwd: '/local', title: 'Chat', capabilities: undefined, disabled: false }
  const { wrapper } = mountWithApp(NativeWorkspace, {
    api,
    props: { ...props, busy: false, sessionId, planPanel: undefined },
    slots: {
      default: () => h(NativeChatHeader, { ...props, sessionId, status: 'free', viewOnly: false, rows: [] })
    },
    stubs: {
      NativeChangesDialog: true,
      NativeTeam: true,
      NativePreview: true,
      NativeContext: true,
      NativeChatIdentity: true
    },
    attach: true
  })
  mounted.push(wrapper)
  const settings = useSettingsStore()
  const sidebar = useRightSidebarStore()
  // Über das ⋯ des Feldes in der Kopfzeile (native-agent-sessions/80).
  async function show(name: NativeSessionAction) {
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command=pane-native-' + name + ']').trigger('click')
    await flushPromises()
  }
  return { settings, wrapper, sidebar, show, draft }
}
it('wechselt die Begleitfläche und behält den Entwurf beim Ausblenden', async () => {
  const { wrapper, show, draft, settings } = desk()
  await show('preview')
  expect(settings.values.nativeCompanions[sessionId]).toBe('preview')
  await wrapper.get('[data-companion=changes]').trigger('click')
  expect(settings.values.nativeCompanions[sessionId]).toBe('changes')
  await wrapper.get('.fold').trigger('click')
  await wrapper.get('.restore-desk').trigger('click')
  await wrapper.get('[data-companion=team]').trigger('click')
  expect(settings.values.nativeCompanions[sessionId]).toBe('team')
  expect(draft.text).toBe('Behalten')
  await wrapper.setProps({ disabled: true })
  expect(wrapper.find('.native-desk').exists()).toBe(false)
})
it('stellt die Auswahl ohne automatischen Seitenaufruf wieder her und öffnet das Terminal im Arbeitsordner', async () => {
  const { wrapper, sidebar, settings, show } = desk()
  const create = vi.spyOn(sidebar, 'createChatShell').mockImplementation(() => {})
  settings.set('nativeCompanions', { [sessionId]: 'preview' })
  await flushPromises()
  expect(wrapper.get('[data-companion=preview]').attributes('aria-pressed')).toBe('true')
  await show('terminal')
  expect(create).toHaveBeenCalledWith('/local')
})
it('übernimmt nur das Ziel und die Modellwahl und widerruft beim Ausblenden', async () => {
  const draft = newDraft()
  draft.options = { model: 'm', profile: 'approval', shell: true, effort: null }
  const verifyPreview = vi.fn().mockResolvedValue({ value: 'done' })
  const preview = vi.fn().mockResolvedValue({ reason: 'missing' })
  const { wrapper } = mountWithApp(NativeVerification, {
    props: {
      draft,
      snapshot,
      hidden: false,
      agent: { grantId: 'grant', scope: 'observe', tabId: 'tab', history: [], tools: [], expiresAt: Date.now() + 1000 }
    },
    api: { native: { verifyPreview, preview } }
  })
  mounted.push(wrapper)
  await wrapper.get('form').trigger('submit')
  expect(verifyPreview).not.toHaveBeenCalled()
  await wrapper.get('input').setValue('Prüfen')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(verifyPreview).toHaveBeenCalledWith({
    sessionId,
    grantId: 'grant',
    model: 'm',
    effort: null,
    sequence: 1,
    goal: 'Prüfen'
  })
  await wrapper.setProps({ hidden: true })
  expect(preview).toHaveBeenCalledWith({ sessionId, action: { kind: 'revoke' } })
  expect(draft.options.shell).toBe(true)
})
it('behält den Reiter Umgebung nach dem Neueinhängen und wechselt von dort zu den Änderungen', async () => {
  const first = desk()
  first.settings.set('nativeCompanions', { [sessionId]: 'team' })
  await flushPromises()
  await first.wrapper.get('[data-companion=environment]').trigger('click')
  expect(first.settings.values.nativeCompanions[sessionId]).toBe('environment')
  const saved = { ...first.settings.values.nativeCompanions }
  first.wrapper.unmount()
  const file = { entry: 'a.ts', sequence: 1, origin: 'agent', state: 'added', version: 'v' }
  const changes = vi.fn().mockResolvedValue({
    value: parse(nativeChangesResult, {
      cwd: '/local',
      partial: false,
      turns: [],
      files: [{ ...file, before: null, after: 'x', hunks: [{ start: 1, removed: [], added: ['x'] }], actions: [] }]
    })
  })
  const again = desk({ native: { changes } })
  again.settings.set('nativeCompanions', saved)
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(again.wrapper.get('[data-companion=environment]').attributes('aria-pressed')).toBe('true')
  await again.wrapper.get('[data-row=review]').trigger('click')
  expect(again.wrapper.get('[data-companion=changes]').attributes('aria-pressed')).toBe('true')
  expect(again.settings.values.nativeCompanions[sessionId]).toBe('changes')
})

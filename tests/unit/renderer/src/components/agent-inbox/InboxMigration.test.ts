import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import InboxMigration from '@src/renderer/src/components/agent-inbox/InboxMigration.vue'
import { mountWithApp } from '@tests/unit/mount'

const messageId = 'f5163bae-6909-43bd-bcd1-b8d667981722'
let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

// Den Einstieg gibt das Menü der Kopfzeile (app-rahmen/88, InboxToolbar.test.ts); hier Dialog und Ergebnis.
it('übernimmt eine Migration nur nach einer ausdrücklichen Bestätigung', async () => {
  const token = 'c'.repeat(64)
  const preview = {
    state: 'preview',
    token,
    threads: 1,
    messages: 2,
    profiles: 1,
    legacyDocuments: 4,
    openQuestions: [messageId],
    orphaned: [],
    running: [],
    missingJournal: true
  } as const
  const migrate = vi.fn().mockResolvedValueOnce(preview).mockResolvedValueOnce({ state: 'migrated', token })
  const { wrapper } = mountWithApp(InboxMigration, { api: { inbox: { migrate } }, attach: true })
  mounted = wrapper
  await (wrapper.vm as unknown as { open(): Promise<void> }).open()
  await flushPromises()
  expect(migrate).toHaveBeenCalledExactlyOnceWith({ action: 'preview' })
  expect(wrapper.get('.migration').text()).toContain('Journal fehlt')
  await wrapper.get('.migration .primary').trigger('click')
  await flushPromises()
  expect(migrate).toHaveBeenLastCalledWith({ action: 'confirm', token })
  expect(wrapper.text()).toContain('V2 aktiv')
})

import { it, expect, vi, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { gitStatus } from '@src/shared/sessions/native-git'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import NativeGitDialog from '@src/renderer/src/components/sessions/NativeGitDialog.vue'
const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'fake',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const state = parse(gitStatus, {
  cwd: '/repo',
  branch: 'feature/test',
  head: '1'.repeat(40),
  version: 'c'.repeat(64),
  staged: ['src/test.ts'],
  repository: 'example/repo',
  bases: ['main', 'develop'],
  base: 'main',
  remoteBase: true,
  comparison: { ancestor: '2'.repeat(40), files: [{ entry: 'src/test.ts', added: 4, removed: 1 }], partial: false },
  subject: 'Feature'
})
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})
async function setup() {
  const action = vi.fn().mockResolvedValue({ value: { action: 'push' } })
  const status = vi.fn().mockResolvedValue({ value: state })
  const ctx = mountWithApp(NativeGitDialog, {
    props: { snapshot, disabled: false },
    api: { native: { gitStatus: status, gitAction: action } },
    attach: true
  })
  mounted.push(ctx.wrapper)
  const draft = useNativeChatStore().draftFor(snapshot.sessionId)
  await flushPromises()
  const click = async (selector: string) => {
    await ctx.wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  return { ...ctx, action, status, draft, click }
}
it('schlägt eine Nachricht vor und verlangt eine eigene Bestätigung für den Indexstand', async () => {
  const { wrapper, action, click } = await setup()
  expect(wrapper.text()).toContain('feature/test')
  expect(wrapper.get('textarea').element.value).toContain('src/test.ts')
  await wrapper.get('textarea').setValue('Bitte prüfen')
  await click('.dialog-actions button')
  expect(action).not.toHaveBeenCalled()
  expect(wrapper.get('textarea').attributes()).toHaveProperty('readonly')
  await click('.dialog-actions button')
  expect(action).not.toHaveBeenCalled()
  action.mockResolvedValue({ value: { action: 'commit', hash: 'a'.repeat(40) } })
  await click('.dialog-actions button')
  await click('.dialog-actions .primary')
  expect(action).toHaveBeenCalledExactlyOnceWith({
    sessionId: snapshot.sessionId,
    action: 'commit',
    base: 'main',
    version: state.version,
    confirmed: true,
    message: 'Bitte prüfen'
  })
  expect(wrapper.emitted('changed')).toHaveLength(1)
})
it('wechselt die Vergleichsbasis, verlangt Push und Pull Request getrennt und zeigt fehlenden Zugriff', async () => {
  const { wrapper, action, click, status } = await setup()
  status.mockResolvedValue({ value: { ...state, base: 'develop' } })
  await wrapper.get('select').setValue('develop')
  await flushPromises()
  expect(status).toHaveBeenLastCalledWith({ sessionId: snapshot.sessionId, base: 'develop' })
  await click('.tabs button:nth-child(2)')
  await click('.dialog-actions button')
  expect(action).not.toHaveBeenCalled()
  await click('.dialog-actions .primary')
  expect(action).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: 'push', base: 'develop' }))
  await click('.tabs button:nth-child(3)')
  await wrapper.get('input').setValue('Ziel')
  await wrapper.get('textarea').setValue('Pläne')
  await click('.dialog-actions button')
  expect(action).toHaveBeenCalledTimes(1)
  action.mockResolvedValueOnce({ reason: 'signed-out' })
  await click('.dialog-actions .primary')
  expect(action).toHaveBeenLastCalledWith(
    expect.objectContaining({ action: 'create', title: 'Ziel', body: 'Pläne', base: 'develop' })
  )
  expect(wrapper.get('[role=alert]').text()).toContain('GitHub-CLI')
})
it('ergänzt nur ausgewählte Zitate im ungesendeten Entwurf', async () => {
  const { action, click, api, draft, wrapper } = await setup()
  draft.text = 'Aktuell'
  action.mockResolvedValueOnce({
    value: {
      action: 'feedback',
      number: 2,
      partial: true,
      items: [
        { kind: 'check', heading: 'Build', body: 'Fehler' },
        { kind: 'review', heading: 'Kommentar', body: 'Hinweis' }
      ]
    }
  })
  await click('.tabs button:last-child')
  await click('.dialog-actions button')
  expect(wrapper.text()).toContain('Hinweis')
  await wrapper.get('input[type=checkbox]').setValue(true)
  await click('.content .primary')
  expect(draft.text).toContain('Aktuell')
  expect(draft.text).toContain('> Build\n> Fehler')
  expect(draft.text).not.toContain('Hinweis')
  expect(api.native.start).not.toHaveBeenCalled()
  expect(wrapper.emitted('draft')).toHaveLength(1)
})
it('sperrt den letzten Schritt auch bei nachträglich verlorenem Schreibrecht', async () => {
  const { wrapper, action, click } = await setup()
  await click('.dialog-actions button')
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('.dialog-actions .primary').attributes()).toHaveProperty('disabled')
  expect(action).not.toHaveBeenCalled()
})

import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { nativeChangesResult, type ChangeQuery } from '@src/shared/sessions/native-changes'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import NativeChangesDialog from '@src/renderer/src/components/sessions/NativeChangesDialog.vue'
import NativeChanges from '@src/renderer/src/components/sessions/NativeChanges.vue'

const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'fake',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const sample = {
  entry: 'a.ts',
  sequence: 1,
  origin: 'agent',
  state: 'modified',
  version: 'first',
  actions: ['revert'],
  before: 'old\nbase\nfirst\nend',
  after: 'new\nmore\nbase\nnext\nend',
  hunks: [
    { start: 1, removed: ['old'], added: ['new', 'more'] },
    { start: 3, removed: ['first'], added: ['next'] }
  ]
}
function response(files: object[] = [sample], partial = false) {
  return {
    value: parse(nativeChangesResult, {
      cwd: 'C:/repo',
      partial,
      files,
      turns: [
        { commandId: 'early', prompt: 'Prüfe' },
        { commandId: 'latest', prompt: 'Ändere' }
      ]
    })
  }
}
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})
async function setup(files?: object[]) {
  const changes = vi.fn().mockResolvedValue(response(files))
  const changeFile = vi.fn().mockResolvedValue({ value: true })
  const ctx = mountWithApp(NativeChangesDialog, {
    props: { snapshot, disabled: false },
    api: { native: { changes, changeFile } },
    attach: true
  })
  mounted.push(ctx.wrapper)
  const draft = useNativeChatStore().draftFor(snapshot.sessionId)
  await flushPromises()
  const click = async (selector: string) => {
    await ctx.wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  const comment = async (body: string, selector = '.after .gutter', end?: number) => {
    await click(selector)
    if (end) await ctx.wrapper.get('input').setValue(end)
    await ctx.wrapper.get('textarea').setValue(body)
    await ctx.wrapper.get('form').trigger('submit')
    await flushPromises()
  }
  return { ...ctx, changes, changeFile, draft, click, comment }
}

it('zeigt den Umfang der letzten abgeschlossenen Session am Einstieg', async () => {
  const changes = vi.fn().mockResolvedValue(response())
  const { wrapper } = mountWithApp(NativeChanges, {
    props: { snapshot, disabled: false },
    api: { native: { changes } }
  })
  mounted.push(wrapper)
  await flushPromises()
  expect(wrapper.get('.added').text()).toBe('+3')
  expect(wrapper.get('.removed').text()).toBe('−2')
  expect(changes).toHaveBeenCalledTimes(1)
  await wrapper.setProps({ snapshot: { ...snapshot, sequence: 2 } })
  expect(changes).toHaveBeenCalledTimes(1)
})

it('bindet Prüfhaken an Version, Ansicht und Auftrag und prüft beim Aktualisieren neu', async () => {
  const { wrapper, changes, click } = await setup()
  useEnvironmentStore().environment = { name: 'Repo', path: 'C:/repo' }
  await click('.mark')
  expect(wrapper.get('.mark').attributes('aria-pressed')).toBe('true')
  expect(wrapper.get('.controls').text()).toContain('Datei öffnen')
  await click('.scope button')
  expect(wrapper.get('select').element.value).toBe('latest')
  expect(wrapper.get('.mark').attributes('aria-pressed')).toBe('false')
  await wrapper.get('select').setValue('early')
  await flushPromises()
  expect(changes).toHaveBeenLastCalledWith({ sessionId: snapshot.sessionId, scope: 'turn', commandId: 'early' })
  await click('.mark')
  changes.mockResolvedValue(response([{ ...sample, version: 'second' }], true))
  await click('.dialog-heading button')
  expect(wrapper.get('.mark').attributes('aria-pressed')).toBe('false')
  expect(wrapper.get('[role=status]').text()).toContain('unvollständig')
})

it('fügt mehrere Kommentare mit Fassung und Zeilenbereich an einen bestehenden Entwurf an', async () => {
  const { wrapper, draft, click, comment, api } = await setup([sample, { ...sample, entry: 'b.ts' }])
  draft.text = 'Bitte prüfen'
  await click('.detail .segmented button:last-child')
  expect(wrapper.findAll('.split')).toHaveLength(2)
  await comment('Bereich prüfen', '.after .gutter', 2)
  await click('.file:last-child')
  await comment('Vorher erhalten', '.before .gutter')
  expect(wrapper.get('.comments summary').text()).toContain('(2)')
  await click('.dialog-actions .primary')
  expect(draft.text).toContain('Bitte prüfen')
  expect(draft.text).toContain('a.ts:1–2 (Nachher)\n> new\n> more\nBereich prüfen')
  expect(draft.text).toContain('b.ts:1 (Vorher)\n> old\nVorher erhalten')
  expect(wrapper.emitted('close')).toEqual([[true]])
  expect(api.native.start).not.toHaveBeenCalled()
})

it('behält Kommentare und Entwurf bei einer zwischenzeitlichen Änderung und fragt vor dem Verwerfen nach', async () => {
  const { wrapper, draft, changes, click, comment } = await setup()
  draft.text = 'Bestehend'
  await comment('Bitte ändern')
  changes.mockResolvedValue(response([{ ...sample, version: 'changed' }]))
  await click('.dialog-actions .primary')
  expect(wrapper.get('[role=alert]').text()).toContain('geändert')
  expect(draft.text).toBe('Bestehend')
  await click('.close')
  expect(wrapper.emitted('close')).toBeUndefined()
  await click('.dialog-actions .button')
  await click('.close')
  await click('.dialog-actions .danger')
  expect(wrapper.emitted('close')).toEqual([[false]])
})

it('setzt nur nach Bestätigung den ausgewählten Abschnitt zurück und lädt nach Ablehnung neu', async () => {
  const { wrapper, click, changeFile, changes } = await setup()
  await click('.file-actions .action')
  expect(wrapper.get('.confirm').text()).toContain('Ganze Datei')
  await click('.dialog-actions button')
  expect(changeFile).not.toHaveBeenCalled()
  await click('.hunk:last-child .action')
  expect(wrapper.get('.confirm').text()).toContain('Abschnitt 2')
  changeFile.mockResolvedValue({ reason: 'invalid-input' })
  changes.mockResolvedValue(response([{ ...sample, actions: [], origin: 'mixed' }]))
  await click('.dialog-actions .danger')
  expect(changeFile).toHaveBeenCalledExactlyOnceWith({
    sessionId: snapshot.sessionId,
    scope: 'session',
    action: 'revert',
    version: 'first',
    entry: 'a.ts',
    hunk: 1
  })
  expect(wrapper.find('.action').exists()).toBe(false)
  expect(wrapper.get('[role=alert]').text()).toContain('fehlgeschlagen')
})

it('trennt Index und Arbeitsdatei mit gleichem Pfad und übergibt die richtige Fassung', async () => {
  const { wrapper, click, changes, changeFile } = await setup()
  changes.mockImplementation(({ scope }: ChangeQuery) =>
    scope === 'worktree'
      ? response([
          { ...sample, actions: ['stage'], origin: 'workspace' },
          { ...sample, actions: ['unstage'], origin: 'workspace', version: 'staged' }
        ])
      : response()
  )
  await click('.scope button:last-child')
  await click('.file:last-child')
  await click('.file-actions .action')
  await click('.dialog-actions .primary')
  expect(changeFile).toHaveBeenCalledWith({
    sessionId: snapshot.sessionId,
    scope: 'worktree',
    action: 'unstage',
    entry: 'a.ts',
    version: 'staged'
  })
  expect(wrapper.get('[role=status]').text()).toContain('aufgehoben')
})

it('sperrt Änderungen bei fehlendem Zugriff und nach fehlgeschlagenem Abgleich', async () => {
  const { wrapper, click, changes, changeFile } = await setup()
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('.action').attributes()).toHaveProperty('disabled')
  await wrapper.setProps({ disabled: false })
  changes.mockRejectedValueOnce(Error('offline'))
  await click('.dialog-heading button')
  expect(wrapper.get('[role=alert]').text()).toContain('geladen')
  expect(wrapper.get('.action').attributes()).toHaveProperty('disabled')
  expect(changeFile).not.toHaveBeenCalled()
  await click('.dialog-heading button')
  expect(wrapper.get('.action').attributes()).not.toHaveProperty('disabled')
})

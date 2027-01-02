import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import * as v from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { inboxSnapshotSchema } from '@src/shared/agent-inbox/model'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import InboxJobTarget from '@src/renderer/src/components/agent-inbox/InboxJobTarget.vue'
import InboxJobs from '@src/renderer/src/components/agent-inbox/InboxJobs.vue'
import { usePageFiltersStore } from '@src/renderer/src/stores/page-filters'
import { useViewStore } from '@src/renderer/src/stores/view'

const deliveryId = '76419070-e997-42a8-88e2-f06c5ff374c4'
const threadId = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const messageId = 'f5163bae-6909-43bd-bcd1-b8d667981722'
const createdAt = '2026-12-11T08:13:00Z'
const recipient = 'agent:reviewer'
const fingerprint = 'a'.repeat(64)
const from = 'human:owner'
const row = { deliveryId, threadId, messageId, recipient, fingerprint, revision: 1, state: 'queued' }

function show(state = 'queued', lifecycle = 'open', kind = 'assignment') {
  const change = vi.fn().mockResolvedValue({ value: { ...row, state: 'declined', revision: 3 } })
  const list = vi.fn().mockResolvedValue({ value: [{ ...row, state }] })
  const { wrapper, pinia } = mountWithApp(InboxJobs, { api: { inboxJobs: { change, list } } })
  useInboxStore(pinia).snapshot = v.parse(inboxSnapshotSchema, {
    baseline: 1,
    revision: 1,
    diagnostics: [],
    profiles: [],
    threads: [
      {
        id: threadId,
        createdAt,
        title: 'Prüfung',
        createdBy: from,
        participants: [from, recipient],
        body: '',
        lifecycle,
        messages: [
          {
            id: messageId,
            threadId,
            createdAt,
            kind,
            from,
            to: [recipient],
            body:
              kind === 'handoff'
                ? '## Kontext\n[Dokument](./src/x.ts)\n## Mitte\n`<Foo>` in __init__.py\n## Ziel\nText'
                : '**Zusammenfassung** prüfen\n\n- Erster Schritt\n- Zweiter Schritt',
            expectsResponse: true,
            correlationId: messageId,
            fingerprint,
            isNew: true,
            schemaVersion: 2
          }
        ]
      }
    ]
  })
  return { wrapper, change, pinia }
}

it('öffnet die Auftragsdetails und verlangt einen Grund vor der Ablehnung', async () => {
  const { wrapper, change } = show()
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  expect(wrapper.get('dialog .message-body strong').text()).toBe('Zusammenfassung')
  expect(wrapper.findAll('dialog .message-body li')).toHaveLength(2)
  await wrapper.get('dialog select').setValue('decline')
  expect(wrapper.get('[data-apply]').attributes('disabled')).toBeDefined()
  await wrapper.get('dialog textarea').setValue('Kein Zugriff')
  await wrapper.get('[data-apply]').trigger('click')
  await flushPromises()
  expect(change).toHaveBeenCalledWith({ deliveryId, revision: 1, action: { kind: 'decline', note: 'Kein Zugriff' } })
  expect(wrapper.text()).toContain('Abgelehnt')
  wrapper.unmount()
})

it('löst den unklaren Ausgang nur mit begründeter Bestätigung auf', async () => {
  const { wrapper, change } = show('uncertain')
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  expect(wrapper.find('dialog select').exists()).toBe(false)
  await wrapper.get('dialog textarea').setValue('Ausführung beendet')
  expect(wrapper.get('[data-apply]').attributes('disabled')).toBeDefined()
  await wrapper.get('dialog input[type=checkbox]').setValue(true)
  await wrapper.get('[data-apply]').trigger('click')
  await flushPromises()
  expect(change).toHaveBeenCalledWith({
    deliveryId,
    revision: 1,
    action: { kind: 'resolve', confirmed: true, note: 'Ausführung beendet' }
  })
  wrapper.unmount()
})
it('bietet nach dem Scheitern nur neuen Auftrag, Abschluss und Neuzuweisung an', async () => {
  const { wrapper, change } = show('failed')
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  const options = wrapper.findAll('dialog select option').map((option) => option.text())
  expect(options).toEqual(['Erneut beauftragen', 'Erledigen', 'Neu zuweisen'])
  await wrapper.get('dialog textarea').setValue('Noch einmal')
  await wrapper.get('[data-apply]').trigger('click')
  await flushPromises()
  expect(change).toHaveBeenCalledWith({
    deliveryId,
    revision: 1,
    action: { kind: 'reassign', target: recipient, note: 'Noch einmal', confirmed: true }
  })
  wrapper.unmount()
})
it('klärt einen unklaren Auftrag auch im archivierten Chat, einen gescheiterten dort nicht', async () => {
  for (const [state, open] of [
    ['uncertain', true],
    ['failed', false]
  ] as const) {
    const { wrapper } = show(state, 'archived')
    await flushPromises()
    await wrapper.get('tbody button').trigger('click')
    expect(wrapper.find('[data-apply]').exists(), state).toBe(open)
    wrapper.unmount()
  }
})
it('behält bei unklarem Ausgang den Sprung zum Ursprung', async () => {
  const { wrapper } = show('uncertain')
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  expect(wrapper.get('[data-apply]').attributes('disabled')).toBeDefined()
  await wrapper.get('[data-origin]').trigger('click')
  expect(wrapper.emitted('open')).toEqual([[threadId, messageId]])
  wrapper.unmount()
})

it('schließt Absender und bisherige Ziele aus und lässt nur genehmigte Empfänger der Weitergabe zu', async () => {
  const item = message(7, { from: 'agent:tester', to: ['agent:architekt'], kind: 'assignment' })
  const data = snapshot([item])
  const [ownerProfile, sender, reviewer] = data.profiles
  if (!ownerProfile || !sender || !reviewer) throw new Error('Testprofile fehlen')
  sender.allowedTargets = ['human:owner', 'agent:pruefer']
  reviewer.activation = 'disabled'
  const { wrapper, pinia } = mountWithApp(InboxJobTarget, { props: { message: item, modelValue: '' } })
  const store = useInboxStore(pinia)
  store.snapshot = data
  await flushPromises()
  expect(wrapper.get('select').attributes('disabled')).toBeDefined()
  const mailbox = { ...reviewer, provider: 'mailbox' as const }
  const other = { ...ownerProfile, id: 'team', name: 'Team' }
  store.snapshot = { ...data, profiles: [ownerProfile, sender, mailbox, other] }
  await flushPromises()
  const choices = () => wrapper.findAll('option').map((option) => option.attributes('value'))
  expect(choices()).toEqual(['agent:pruefer'])
  await wrapper.get('select').setValue('agent:pruefer')
  expect(wrapper.emitted('update:modelValue')).toEqual([['agent:pruefer']])
  await wrapper.setProps({ message: { ...item, from: 'human:owner' } })
  expect(choices()).toEqual(['agent:tester', 'agent:pruefer', 'agent:team'])
  wrapper.unmount()
})

it('Strg+F fokussiert auf dem Reiter „Aufträge“ das eigene Suchfeld, solange die Inbox vorn liegt (suche/07)', async () => {
  const list = vi.fn().mockResolvedValue({ value: [] })
  const { wrapper, pinia } = mountWithApp(InboxJobs, { api: { inboxJobs: { list } }, attach: true })
  const search = wrapper.get('input[type="search"]')
  expect(search.attributes('aria-keyshortcuts')).toBe('Control+F')
  expect(wrapper.get('.search-field kbd').text()).toBe('Ctrl+F')
  expect(usePageFiltersStore(pinia).has('inbox')).toBe(true)
  await useViewStore(pinia).navigate({ type: 'page', kind: 'inbox' })
  const field = document.createElement('input')
  document.body.append(field)
  const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
  field.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
  await flushPromises()
  expect(document.activeElement).toBe(search.element)
  field.remove()
  wrapper.unmount()
  expect(usePageFiltersStore(pinia).has('inbox')).toBe(false)
})

it('öffnet die Übergabe vollständig und fokussiert den Ursprung vor dem ersten Link', async () => {
  const { wrapper, pinia } = show('queued', 'open', 'handoff')
  const file = vi.spyOn(useViewOpenStore(pinia), 'showFile').mockResolvedValue(true)
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  expect(wrapper.get('tbody small').text()).toContain('<Foo> in __init__.py')
  expect(wrapper.get('dialog details.handoff').attributes('open')).toBeDefined()
  expect(wrapper.findAll('dialog details.handoff > details:has(.message-body):not([open])')).toHaveLength(0)
  expect(wrapper.get('dialog [autofocus]').attributes('data-origin')).toBeDefined()
  await wrapper.get('dialog .message-body a').trigger('click')
  expect(file).toHaveBeenCalledWith('src/x.ts', undefined)
  wrapper.unmount()
})

it('hält die Entscheidung und Notiz über einen Dateiverweis hinweg im Fenster', async () => {
  const { wrapper, pinia } = show('queued', 'open', 'handoff')
  vi.spyOn(useViewOpenStore(pinia), 'showFile').mockResolvedValue(true)
  await flushPromises()
  await wrapper.get('tbody button').trigger('click')
  await wrapper.get('dialog select').setValue('decline')
  await wrapper.get('dialog textarea').setValue('Noch offen')
  await wrapper.get('dialog .message-body a').trigger('click')
  wrapper.unmount()
  const list = vi.fn().mockResolvedValue({ value: [row] })
  const back = mountWithApp(InboxJobs, { pinia, api: { inboxJobs: { list } } }).wrapper
  await flushPromises()
  await back.get('tbody button').trigger('click')
  expect(back.get('dialog select').element).toHaveProperty('value', 'decline')
  expect(back.get('dialog textarea').element).toHaveProperty('value', 'Noch offen')
  back.unmount()
})

it('exportiert in der Entwicklung nur mit geladenem Journal einen datierten Messpunkt', async () => {
  const { wrapper, pinia } = show()
  const store = useInboxDelivery(pinia)
  const button = wrapper.get('.controls button')
  expect(button.attributes('disabled')).toBeDefined()
  store.snapshot = { ...store.snapshot, revision: 7, journalAvailable: true }
  await flushPromises()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:metrics')
  try {
    await button.trigger('click')
    expect(create).toHaveBeenCalledOnce()
    expect(click.mock.instances[0]).toMatchObject({ download: expect.stringMatching(/^Minimap-Delivery-.*\.json$/) })
  } finally {
    click.mockRestore()
    create.mockRestore()
  }
})

it('zeigt den Messpunktexport in der ausgelieferten App auch mit verfügbarem Journal nicht an', async () => {
  vi.stubEnv('DEV', false)
  try {
    const { wrapper, pinia } = show()
    const store = useInboxDelivery(pinia)
    store.snapshot = { ...store.snapshot, revision: 7, journalAvailable: true }
    await flushPromises()
    expect(wrapper.text()).not.toContain('Messpunkt exportieren')
    wrapper.unmount()
  } finally {
    vi.unstubAllEnvs()
  }
})

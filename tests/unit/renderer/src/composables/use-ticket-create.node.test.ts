import { describe, expect, it, vi } from 'vitest'
import { useTicketCreate, type TicketCreateServices } from '@src/renderer/src/composables/use-ticket-create'
import type { TicketFields } from '@src/renderer/src/workflow/new-ticket-form'
import type { CreateResult, TicketImage } from '@src/shared/workflow/model'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const fields: TicketFields = {
  title: ' Absturz ',
  type: 'task',
  description: '',
  actual: 'Weiß',
  expected: '',
  steps: ''
}
const created = { kind: 'created', path: 'features/a/issues/03-absturz.md' } as Extract<
  CreateResult,
  { kind: 'created' }
>
const image = { type: 'image/png', data: new Uint8Array([1]) } as TicketImage

function setup(options: { bug?: boolean; ready?: boolean; startNow?: boolean; result?: Promise<CreateResult> } = {}) {
  const calls: string[] = []
  const services = {
    write: vi.fn(() => options.result ?? Promise.resolve(created)),
    remember: vi.fn(() => void calls.push('remember')),
    close: vi.fn(() => void calls.push('close')),
    openCreated: vi.fn(() => void calls.push('open'))
  }
  const create = useTicketCreate(
    {
      bug: options.bug ?? false,
      entry: options.bug ? 'new-bug' : 'new-ticket',
      feature: () => 'f1',
      fields: () => fields,
      images: () => [{ image }],
      ready: () => options.ready ?? true,
      startNow: () => options.startNow ?? false,
      created: (path) => 'Angelegt: ' + path,
      choiceOf: (picked) => picked
    },
    services as unknown as TicketCreateServices
  )
  return { create, services, calls }
}

describe('useTicketCreate: Anlegen im Dialog Neues Ticket (infrastructure/27)', () => {
  it('merkt den Haken, schreibt, schließt und öffnet das Ticket ohne Session', async () => {
    const { create, services, calls } = setup()
    await create.create()
    expect(services.write).toHaveBeenCalledWith({ feature: 'f1', title: 'Absturz', type: 'task', description: '' })
    expect(calls).toEqual(['remember', 'close', 'open'])
    expect(services.openCreated).toHaveBeenCalledWith(created.path, 'Angelegt: ' + created.path, undefined)
  })

  it('ein Bug schickt seine Bilder mit; mit Haken startet die gewählte Vorlage', async () => {
    const { create, services } = setup({ bug: true, startNow: true })
    const choice = { template: 'v1' } as never
    await create.create(choice)
    expect(services.write).toHaveBeenCalledWith(expect.objectContaining({ type: 'bug', images: [image] }))
    expect(services.openCreated).toHaveBeenCalledWith(created.path, expect.any(String), { entry: 'new-bug', choice })
  })

  it('ohne Titel oder während es läuft, schreibt es nicht', async () => {
    const blocked = setup({ ready: false })
    await blocked.create.create()
    expect(blocked.services.write).not.toHaveBeenCalled()
    const pending = deferred<CreateResult>()
    const { create, services } = setup({ result: pending.promise })
    const first = create.create()
    expect(create.busy.value).toBe(true)
    await create.create()
    pending.resolve(created)
    await first
    expect(services.write).toHaveBeenCalledOnce()
    expect(create.busy.value).toBe(false)
  })

  it('ein Fehler steht im Dialog, der Dialog bleibt offen', async () => {
    const { create, services } = setup({ result: Promise.reject(new Error('voll')) })
    await create.create()
    expect(create.problem.value).toContain('voll')
    expect(services.close).not.toHaveBeenCalled()
    expect(create.busy.value).toBe(false)
  })
})

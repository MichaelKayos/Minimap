import { describe, expect, it, vi } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useFeatureCreate, type FeatureCreateServices } from '@src/renderer/src/composables/use-feature-create'
import type { FeatureFields } from '@src/renderer/src/workflow/new-feature-form'
import type { CreateResult } from '@src/shared/workflow/model'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const created = { kind: 'created', path: 'features/suche', ticket: 'features/suche/issues/01.md' } as CreateResult

function setup(options: { fields?: Partial<FeatureFields>; epicReady?: boolean; startNow?: boolean } = {}) {
  const fields: FeatureFields = {
    title: ' Suche ',
    slug: '',
    slugEdited: false,
    description: ' Finden ',
    ...options.fields
  }
  const services = {
    chosenEpic: vi.fn(async () => ({ ok: true as const, id: 'e1' })),
    settleEpic: vi.fn(),
    write: vi.fn(async () => created),
    close: vi.fn(),
    openCreated: vi.fn(),
    startSession: vi.fn(async () => undefined)
  }
  const form = useFeatureCreate(
    {
      fields: () => fields,
      epicReady: () => options.epicReady ?? true,
      startNow: () => options.startNow ?? true,
      slug: () => 'suche',
      choiceOf: () => undefined
    },
    services as unknown as FeatureCreateServices
  )
  return { form, services }
}

describe('useFeatureCreate (Neues Feature)', () => {
  it('schreibt das Feature mit Epic, schließt, öffnet es und startet die Session', async () => {
    const { form, services } = setup()
    await form.create()
    expect(services.write).toHaveBeenCalledWith({
      slug: 'suche',
      title: 'Suche',
      description: 'Finden',
      complete: false,
      startSession: true,
      epic: 'e1'
    })
    expect(services.settleEpic).toHaveBeenCalledWith('e1')
    expect(services.close).toHaveBeenCalled()
    expect(services.openCreated).toHaveBeenCalledWith('suche')
    expect(services.startSession).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Suche', path: 'features/suche', startSession: true })
    )
    expect(form.busy.value).toBe(false)
  })

  it('ohne Namen oder während es läuft, schreibt es nichts; ein zweiter Klick legt nichts doppelt an', async () => {
    const empty = setup({ fields: { title: '' } })
    await empty.form.create()
    expect(empty.services.write).not.toHaveBeenCalled()
    const { form, services } = setup()
    const answer = deferred<CreateResult>()
    services.write.mockReturnValueOnce(answer.promise)
    const first = form.create()
    await vi.waitFor(() => expect(form.busy.value).toBe(true))
    await form.create()
    answer.resolve(created)
    await first
    expect(services.write).toHaveBeenCalledTimes(1)
  })

  it('ein Feld „Epic“, das nicht reicht, wird rot, statt zu schreiben', async () => {
    const { form, services } = setup({ epicReady: false })
    await form.create()
    expect(form.epicInvalid.value).toBe(true)
    expect(services.chosenEpic).not.toHaveBeenCalled()
  })

  it('scheitert das neue Epic, steht sein Grund im Dialog', async () => {
    const { form, services } = setup()
    services.chosenEpic.mockResolvedValueOnce({ ok: false, message: 'Epic fehlt' } as never)
    await form.create()
    expect(form.problem.value).toBe('Epic fehlt')
    expect(services.write).not.toHaveBeenCalled()
  })

  it('nach einem Teilzustand nennt es den Grund und bietet das Ergänzen an; der Dialog bleibt', async () => {
    const { form, services } = setup()
    services.write.mockResolvedValueOnce({
      kind: 'failed',
      reason: 'no-space',
      entry: 'spec.md',
      created: ['spec.md']
    } as never)
    await form.create()
    expect(form.problem.value).toBeTruthy()
    expect(form.offerComplete.value).toBe(true)
    expect(services.close).not.toHaveBeenCalled()
  })

  it('eine Ausnahme beim Schreiben steht als Schreibfehler im Dialog, und es ist wieder frei', async () => {
    const { form, services } = setup()
    services.write.mockRejectedValueOnce(new Error('platt'))
    await form.create()
    expect(form.problem.value).toBe(m().workflow.ticket.writeFailed('platt'))
    expect(form.busy.value).toBe(false)
  })
})

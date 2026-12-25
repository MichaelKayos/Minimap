import { describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { sid } from '@tests/fakes/session-id'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useReviewHandoff, type HandoffServices } from '@src/renderer/src/composables/use-review-handoff'
import type { ReviewPromptSnapshot } from '@src/renderer/src/preview/review-prompt'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const withNotes = {
  path: 'Plan.md',
  source: 'Plan',
  version: 'h1',
  items: [{ note: { id: 'n1' }, version: 'v2' }]
} as unknown as ReviewPromptSnapshot
const withoutNotes = { ...withNotes, items: [] } as ReviewPromptSnapshot
const checkpoint = {
  action: 'checkpoint',
  kind: 'handoff',
  path: 'Plan.md',
  text: 'Plan',
  notes: [{ id: 'n1', version: 'v2' }],
  expected: 'alt'
}

type Mocked = { [K in keyof HandoffServices]: ReturnType<typeof vi.fn> }

function setup(snapshot = withNotes) {
  const props = { snapshot: shallowRef(snapshot), prompt: shallowRef('Frage'), stale: shallowRef(false) }
  const services: Mocked = {
    currentReviews: vi.fn(async () => true),
    history: vi.fn(async (request: { action: string }) =>
      request.action === 'list' ? { entries: [{ id: 'alt', kind: 'handoff' }] } : { entries: [] }
    ),
    writeText: vi.fn(async () => ({ ok: true })),
    stage: vi.fn(async () => 'prepared'),
    startHandoff: vi.fn(() => true),
    insertPrompt: vi.fn(() => true),
    notice: vi.fn(),
    close: vi.fn()
  }
  const handoff = useReviewHandoff(
    {
      snapshot: () => props.snapshot.value,
      prompt: () => props.prompt.value,
      stale: () => props.stale.value,
      nativeTargets: () => [{ id: sid('chat') }],
      sessionTargets: () => [{ id: sid('ziel') }]
    },
    services as unknown as HandoffServices
  )
  return { handoff, services, props }
}

describe('useReviewHandoff: Weitergabe der Review-Fragen (infrastructure/24)', () => {
  it('kopiert den geprüften Prompt (copied) oder meldet failed', async () => {
    const { handoff, services } = setup()
    await handoff.copy()
    expect(services.writeText).toHaveBeenCalledWith('Frage')
    expect(handoff.status.value).toBe('copied')
    services.writeText.mockResolvedValueOnce(undefined)
    await handoff.copy()
    expect(handoff.status.value).toBe('failed')
    expect(handoff.busy.value).toBe(false)
  })

  it('meldet outdated, wenn die Notizen nicht mehr gelten, und sperrt danach', async () => {
    const { handoff, services } = setup()
    services.currentReviews.mockResolvedValueOnce(false)
    await handoff.copy()
    expect(handoff.status.value).toBe('outdated')
    expect(handoff.locked.value).toBe(true)
    expect(services.writeText).not.toHaveBeenCalled()
  })

  it('fügt ein (inserted) und legt den Prüfpunkt erst mit „Merken“ an (saved)', async () => {
    const { handoff, services } = setup()
    handoff.target.value = 'session:' + sid('ziel')
    await handoff.submit()
    expect(services.insertPrompt).toHaveBeenCalledExactlyOnceWith(sid('ziel'), 'Frage')
    expect(handoff.status.value).toBe('inserted')
    expect(services.history).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'checkpoint' }))
    handoff.remember()
    await vi.waitFor(() => expect(handoff.status.value).toBe('saved'))
    expect(services.history).toHaveBeenLastCalledWith(checkpoint)
    expect(handoff.busy.value).toBe(false)
  })

  it('meldet unsaved, wenn der Prüfpunkt nach dem Start scheitert, nach dem Abbau als Hinweis', async () => {
    const { handoff, services } = setup()
    handoff.target.value = 'new'
    await handoff.submit()
    handoff.dispose()
    services.history.mockResolvedValueOnce({ reason: 'failed' })
    const started = services.startHandoff.mock.calls[0]![1] as () => void
    started()
    await vi.waitFor(() => expect(handoff.status.value).toBe('unsaved'))
    expect(services.notice).toHaveBeenCalledWith(m().reviewHandoff.unsaved)
  })

  it('meldet outdated statt zu merken, wenn die Notizen vor „Merken“ veralten', async () => {
    const { handoff, services } = setup()
    handoff.target.value = 'session:' + sid('ziel')
    await handoff.submit()
    services.currentReviews.mockResolvedValueOnce(false)
    handoff.remember()
    await vi.waitFor(() => expect(handoff.busy.value).toBe(false))
    expect(handoff.status.value).toBe('outdated')
    expect(services.history).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'checkpoint' }))
  })

  it('setzt ohne Notizen keinen Prüfpunkt und meldet pasted', async () => {
    const { handoff, services } = setup(withoutNotes)
    handoff.target.value = 'session:' + sid('ziel')
    await handoff.submit()
    expect(handoff.status.value).toBe('pasted')
    expect(services.history).not.toHaveBeenCalled()
    handoff.remember()
    expect(handoff.busy.value).toBe(false)
  })

  it('meldet blocked, wenn das Ziel nichts annimmt oder keine Session startet', async () => {
    const inserted = setup()
    inserted.services.insertPrompt.mockReturnValueOnce(false)
    inserted.handoff.target.value = 'session:' + sid('ziel')
    await inserted.handoff.submit()
    expect(inserted.handoff.status.value).toBe('blocked')

    const started = setup()
    started.services.startHandoff.mockReturnValueOnce(false)
    started.handoff.target.value = 'new'
    await started.handoff.submit()
    expect(started.handoff.status.value).toBe('blocked')
    expect(started.services.close).not.toHaveBeenCalled()
  })

  it('meldet notEmpty ohne Prüfpunkt, wenn die Eingabe der Session nicht leer ist', async () => {
    const { handoff, services } = setup()
    services.insertPrompt.mockReturnValueOnce('notEmpty')
    handoff.target.value = 'session:' + sid('ziel')
    await handoff.submit()
    expect(handoff.status.value).toBe('notEmpty')
    expect(handoff.locked.value).toBe(false)
    handoff.remember()
    expect(services.history).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'checkpoint' }))
  })

  it('startet eine neue Session, schließt und legt den Prüfpunkt nach dem Start an', async () => {
    const { handoff, services } = setup()
    handoff.target.value = 'new'
    await handoff.submit()
    expect(services.close).toHaveBeenCalled()
    expect(handoff.busy.value).toBe(true)
    const started = services.startHandoff.mock.calls[0]![1] as () => void
    started()
    await vi.waitFor(() => expect(handoff.status.value).toBe('saved'))
  })

  it('meldet failed, wenn der Verlauf der Datei nicht lesbar ist (previous liefert false)', async () => {
    const { handoff, services } = setup()
    services.history.mockResolvedValueOnce({ reason: 'failed' })
    handoff.target.value = 'new'
    await handoff.submit()
    expect(handoff.status.value).toBe('failed')
    expect(handoff.busy.value).toBe(false)
    expect(services.startHandoff).not.toHaveBeenCalled()
  })

  it('gibt nichts weiter, wenn das Ziel während der Prüfung wechselt', async () => {
    const { handoff, services } = setup()
    const checked = deferred<boolean>()
    services.currentReviews.mockReturnValueOnce(checked.promise)
    handoff.target.value = 'session:' + sid('ziel')
    const submitting = handoff.submit()
    await vi.waitFor(() => expect(services.currentReviews).toHaveBeenCalled())
    handoff.target.value = 'new'
    checked.resolve(true)
    await submitting
    expect(services.insertPrompt).not.toHaveBeenCalled()
    expect(services.startHandoff).not.toHaveBeenCalled()
    expect(handoff.status.value).toBeUndefined()
    expect(handoff.busy.value).toBe(false)
  })

  it('verwirft die Prüfung, wenn sich der Prompt währenddessen ändert', async () => {
    const { handoff, services, props } = setup()
    const checked = deferred<boolean>()
    services.currentReviews.mockReturnValueOnce(checked.promise)
    const copying = handoff.copy()
    props.prompt.value = 'Andere Frage'
    checked.resolve(true)
    await copying
    expect(services.writeText).not.toHaveBeenCalled()
    expect(handoff.status.value).toBeUndefined()
  })

  it('legt in einer nativen Session einen Entwurf ab und schließt, sonst steht deren Antwort da', async () => {
    const prepared = setup()
    prepared.handoff.target.value = 'native:' + sid('chat')
    await prepared.handoff.submit()
    expect(prepared.services.stage).toHaveBeenCalledWith(
      sid('chat'),
      'Frage',
      { path: 'Plan.md', source: 'Plan', version: 'h1', notes: [{ id: 'n1', version: 'v2' }] },
      'alt',
      expect.any(Function)
    )
    expect(prepared.services.close).toHaveBeenCalled()

    const occupied = setup()
    occupied.services.stage.mockResolvedValueOnce('occupied')
    occupied.handoff.target.value = 'native:new'
    await occupied.handoff.submit()
    expect(occupied.handoff.status.value).toBe('occupied')
    expect(occupied.handoff.busy.value).toBe(false)
  })

  it('setzt ein Wort zurück, wenn Ziel oder Prompt wechseln, solange nichts gesperrt ist', async () => {
    const { handoff, services } = setup()
    services.writeText.mockResolvedValueOnce(undefined)
    await handoff.copy()
    expect(handoff.status.value).toBe('failed')
    handoff.target.value = 'new'
    await nextTick()
    expect(handoff.status.value).toBeUndefined()
  })
})

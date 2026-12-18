import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useNativeReview } from '@src/renderer/src/composables/use-native-review'
import type { NativeDraft } from '@src/shared/contract/native'

type Reference = NativeDraft['references'][number]

function setup(references: Reference[] = []) {
  const services = { stopSearch: vi.fn(), focusField: vi.fn(), focusHistory: vi.fn() }
  const review = useNativeReview(() => references, services)
  return { review, services, references }
}

const trigger = (connected = true) => ({ isConnected: connected, focus: vi.fn() }) as unknown as HTMLElement

describe('useNativeReview: Review einer Zeile im nativen Chat (infrastructure/27)', () => {
  it('öffnet das Review, schließt die Suche und kehrt zum Auslöser zurück', async () => {
    const { review, services } = setup()
    const button = trigger()
    review.inspect(7, button)
    expect(services.stopSearch).toHaveBeenCalledOnce()
    expect(review.reviewing.value).toBe(7)
    expect(review.reviewOpen.value).toBe(true)
    await review.leaveReview()
    expect(review.reviewOpen.value).toBe(false)
    expect(button.focus).toHaveBeenCalledOnce()
  })

  it('ohne Auslöser im Dokument geht der Fokus in den Verlauf', async () => {
    const { review, services } = setup()
    review.inspect(1, trigger(false))
    await review.leaveReview()
    expect(services.focusHistory).toHaveBeenCalledOnce()
  })

  it('eine Zeile als Verweis geht in den Entwurf, der Fokus ins Eingabefeld', async () => {
    const { review, services, references } = setup()
    review.inspect(1, trigger())
    const line = { kind: 'line', sequence: 1 } as unknown as Reference
    await review.leaveReview(line)
    await nextTick()
    expect(references).toHaveLength(1)
    expect(services.focusField).toHaveBeenCalledOnce()
  })
  it('ist die Liste der Verweise voll, bleibt das Review offen', async () => {
    const full = Array.from({ length: 49 }, (_, sequence) => ({ kind: 'line', sequence }) as unknown as Reference)
    const { review, services } = setup(full)
    review.inspect(1, trigger())
    await review.leaveReview({ kind: 'line', sequence: 99 } as unknown as Reference)
    expect(review.referenceFull.value).toBe(true)
    expect(review.reviewOpen.value).toBe(true)
    expect(services.focusField).not.toHaveBeenCalled()
  })
})

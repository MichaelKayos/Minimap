import { describe, expect, it } from 'vitest'
import { followValue } from '../../../../src/shared/contract/follow-value'

/** Ein Ereigniskanal und eine Anfrage, deren Antwort der Test selbst auslöst. */
function setup<T>() {
  let listener: ((value: T) => void) | undefined
  let answer!: (value: T) => void
  let fail!: (error: unknown) => void
  let unsubscribed = false
  const seen: Array<[T, boolean]> = []
  const stop = (options: Parameters<typeof followValue<T>>[3] = {}): (() => void) =>
    followValue<T>(
      (next) => {
        listener = next
        return () => {
          unsubscribed = true
        }
      },
      () => new Promise<T>((resolve, reject) => ((answer = resolve), (fail = reject))),
      (value, fromEvent) => seen.push([value, fromEvent]),
      options
    )
  return {
    stop,
    seen,
    emit: (value: T) => listener?.(value),
    answer: (value: T) => answer(value),
    fail: (error: unknown) => fail(error),
    unsubscribed: () => unsubscribed
  }
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('followValue', () => {
  it('meldet sich an, bevor es fragt', () => {
    const order: string[] = []
    followValue<number>(
      () => (order.push('subscribe'), () => undefined),
      () => (order.push('request'), Promise.resolve(1)),
      () => undefined
    )
    expect(order).toEqual(['subscribe', 'request'])
  })

  it('nimmt die Antwort an, wenn kein Ereignis kam', async () => {
    const f = setup<number>()
    f.stop()
    f.answer(1)
    await settle()
    expect(f.seen).toEqual([[1, false]])
  })

  it('verwirft eine Antwort, die nach einem Ereignis kommt', async () => {
    const f = setup<number>()
    f.stop()
    f.emit(2)
    f.answer(1)
    await settle()
    expect(f.seen).toEqual([[2, true]])
  })

  it('verwirft ein Ereignis mit älterer oder gleicher revision', () => {
    const f = setup<{ revision: number }>()
    f.stop({ revision: (value) => value.revision })
    f.emit({ revision: 5 })
    f.emit({ revision: 4 })
    f.emit({ revision: 5 })
    f.emit({ revision: 6 })
    expect(f.seen.map(([value]) => value.revision)).toEqual([5, 6])
  })

  it('verwirft eine Antwort mit älterer revision nicht, wenn kein Ereignis kam', async () => {
    const f = setup<{ revision: number }>()
    f.stop({ revision: (value) => value.revision })
    f.answer({ revision: 3 })
    await settle()
    expect(f.seen).toEqual([[{ revision: 3 }, false]])
  })

  it('meldet einen Fehler nur, wenn kein Ereignis kam', async () => {
    const errors: unknown[] = []
    const first = setup<number>()
    first.stop({ onError: (error) => errors.push(error) })
    first.fail('a')
    await settle()
    const second = setup<number>()
    second.stop({ onError: (error) => errors.push(error) })
    second.emit(1)
    second.fail('b')
    await settle()
    expect(errors).toEqual(['a'])
  })

  it('nimmt nach dem Abmelden nichts mehr an', async () => {
    const f = setup<number>()
    const stop = f.stop()
    stop()
    f.emit(1)
    f.answer(2)
    await settle()
    expect(f.unsubscribed()).toBe(true)
    expect(f.seen).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import { useFollowEnd } from '@src/renderer/src/composables/use-follow-end'

/** Ein Verlauf ohne DOM: 1000 Pixel hoch, 200 sichtbar. */
function setup() {
  const element = { scrollTop: 800, scrollHeight: 1000, clientHeight: 200 }
  const history = shallowRef(element as unknown as HTMLElement)
  const answer = ref(0)
  const searching = ref(false)
  const follow = useFollowEnd(history, () => searching.value, [answer])
  /** Eine neue Antwort macht den Verlauf länger. */
  async function grow(): Promise<void> {
    element.scrollHeight += 300
    answer.value++
    await nextTick()
  }
  return { element, searching, follow, grow }
}

describe('useFollowEnd: Der Verlauf folgt seinem Ende (infrastructure/24)', () => {
  it('wer unten liest, bleibt bei einer neuen Antwort unten', async () => {
    const { element, grow } = setup()
    await grow()
    expect(element.scrollTop).toBe(1300)
  })

  it('wer hochgerollt hat, behält seine Stelle, bis „Zum Ende“ ihn zurückholt', async () => {
    const { element, follow, grow } = setup()
    element.scrollTop = 100
    follow.scroll()
    expect(follow.atEnd.value).toBe(false)
    await grow()
    expect(element.scrollTop).toBe(100)
    follow.latest()
    expect(element.scrollTop).toBe(1300)
    expect(follow.atEnd.value).toBe(true)
  })

  it('während der Suche springt nichts', async () => {
    const { element, searching, grow } = setup()
    searching.value = true
    await grow()
    expect(element.scrollTop).toBe(800)
  })
})

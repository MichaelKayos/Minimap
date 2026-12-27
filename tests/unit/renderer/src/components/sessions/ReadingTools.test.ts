import { afterEach, describe, expect, it } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import { groupHistory } from '@src/renderer/src/sessions/reading'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import { mountWithApp } from '@tests/unit/mount'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

const call = (name: string, target?: string): HistoryEntry => ({ kind: 'tool', name, subagent: false, target })

function show(...entries: HistoryEntry[]) {
  const { wrapper } = mountWithApp(ReadingRow, {
    props: { row: groupHistory(entries)[0]!, rendered: new Map() },
    attach: true
  })
  cleanups.push(() => wrapper.unmount())
  return wrapper
}

/** Klappt auf wie der Browser: der Zustand steht am Element, dann kommt `toggle`. */
async function unfold(wrapper: ReturnType<typeof show>): Promise<void> {
  const details = wrapper.get('details')
  ;(details.element as HTMLDetailsElement).open = true
  await details.trigger('toggle')
}

/** Der Text einer Zeile, wie er im Bild steht: Leerraum zwischen den Teilen zählt einmal. */
const lineOf = (text: string): string => text.replace(/\s+/g, ' ')

describe('Werkzeugzeile der Leseansicht (remote-control/05)', () => {
  it('nennt aufgeklappt je Aufruf Name und Ziel in der Reihenfolge der Aufrufe', async () => {
    const wrapper = show(call('Read', 'a.ts'), call('Bash', 'npm test'), call('TodoWrite'), call('Read', 'b.ts'))
    expect(lineOf(wrapper.get('summary').text())).toBe('4 Werkzeuge Read ×2, Bash, TodoWrite')
    expect(wrapper.findAll('li')).toHaveLength(0)
    await unfold(wrapper)
    expect(
      wrapper
        .findAll('li')
        .map((item) => [item.get('span').text(), item.find('code').exists() && item.get('code').text()])
    ).toEqual([
      ['Read', 'a.ts'],
      ['Bash', 'npm test'],
      ['TodoWrite', false],
      ['Read', 'b.ts']
    ])
  })

  it('zeigt ein Ziel als Text, nie als HTML', async () => {
    const wrapper = show(call('Bash', '<img src=x>'))
    await unfold(wrapper)
    expect(wrapper.get('code').text()).toBe('<img src=x>')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('bleibt ohne ein einziges Ziel die Zeile ohne Aufklappen', () => {
    const wrapper = show(call('Read'), call('Read'))
    expect(wrapper.find('details').exists()).toBe(false)
    expect(lineOf(wrapper.get('.tool').text())).toBe('2 Werkzeuge Read ×2')
  })

  it('bleibt aufgeklappt, wenn ein Aufruf dazukommt', async () => {
    const wrapper = show(call('Read', 'a.ts'))
    await unfold(wrapper)
    await wrapper.setProps({ row: groupHistory([call('Read', 'a.ts'), call('Read', 'b.ts')])[0]! })
    expect((wrapper.get('details').element as HTMLDetailsElement).open).toBe(true)
    expect(wrapper.findAll('li')).toHaveLength(2)
  })
})

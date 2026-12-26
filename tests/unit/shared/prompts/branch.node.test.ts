/** Wie viel eines langen Gesprächs ein neuer Chat mitbekommt (remote-control/67, 68). */
import { expect, it } from 'vitest'
import { composeBranch } from '@src/shared/prompts/handover'
import { catalogueTexts } from '@src/shared/prompts/text-of'

const texts = catalogueTexts('de')
const talk = (title: string, size: number) => ({
  title,
  said: Array.from({ length: size / 1000 }, (_, at) => ({
    own: at % 2 === 0,
    text: `${title}-${at} ${'x'.repeat(990)}`
  }))
})
function composed(talks: ReturnType<typeof talk>[], merged?: boolean): string {
  const first = composeBranch('Konzept', talks, texts, merged)
  if ('reason' in first) throw new Error(first.reason)
  return first.value
}

it('kürzt beim Abzweigen den Anfang', () => {
  const text = composed([talk('Alt', 40_000), talk('Neu', 40_000)])
  expect(text).toContain('Neu-0 ')
  expect(text).toContain('Alt-39 ')
  expect(text).not.toContain('Alt-0 ')
  expect(text.length).toBeLessThan(61_000)
})

it('behält beim Zusammenführen jeden Zweig mit Titel und Ende, und kurze ganz', () => {
  const text = composed([talk('Eins', 40_000), talk('Zwei', 40_000), talk('Kurz', 2000), talk('Drei', 40_000)], true)
  for (const title of ['Eins', 'Zwei', 'Drei']) {
    expect(text).toContain(`> # ${title}`)
    expect(text).toContain(`${title}-39 `)
    expect(text).not.toContain(`${title}-0 `)
  }
  expect(text).toContain('Kurz-0 ')
  expect(text.split('> […]')).toHaveLength(4)
  expect(text.length).toBeLessThan(61_000)
})

it('kürzt auch eine einzelne, zu lange Nachricht', () => {
  const long = { title: 'Lang', said: [{ own: false, text: 'x'.repeat(90_000) }] }
  expect(composed([long, talk('Kurz', 2000)], true)).toContain('> # Lang')
})

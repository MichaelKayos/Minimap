// native-agent-sessions/55: Die laufende Antwort zerfällt in fertige Blöcke (als HTML) und den offenen Rest
// (Klartext). Jede Prüfung spielt Fragmente in fester Folge ab.
import { describe, expect, it, vi } from 'vitest'
import { renderMessageMarkdown, type LinkReferences } from '@src/renderer/src/preview/markdown-message'
import {
  advanceAnswer,
  answerView,
  shownAnswer,
  type StreamingAnswer
} from '@src/renderer/src/sessions/streaming-answer'

const render = (source: string, references?: LinkReferences) => renderMessageMarkdown(source, 'de', references)

/** Spielt die Fragmente nacheinander ab und gibt jeden Zwischenstand zurück. */
function stream(fragments: string[], draw: typeof render = render) {
  let state: StreamingAnswer | undefined
  let text = ''
  return fragments.map((fragment) => {
    text += fragment
    state = advanceAnswer(state, text, 'de', draw)
    return state
  })
}
const html = (state: StreamingAnswer | undefined) => state?.blocks.join('') ?? ''

const sample = [
  '# Plan',
  '',
  'Ein **erster** Absatz.',
  '',
  '- eins',
  '- zwei',
  '',
  '> Zitat',
  '',
  '| a | b |',
  '| - | - |',
  '| 1 | 2 |',
  '',
  '```ts',
  'const a = 1',
  '',
  'const b = 2',
  '```',
  '',
  '    eingerückt',
  '',
  '    weiter',
  '',
  'Schluss.'
].join('\n')

describe('Markdown beim Streamen', () => {
  it('ändert bei keinem Schnitt einen fertigen Block und stimmt mit der fertigen Darstellung überein', () => {
    const final = render(sample)
    let previous: StreamingAnswer | undefined
    for (let cut = 1; cut <= sample.length; cut++) {
      const text = sample.slice(0, cut)
      const next = advanceAnswer(previous, text, 'de', render)
      expect(next.blocks.slice(0, previous?.blocks.length ?? 0)).toEqual(previous?.blocks ?? [])
      expect(final.startsWith(html(next))).toBe(true)
      expect(text.startsWith(next.done)).toBe(true)
      expect(text.endsWith(next.rest)).toBe(true)
      previous = next
    }
    // Ohne Zeilenende bleibt der eingerückte Code der letzte ganze Block; den Rest setzt erst das Ende des Laufs.
    expect(previous?.rest).toBe('    eingerückt\n\n    weiter\n\nSchluss.')
    expect(html(previous) + render(previous!.rest)).toBe(final)
  })

  it('zeigt Überschrift, Absatz, Liste, Zitat und Tabelle gerendert, sobald der nächste Block beginnt', () => {
    const states = stream(['# Plan\n\nText\n\n- eins\n- zwei\n', '\n> Zitat\n\n| a |\n| - |\n| 1 |\n', '\nEnde'])
    expect(html(states[0])).toBe('<h1>Plan</h1>\n<p>Text</p>\n')
    expect(states[0]?.rest).toBe('- eins\n- zwei\n')
    expect(html(states[1])).toContain('<ul>')
    expect(html(states[1])).toContain('<blockquote>')
    expect(states[1]?.rest).toBe('| a |\n| - |\n| 1 |\n')
    expect(html(states[2])).toContain('<table>')
    expect(states[2]?.rest).toBe('Ende')
  })

  it('lässt einen offenen Zaun Klartext und setzt ihn mit der schließenden Zeile', () => {
    const states = stream(['Vorher\n\n```ts\nconst a = 1\n', '\n# kein Titel\n', '```', '\n'])
    expect(states[0]?.rest).toBe('```ts\nconst a = 1\n')
    for (const state of states.slice(0, 3)) expect(html(state)).toBe('<p>Vorher</p>\n')
    expect(states[2]?.rest).toBe('```ts\nconst a = 1\n\n# kein Titel\n```')
    expect(html(states[3])).toContain('<pre')
    expect(html(states[3])).toContain('# kein Titel')
    expect(states[3]?.rest).toBe('')
  })

  it('hält eingerückten Code über Leerzeilen zusammen, bis ein anderer Block beginnt', () => {
    const states = stream(['Text\n\n    eins\n\n', '    zwei\n\n', 'Danach\n'])
    expect(states[0]?.rest).toBe('    eins\n\n')
    expect(states[1]?.rest).toBe('    eins\n\n    zwei\n\n')
    expect(html(states[2])).toContain('eins\n\nzwei')
    expect(html(states[2]).match(/<pre/g)).toHaveLength(1)
  })

  it('setzt eine Tabelle über mehrere Fragmente erst mit ihrem Ende', () => {
    const states = stream(['| a | b |\n', '| - | - |\n| 1 ', '| 2 |\n', '\n'])
    for (const state of states.slice(0, 3)) expect(html(state)).toBe('')
    expect(states[2]?.rest).toBe('| a | b |\n| - | - |\n| 1 | 2 |\n')
    expect(html(states[3])).toContain('<td>2</td>')
  })

  it('trennt nie mitten im Wort und hält eine unfertige Zeile im Rest', () => {
    const states = stream(['Hallo We', 'lt\n\nNä', 'chstes'])
    expect(html(states[0])).toBe('')
    expect(states[0]?.rest).toBe('Hallo We')
    expect(html(states[1])).toBe('<p>Hallo Welt</p>\n')
    expect(states[2]?.rest).toBe('Nächstes')
  })

  it('macht aus einem Absatz mit folgender Unterstreichung keine falsch gesetzte Zeile', () => {
    const states = stream(['Titel\n', '-', '--\n', 'Text'])
    expect(html(states[1])).toBe('')
    expect(html(states[2])).toBe('<h2>Titel</h2>\n')
  })

  it('rendert einen fertigen Block bei neuen Fragmenten nicht erneut', () => {
    const draw = vi.fn(render)
    stream(['# Titel\n\nEins\n\n', 'Zwei', ' und mehr\n\n', 'Drei', ' Wörter'], draw)
    const sources = draw.mock.calls.map(([source]) => source)
    expect(sources).toEqual(['# Titel\n\n', 'Eins\n', '\nZwei und mehr\n'])
  })

  it('setzt einen Referenzlink, sobald seine Definition in einem späteren Block fertig ist, und springt am Ende nicht um', () => {
    const fragments = [
      'Siehe [Doku][d] und [frei].\n\n',
      'Mehr Text.\n\n',
      '[d]: https://example.com/doku\n',
      '\nEnde\n\nNoch'
    ]
    const states = stream(fragments)
    expect(html(states[1])).toContain('[Doku][d]')
    expect(html(states[1])).not.toContain('<a ')
    expect(html(states[3])).toContain('<a href="https://example.com/doku"')
    expect(html(states[3])).toContain('[frei]')
    const whole = fragments.join('')
    expect(html(states[3]) + render(states[3]!.rest)).toBe(render(whole))
  })

  it('setzt einen Referenzlink schon mit einer Definition im offenen Rest am Ende der Antwort', () => {
    const draw = vi.fn(render)
    const states = stream(['Siehe [Doku][d].\n\n', '[d]: https://example.com\n'], draw)
    expect(states[1]?.rest).toBe('[d]: https://example.com\n')
    const streamed = html(states[1])
    expect(streamed).toContain('<a href="https://example.com"')
    const text = 'Siehe [Doku][d].\n\n[d]: https://example.com\n'
    const done = shownAnswer(
      { text, language: 'de', html: streamed, stream: states[1]! },
      { text, language: 'de', streaming: false },
      draw
    )
    expect(done.html).toBe(streamed.trimEnd())
  })

  it('übernimmt keine Definition aus einem offenen Codeblock', () => {
    const states = stream(['Siehe [Doku][d].\n\n', '```\n[d]: https://example.com\n'])
    expect(html(states[1])).not.toContain('<a ')
  })

  it('rendert fertige Blöcke nur neu, wenn eine neue Linkdefinition dazukommt', () => {
    const draw = vi.fn(render)
    stream(['Siehe [Doku][d].\n\n', '[d]: https://example.com\n\n', 'Mehr\n\n', 'Ende'], draw)
    const sources = draw.mock.calls.map(([source]) => source)
    expect(sources).toEqual(['Siehe [Doku][d].\n', 'Siehe [Doku][d].\n', '\n[d]: https://example.com\n\nMehr\n'])
  })

  it('fängt neu an, wenn der Text nicht mehr mit dem Fertigen beginnt oder die Sprache wechselt', () => {
    const draw = vi.fn(render)
    const first = advanceAnswer(undefined, '# Eins\n\nmehr', 'de', draw)
    const other = advanceAnswer(first, '# Zwei\n\nmehr', 'de', draw)
    expect(html(other)).toBe('<h1>Zwei</h1>\n')
    advanceAnswer(other, '# Zwei\n\nmehr', 'en', draw)
    expect(draw).toHaveBeenCalledTimes(3)
  })

  it('lässt einen Block Klartext, den der Renderer nicht setzen kann', () => {
    const state = advanceAnswer(undefined, '# Titel\n\nText\n\nmehr', 'de', (source) =>
      source.includes('Text') ? undefined : render(source)
    )
    expect(html(state)).toBe('<h1>Titel</h1>\n')
    expect(state.rest).toBe('Text\n\nmehr')
  })

  it('liest Zeilenenden mit Wagenrücklauf wie markdown-it', () => {
    const state = advanceAnswer(undefined, '# Titel\r\n\r\nText', 'de', render)
    expect(html(state)).toBe('<h1>Titel</h1>\n')
    expect(state.rest).toBe('Text')
  })

  it('setzt die Antwort nach dem Lauf einmal ganz und behält sie bei gleichem Text und gleicher Sprache', () => {
    const draw = vi.fn(render)
    const running = shownAnswer(undefined, { text: '# Titel\n\nmehr', language: 'de', streaming: true }, draw)
    expect(answerView(running)).toEqual({ html: '<h1>Titel</h1>', rest: 'mehr' })
    const done = shownAnswer(running, { text: '# Titel\n\nmehr', language: 'de', streaming: false }, draw)
    expect(answerView(done)).toEqual({ html: '<h1>Titel</h1>\n<p>mehr</p>', rest: undefined })
    expect(shownAnswer(done, { text: '# Titel\n\nmehr', language: 'de', streaming: false }, draw)).toBe(done)
    expect(draw).toHaveBeenCalledTimes(2)
    expect(answerView(shownAnswer(undefined, { text: 'ohne', language: 'de', streaming: true }, draw))).toEqual({
      html: undefined,
      rest: 'ohne'
    })
    expect(answerView(undefined)).toEqual({ html: undefined, rest: undefined })
  })
})

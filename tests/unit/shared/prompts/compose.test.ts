import { describe, expect, it } from 'vitest'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { composeTurnPrompt, DECISION_JSON, defaultPromptText } from '@src/shared/prompts/compose'

const MAX = 64 * 1024
const { texts } = PROMPT_CATALOGUE

describe('composeTurnPrompt', () => {
  it('setzt die Entscheidung vor den Prompt und gibt das Schema mit', () => {
    expect(composeTurnPrompt('Auftrag', texts.en['turn.decision'], 'stdin-text')).toEqual({
      kind: 'stdin-text',
      value: texts.en['turn.decision'] + '\n\nAuftrag',
      schema: DECISION_JSON
    })
  })

  it('nimmt die Entscheidung in der Sprache, die der Aufrufer gibt', () => {
    const composed = composeTurnPrompt('Auftrag', texts.de['turn.decision'], 'argument')
    expect(composed).toMatchObject({ kind: 'argument', value: texts.de['turn.decision'] + '\n\nAuftrag' })
  })

  it('die Vorgabe ohne Dienst ist die englische des Katalogs', () => {
    expect(defaultPromptText('turn.decision')).toBe(texts.en['turn.decision'])
  })

  it('entfernt Steuerzeichen und macht aus \\r\\n ein \\n', () => {
    const composed = composeTurnPrompt('a\0b\r\nc\u0085d', 'Kopf', 'argument')
    expect(composed).toMatchObject({ value: 'Kopf\n\nab\ncd' })
  })
})

/**
 * Überlänge (Entscheidung P6): Der Agenten-Turn lehnt sie mit `too-large` ab, statt zu kürzen, wie jeder andere
 * Anbieter. Gemessen wird der ganze Text mit Entscheidung, in UTF-8-Bytes, nach dem Entfernen der Steuerzeichen.
 */
describe('Agenten-Turn lehnt Überlänge ab', () => {
  const decision = defaultPromptText('turn.decision')
  const room = MAX - Buffer.byteLength(decision + '\n\n', 'utf8')

  it('lässt einen kurzen Prompt unverändert hinter der Entscheidung', () => {
    const composed = composeTurnPrompt('Auftrag', decision, 'stdin-text')
    expect(composed).toMatchObject({ value: decision + '\n\nAuftrag' })
  })

  it.each(['ü', '😀', '€'])('nimmt einen Prompt genau an der Grenze ungekürzt, auch mit %s', (char) => {
    const size = Buffer.byteLength(char, 'utf8')
    const prompt = 'a'.repeat(room % size) + char.repeat(Math.floor(room / size))
    const composed = composeTurnPrompt(prompt, decision, 'stdin-text')
    expect(composed).toMatchObject({ value: decision + '\n\n' + prompt })
    if (!('reason' in composed)) expect(Buffer.byteLength(composed.value, 'utf8')).toBe(MAX)
  })

  it.each(['stdin-text', 'argument'] as const)('lehnt ein Byte über der Grenze mit too-large ab (%s)', (kind) => {
    expect(composeTurnPrompt('x'.repeat(room + 1), decision, kind)).toEqual({ reason: 'too-large' })
    expect(composeTurnPrompt('x'.repeat(3 * MAX) + 'SCHLUSS', decision, kind)).toEqual({ reason: 'too-large' })
  })

  it('misst nach dem Entfernen der Steuerzeichen', () => {
    const composed = composeTurnPrompt('x'.repeat(room) + '\0\u0085', decision, 'stdin-text')
    expect(composed).toMatchObject({ value: decision + '\n\n' + 'x'.repeat(room) })
  })

  it('die Grenze gilt für die Entscheidung mit: eine längere Entscheidung lässt weniger Platz', () => {
    expect(composeTurnPrompt('x'.repeat(room), decision + '!', 'stdin-text')).toEqual({ reason: 'too-large' })
  })
})

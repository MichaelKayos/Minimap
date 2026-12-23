/**
 * Kodierer `claude` (cli-aufrufe/16): Blöcke für stream-json aus `PromptInput` und den Verweisen der Oberfläche, mit
 * dem Schutzsatz. Den ganzen Wortlaut prüfen die Aufzeichnungen `claude-chat` und `sealed-review` unter
 * `tests/unit/main/prompts/recordings/`.
 */
import { describe, expect, it } from 'vitest'
import { claudeMessage } from '@src/shared/prompts/encode/claude'
import type { PromptInput } from '@src/shared/prompts/input'
import { MAX_PROMPT } from '@src/shared/contract/values'
import { maxContextBytes } from '@src/shared/sessions/native-context'

const sessionId = '8205d849-41ed-46ae-b51c-d64d21359215'
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const input = (patch: Partial<PromptInput> = {}): PromptInput => ({
  text: 'Prüfe.',
  references: [],
  images: [],
  skills: [],
  ...patch
})

function content(composed: ReturnType<typeof claudeMessage>) {
  if ('reason' in composed) throw new Error(composed.reason)
  expect(composed.kind).toBe('stream-json')
  expect(composed.value.endsWith('}\n')).toBe(true)
  return (JSON.parse(composed.value) as { message: { content: unknown[] } }).message.content
}

describe('claudeMessage', () => {
  it('legt Verweis, Bild und Skill in der Reihenfolge der Oberfläche vor den Text', () => {
    const refs = [{ kind: 'skill', id: 'review' }, { kind: 'glance' }, { kind: 'file', entry: 'a.md' }]
    const parts = input({
      references: [{ path: 'a.md', content: 'Inhalt' }],
      images: [{ kind: 'png', bytes: png }],
      skills: [{ id: 'review', instructions: 'Prüfe genau.' }]
    })
    expect(content(claudeMessage(sessionId, parts, refs))).toEqual([
      { type: 'text', text: '{"kind":"skill","id":"review","instructions":"Prüfe genau."}' },
      { type: 'text', text: '{"kind":"glance"}' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } },
      { type: 'text', text: '{"kind":"file","entry":"a.md","text":"Inhalt"}' },
      { type: 'text', text: 'Prüfe.' }
    ])
  })

  it('liest Text und Inhalte nie nach Platzhaltern', () => {
    const parts = input({ text: '{{block.untrusted}} $&', references: [{ path: 'q', content: '{{cwd}}' }] })
    expect(content(claudeMessage(sessionId, parts, [{ kind: 'quote', text: '{{cwd}}' }]))).toEqual([
      { type: 'text', text: '{"kind":"quote","text":"{{cwd}}"}' },
      { type: 'text', text: '{{block.untrusted}} $&' }
    ])
  })

  it('formt den Text über den Schutzsatz: Windows-Zeilenenden und Steuerzeichen', () => {
    expect(content(claudeMessage(sessionId, input({ text: 'eins\r\nzwei\u0000\u001bdrei\tvier' }), []))).toEqual([
      { type: 'text', text: 'eins\nzweidrei\tvier' }
    ])
  })

  it('lehnt leeren, zu langen Text und einen zu großen Auftrag ab', () => {
    expect(claudeMessage(sessionId, input({ text: ' \n' }), [])).toEqual({ reason: 'empty' })
    expect(claudeMessage(sessionId, input({ text: 'a'.repeat(MAX_PROMPT + 1) }), [])).toEqual({ reason: 'too-large' })
    const big = { path: 'a', content: 'ä'.repeat(maxContextBytes / 2) }
    expect(claudeMessage(sessionId, input({ references: [big] }), [{ kind: 'file', entry: 'a' }])).toEqual({
      reason: 'too-large'
    })
  })

  it('lehnt Verweise ohne ihren Teil und Teile ohne ihren Verweis ab', () => {
    const skill = { id: 'review', instructions: 'x' }
    expect(claudeMessage(sessionId, input(), [{ kind: 'file', entry: 'a' }])).toEqual({ reason: 'invalid-reference' })
    expect(claudeMessage(sessionId, input(), [{ kind: 'glance' }])).toEqual({ reason: 'invalid-image' })
    expect(claudeMessage(sessionId, input(), [{ kind: 'skill' }])).toEqual({ reason: 'invalid-reference' })
    expect(claudeMessage(sessionId, input({ skills: [skill] }), [{ kind: 'skill', id: 'andere' }])).toEqual({
      reason: 'invalid-reference'
    })
    expect(claudeMessage(sessionId, input({ skills: [skill] }), [])).toEqual({ reason: 'unsupported-part' })
    expect(claudeMessage(sessionId, input({ images: [{ kind: 'png', bytes: png }] }), [])).toEqual({
      reason: 'unsupported-part'
    })
  })
})

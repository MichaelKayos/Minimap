import { describe, expect, it } from 'vitest'
import type { HistoryEntry } from '../../../../../src/shared/session'
import { textsToRender } from '../../../../../src/renderer/src/sessions/message-markdown'

const user = (text: string): HistoryEntry => ({
  kind: 'message',
  role: 'user',
  text
})
const assistant = (text: string): HistoryEntry => ({
  kind: 'message',
  role: 'assistant',
  text
})
const tool: HistoryEntry = { kind: 'tool', name: 'Read', subagent: false }

describe('textsToRender', () => {
  it('nimmt die Nachrichten beider Seiten, die neueste zuerst, ohne Werkzeuge', () => {
    const history = [user('Frage'), tool, assistant('# Antwort'), user('Danke')]
    expect(textsToRender(history, new Map(), 10)).toEqual(['Danke', '# Antwort', 'Frage'])
  })

  it('lässt Dargestelltes und Gescheitertes aus: Ein Live-Update stellt nur Neues dar', () => {
    const rendered = new Map<string, string | null>([
      ['Frage', '<p>Frage</p>'],
      ['kaputt', null]
    ])
    const history = [user('Frage'), assistant('kaputt'), assistant('Neu')]
    expect(textsToRender(history, rendered, 10)).toEqual(['Neu'])
  })

  it('nimmt gleiche Texte nur einmal und höchstens so viele wie erlaubt', () => {
    const history = [user('a'), user('b'), user('c'), user('b')]
    expect(textsToRender(history, new Map(), 2)).toEqual(['b', 'c'])
  })
})

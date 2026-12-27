import { describe, expect, it } from 'vitest'
import {
  emptyDraft,
  insertMention,
  kindPatch,
  receiversOf,
  recipientOptions,
  replyPatch
} from '@src/renderer/src/agent-inbox/composer'
import type { InboxThread } from '@src/renderer/src/agent-inbox/threads'
import type { ChatDraft } from '@src/shared/agent-inbox/chat-writes'
import type { InboxMessage } from '@src/shared/agent-inbox/model'

const thread = {
  id: 'chat-1',
  participants: ['human:owner', 'agent:planer', 'agent:aus', 'human:gast'],
  messages: [{ id: 'm1', from: 'agent:planer', to: ['human:owner'] }]
} as unknown as InboxThread
const draft = (fields: Partial<ChatDraft> = {}): ChatDraft => ({ ...emptyDraft(thread, []), ...fields })

describe('insertMention: Empfänger über „@“', () => {
  it('ersetzt das getippte „@“ durch den Namen und setzt die Schreibmarke dahinter', () => {
    expect(insertMention('Hi @ da', 3, 'agent:planer')).toEqual({ body: 'Hi @planer  da', caret: 11 })
  })

  it('lässt den Text ohne getipptes „@“, wie er ist', () => {
    expect(insertMention('Hi', undefined, 'agent:planer')).toEqual({ body: 'Hi' })
  })
})

describe('Entwurf im Eingabefeld eines Chats (infrastructure/27)', () => {
  it('schlägt die aktiven Agenten vor, dann die anderen Menschen, nie den Besitzer', () => {
    expect(recipientOptions(thread, ['agent:planer'])).toEqual(['agent:planer', 'human:gast'])
  })

  it('ein leerer Entwurf ist eine Nachricht an den, der zuletzt an den Menschen schrieb', () => {
    expect(emptyDraft(thread, ['agent:planer'])).toEqual({
      body: '',
      to: ['agent:planer'],
      kind: 'message',
      expectsResponse: false,
      references: []
    })
  })

  it('geht in einer Runde an alle aktiven Agenten, sonst nur an Gewählte, die es noch gibt', () => {
    const all = ['agent:planer']
    expect(receiversOf(draft({ round: true, to: [] }), all, all)).toEqual(['agent:planer'])
    expect(receiversOf(draft({ to: ['agent:planer', 'agent:weg'] }), all, all)).toEqual(['agent:planer'])
  })

  it('antwortet dem Absender, wenn er wählbar ist; weitergeleitet ohne Empfänger mit dessen Text', () => {
    const message = { id: 'm7', from: 'agent:planer', body: 'Bericht' } as InboxMessage
    const current = draft({ body: 'Notiz', kind: 'assignment', expectsResponse: true, continuation: 'all' })
    expect(replyPatch(current, message, ['agent:planer'], false)).toEqual({
      replyTo: 'm7',
      expectsResponse: false,
      continuation: 'none',
      kind: 'message',
      to: ['agent:planer'],
      round: false,
      body: 'Notiz'
    })
    expect(replyPatch(current, message, [], false).to).toEqual([])
    expect(replyPatch(current, message, ['agent:planer'], true)).toMatchObject({ to: [], body: 'Notiz\n\nBericht' })
    expect(replyPatch(draft(), message, [], true).body).toBe('Bericht')
  })

  it('eine schlichte Nachricht erwartet keine Antwort und setzt die Fortsetzung zurück', () => {
    expect(kindPatch('assignment')).toEqual({ kind: 'assignment' })
    expect(kindPatch('message')).toEqual({ kind: 'message', expectsResponse: false, continuation: 'none' })
  })
})

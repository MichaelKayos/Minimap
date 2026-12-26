/**
 * `inbox-chats` (Haupt, ein Anbieter, remote-control/80): die Unterhaltungen der Inbox eines Projekts lesen, darin
 * antworten und schreiben. Danach arbeiten Agenten; wer das darf, prüft der Aufrufer.
 */
import * as v from 'valibot'
import { inboxContact, inboxGlance, inboxMessageView, inboxMove, inboxOrder, inboxRefusals } from '../inbox-view'
import { MAX_PATH } from '../contract/values'
import { defineCapability, method } from './define'

const root = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))

export const inboxChats = defineCapability({
  name: 'inbox-chats',
  rule: 'one',
  main: {
    methods: {
      list: method({
        input: v.object({ root }),
        output: v.object({
          /** Die Kennung der Inbox: Alle Worktrees eines Projekts teilen sich eine. */
          inbox: v.string(),
          rows: v.array(inboxGlance),
          /** An wen eine neue Unterhaltung gehen kann. */
          contacts: v.array(inboxContact)
        }),
        reasons: [],
        sync: false
      }),
      read: method({
        input: v.object({ root, id: v.string() }),
        output: v.object({
          glance: inboxGlance,
          /** Die letzten; davor stehen noch `earlier`. */
          messages: v.array(inboxMessageView),
          earlier: v.number(),
          orders: v.array(inboxOrder),
          /** An wen es hier weitergehen kann, zuerst der, der zuletzt schrieb. */
          contacts: v.array(inboxContact)
        }),
        reasons: ['missing'],
        sync: false
      }),
      /** `key`: dieselbe Kennung, dieselbe Nachricht. Die Antwort nennt die Unterhaltung. */
      act: method({
        input: v.object({ root, key: v.pipe(v.string(), v.uuid()), move: inboxMove }),
        output: v.object({ chat: v.string() }),
        reasons: inboxRefusals,
        sync: false,
        writes: { maybe: 'uncertain' }
      })
    }
  }
})

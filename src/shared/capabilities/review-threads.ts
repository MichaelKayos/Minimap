/**
 * `review-threads` (Haupt und Renderer, ein Anbieter; vorher der Beitrag der Inbox an den Workflow,
 * erweiterungen/27): die Gespräche der Prüfung eines Tickets im Modell des Workflows
 * (`../workflow/review-thread.ts`). Rückgabe, schnelle Abnahme und Notizen lesen sie im Hauptprozess, der Prüfchat im
 * Fenster. Nur eine Kern-Erweiterung bietet sie an (`OFFERED_BY: 'core'`, auch nach erweiterungen/35).
 *
 * Ohne Anbieter, oder wenn `root` mit `none` antwortet, gelten Rückgabe und Abnahme ohne Gespräch, und die Notizen
 * liegen im Ordner des Fensters. Antwortet `root` mit `unresolved` oder `unavailable`, gibt es keine Wurzel: keine
 * Notizen im Ordner des Fensters, damit ein kurzer Ausfall das Journal eines Tickets nicht teilt.
 *
 * Haupt ganz asynchron, damit ein Anbieter später im Erweiterungs-Host laufen kann; im Fenster synchron nur, was
 * reaktiv gelesen wird.
 */
import * as v from 'valibot'
import { participantSchema, participantsSchema } from '../agent-profiles/model'
import { MAX_PATH } from '../contract/values'
import {
  reviewId,
  reviewLink,
  reviewMessage,
  reviewQuestion,
  reviewThread,
  reviewThreadQuery
} from '../workflow/review-thread'
import { defineCapability, method } from './define'

const absolute = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))
const messages = v.pipe(v.array(reviewMessage), v.maxLength(100_000))

export const reviewThreads = defineCapability({
  name: 'review-threads',
  rule: 'one',
  main: {
    methods: {
      /** Wurzel und Kennung der Gespräche für den Ordner eines Fensters; `none`: der Anbieter führt dort keine. */
      root: method({
        input: v.object({ context: absolute }),
        output: v.object({ root: absolute, id: reviewId }),
        reasons: ['none', 'unresolved'],
        sync: false
      }),
      /** Je Ticket die Verknüpfung mit einem Chat. */
      links: method({
        input: v.object({ id: reviewId }),
        output: v.array(v.object({ path: v.pipe(v.string(), v.maxLength(MAX_PATH)), link: reviewLink })),
        reasons: [],
        sync: false
      }),
      /** Die Nachrichten eines Chats; `null`, wenn er im Stand fehlt. */
      messages: method({
        input: v.object({ root: absolute, chatId: reviewId }),
        output: v.nullable(messages),
        reasons: [],
        sync: false
      })
    }
  },
  renderer: {
    methods: {
      /** Nachrichten und Teilnehmer eines Chats im Stand des Fensters; `null`, wenn er fehlt. */
      chat: method({
        input: v.object({ chatId: reviewId }),
        output: v.nullable(v.object({ messages, participants: v.optional(participantsSchema) })),
        reasons: [],
        sync: true
      }),
      /** Die Agenten, die eine Rückfrage bekommen können; mit `participants` nur die des Chats. */
      recipients: method({
        input: v.object({ participants: v.optional(participantsSchema) }),
        output: v.array(
          v.object({ id: v.pipe(v.string(), v.maxLength(100)), name: v.pipe(v.string(), v.maxLength(1_000)) })
        ),
        reasons: [],
        sync: true
      }),
      /** Der Name eines Teilnehmers in der Sprache des Fensters. */
      name: method({
        input: v.object({ participant: participantSchema }),
        output: v.pipe(v.string(), v.maxLength(1_000)),
        reasons: [],
        sync: true
      }),
      /** Ob der Stand geladen ist und ob er sich lesen ließ. */
      state: method({
        input: v.undefined(),
        output: v.object({ loaded: v.boolean(), unavailable: v.boolean() }),
        reasons: [],
        sync: true
      }),
      list: method({ input: v.undefined(), output: v.array(reviewThread), reasons: [], sync: false }),
      /** Das Gespräch eines Tickets; `null`, wenn es keines gibt. */
      read: method({ input: reviewThreadQuery, output: v.nullable(reviewThread), reasons: [], sync: false }),
      /** Stellt eine Rückfrage; `refused`: endgültig abgelehnt, `changed`: eine andere Frage ist noch offen. */
      ask: method({
        input: reviewQuestion,
        output: v.object({ id: reviewId }),
        reasons: ['refused', 'changed'],
        sync: false
      }),
      /** Verwirft eine Frage, deren Zustellung offen blieb. */
      discard: method({
        input: v.object({ path: reviewQuestion.entries.path, requestId: reviewId }),
        output: v.literal(true),
        reasons: ['changed'],
        sync: false
      })
    },
    /** `deliveries`: die Zustellungen einer Nachricht (Prop `message`). */
    components: ['deliveries']
  }
})

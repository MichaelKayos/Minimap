/**
 * Anwendungsfall 2 „Dem Menschen etwas zeigen“ (agenten-zugriff/10, Q8, E5): eine Ansicht, Datei, Session oder ein
 * Ticket öffnen, einen Schritt zurückgehen, eine Stelle markieren. Alles Stufe Steuern und Wirkung `navigate`. Die Menge
 * ist geschlossen: Keine Operation tippt, sendet, hängt an, setzt fort oder beantwortet eine Freigabe. Rein.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../../brands'
import { COMMON_REASONS, defineOperation } from '../define-operation'
import { STEER_OUTCOMES, steeredFileEntries, steeredPlaceEntries, steeredViewEntries } from '../steering'
import { viewWindowSchema, windowReferenceSchema } from '../view'

/** So lange wartet der Handler höchstens auf die Antwort des Fensters, danach `operation-failed`. */
const STEER_WAIT_MS = 10_000

const window = { window: v.optional(windowReferenceSchema.entries.windowId) }

const NO_WINDOW = { 'no-window': 'absent' } as const
const OPEN_REASONS = { ...NO_WINDOW, 'not-found': COMMON_REASONS['not-found'] } as const

const outcomeSchema = v.strictObject({
  outcome: v.picklist(STEER_OUTCOMES),
  window: viewWindowSchema.entries.window,
  visibility: viewWindowSchema.entries.visibility
})

/** Was alle sechs gemeinsam haben. */
const showing = {
  useCase: 'show-the-human-something',
  access: 'control',
  effect: 'navigate',
  needsApp: true,
  output: outcomeSchema,
  longestWaitMs: STEER_WAIT_MS
} as const

const OUTCOME =
  ' Outcome shown: it is on screen. Outcome suggested: the human is busy and sees a suggestion with an Open button; ' +
  'do not repeat the call. Without a window id, the most recently focused window of your environment.'

export const openView = defineOperation({
  ...showing,
  id: 'open.view',
  input: v.pipe(
    v.object({ ...steeredViewEntries, ...window }),
    v.check(({ view, feature }) => view !== 'board' || feature !== undefined),
    v.check(({ view, ticket }) => view !== 'review' || ticket !== undefined),
    v.check(({ view, page }) => (view === 'page') === (page !== undefined))
  ),
  reasons: OPEN_REASONS,
  description:
    'Opens a view in Minimap for the human: grid (all sessions), board (needs feature), features (optional epic), ' +
    'workflows, review (needs ticket, a path in your environment), worktree (optional path, without it the main ' +
    'folder), costs, archive, ended, projectMap, imports, or page with the name of an extension page such as inbox.' +
    OUTCOME
})

export const openFile = defineOperation({
  ...showing,
  id: 'open.file',
  input: v.object({ ...steeredFileEntries, ...window }),
  reasons: OPEN_REASONS,
  description:
    'Opens a file of your environment for the human, optionally at a line. The path is relative to the environment ' +
    'folder; anything outside is outside-scope.' +
    OUTCOME
})

export const openSession = defineOperation({
  ...showing,
  id: 'open.session',
  input: v.object({ session: sessionIdSchema, ...window }),
  reasons: OPEN_REASONS,
  description:
    'Shows a session of your environment to the human. It only shows: it never types, sends, attaches, resumes or ' +
    'answers an approval.' +
    OUTCOME
})

export const openTicket = defineOperation({
  ...showing,
  id: 'open.ticket',
  input: v.object({ ticket: steeredFileEntries.file, ...window }),
  reasons: OPEN_REASONS,
  description:
    'Opens a ticket on its board for the human. ticket is its Markdown path relative to the environment folder, as ' +
    'view_show gives it.' +
    OUTCOME
})

export const goBack = defineOperation({
  ...showing,
  id: 'go.back',
  // Ein zweiter Aufruf geht einen Schritt weiter zurück.
  idempotent: false,
  input: v.object({ ...window }),
  reasons: { ...NO_WINDOW, 'no-previous-view': 'absent' },
  description:
    "Goes one step back in the human's view history, like the Back button. no-previous-view: there is nothing to go " +
    'back to.' +
    OUTCOME
})

export const viewHighlight = defineOperation({
  ...showing,
  id: 'view.highlight',
  input: v.pipe(
    v.object({ ...steeredPlaceEntries, ...window }),
    v.check(({ file, ticket, session }) => [file, ticket, session].filter((one) => one !== undefined).length === 1),
    v.check(({ file, line }) => line === undefined || file !== undefined)
  ),
  reasons: { ...OPEN_REASONS, 'not-visible': 'absent' },
  description:
    'Marks one place on screen for a few seconds without changing the view: a file (with line: that line in the open ' +
    'file), a ticket or a session. Exactly one of file, ticket, session. not-visible: the place is not on screen, open ' +
    'it first.'
})

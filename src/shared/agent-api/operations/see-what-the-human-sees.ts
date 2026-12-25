/**
 * Anwendungsfall 1 „Sehen, was der Mensch sieht“ (agenten-zugriff/08, Spec `agenten-api.md`): `view.windows` nennt die
 * Fenster der Umgebung des Aufrufers, `view.show` die Ansicht eines davon, strukturiert und als Text wie das Zitat im
 * Composer. Beide lesen nur (Stufe Ansicht) und geben Verweise heraus, nie Inhalte. `view.capture` (agenten-zugriff/09)
 * gibt dazu den Blick, ein Bild des Fensters, nur mit der Stufe Sehen. Rein.
 */
import * as v from 'valibot'
import { defineOperation } from '../define-operation'
import { glanceSchema } from '../glance'
import { viewSnapshotSchema, viewWindowSchema, windowReferenceSchema } from '../view'

/** Die eigenen Gründe des Anwendungsfalls; `outside-scope` ist ein allgemeiner (Zugriff). */
const VIEW_REASONS = { 'no-window': 'absent' } as const

/** Die Gründe nur des Blicks: Fenster im Tray oder minimiert, oder die Aufnahme scheiterte. */
const GLANCE_REASONS = { 'window-hidden': 'absent', 'capture-failed': 'other' } as const

const windowId = windowReferenceSchema.entries.windowId

export const viewWindows = defineOperation({
  id: 'view.windows',
  useCase: 'see-what-the-human-sees',
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({}),
  output: v.strictObject({ windows: v.array(viewWindowSchema) }),
  reasons: {},
  description:
    'Lists the Minimap windows of your environment, the most recently focused first, with their visibility ' +
    '(shown, unfocused, minimized, tray). Use a window id with view_show.'
})

export const viewShow = defineOperation({
  id: 'view.show',
  useCase: 'see-what-the-human-sees',
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({ window: v.optional(windowId) }),
  output: viewSnapshotSchema,
  reasons: VIEW_REASONS,
  description:
    'What the human sees in Minimap right now: the open file with line and selection, the session with its status, ' +
    'the board with feature and ticket, or another page, as references, never contents. Without a window id, the ' +
    'most recently focused window of your environment. Read files with your own tools.'
})

export const viewCapture = defineOperation({
  id: 'view.capture',
  useCase: 'see-what-the-human-sees',
  access: 'see',
  effect: 'read',
  needsApp: true,
  image: true,
  input: v.object({ window: v.optional(windowId) }),
  output: glanceSchema,
  reasons: { ...VIEW_REASONS, ...GLANCE_REASONS },
  description:
    'A PNG image of a Minimap window as the human sees it (long edge at most 1568 px), with the same view as ' +
    'view_show, the capture time and the image size. Without a window id, the most recently focused window of your ' +
    'environment. A minimized window or one hidden in the tray is window-hidden. partial: ["studio"] means a studio ' +
    'preview is missing from the image. Minimap does not keep the image.'
})

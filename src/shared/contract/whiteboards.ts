/**
 * Vertrag der gespeicherten Whiteboards (app-whiteboards/05, 06): auflisten, öffnen, speichern. Die Umgebung ist die des
 * Fensters. Neue Dateien legt der Hauptprozess an seinem Speicherort an; `open` und `save` mit `path` erreichen jede
 * `.canvas` der Umgebung, denn ein schon geöffnetes Whiteboard bleibt in seiner Datei, auch wenn der Speicherort wechselt.
 */
import * as v from 'valibot'
import { MAX_WHITEBOARD_NAME } from '../whiteboard/file-name'
import type { Board } from '../whiteboard/board'
import {
  WHITEBOARD_REASONS,
  type ListedWhiteboard,
  type UnreadableWhiteboard,
  type WhiteboardFile,
  type WhiteboardPage,
  type WhiteboardTarget
} from '../whiteboard/saved'
import { boardSchema, pageSchema } from '../whiteboard/schema'
import { none, request, schemaOf } from './define'
import { filledEntry } from './values'

const count = v.pipe(v.number(), v.integer(), v.minValue(1))
const version = v.pipe(v.string(), v.maxLength(128))
const board = schemaOf<Board>()(boardSchema)
const page = schemaOf<WhiteboardPage>()(pageSchema)
const reason = v.picklist(WHITEBOARD_REASONS)

const file = schemaOf<WhiteboardFile>()(v.object({ path: filledEntry, name: v.string(), version }))
const folder = v.exactOptional(v.string())
const listed = schemaOf<ListedWhiteboard>()(v.object({ ...file.entries, folder, page: v.exactOptional(page) }))
const unreadable = schemaOf<UnreadableWhiteboard>()(v.object({ path: filledEntry, name: v.string(), folder, reason }))

const target = schemaOf<WhiteboardTarget>()(
  v.variant('kind', [
    v.object({ kind: v.literal('new'), name: v.pipe(v.string(), v.maxLength(MAX_WHITEBOARD_NAME)) }),
    v.object({ kind: v.literal('page'), page }),
    v.object({
      kind: v.literal('file'),
      path: filledEntry,
      version: v.nullable(version),
      base: v.exactOptional(board),
      page: v.exactOptional(page)
    })
  ])
)

const drawing = { board, cards: v.exactOptional(count) }
const opened = v.object({ file: listed, ...drawing })
const saved = v.object({ ...file.entries, merged: v.exactOptional(v.object(drawing)) })
const problem = v.object({ reason })
const found = { files: v.array(listed), unreadable: v.array(unreadable), truncated: v.exactOptional(v.literal(true)) }
const list = v.union([v.object(found), problem])

export const whiteboards = {
  /** Die Whiteboards am Speicherort; was sich nicht lesen lässt, steht mit seinem Grund daneben. Für die Datei einer Seite. */
  list: request('whiteboards.list', { in: none, out: list, reads: true }),
  /** Ebenso die des ganzen Projekts, ohne Vorlagen: dieselben Dateien wie in der Bibliothek. Für „Whiteboard öffnen“. */
  listProject: request('whiteboards.list-project', { in: none, out: list, reads: true }),
  /** Ein gespeichertes Whiteboard mit seiner Zeichnung und der Zahl der Karten, die nur der Editor zeigt. */
  open: request('whiteboards.open', {
    in: v.object({ path: filledEntry }),
    out: v.union([opened, problem]),
    reads: true
  }),
  /** Speichert; überschreibt ohne `version: null` nie, was die Oberfläche nicht gelesen hat, und führt mit `base` zusammen. */
  save: request('whiteboards.save', { in: v.object({ board, target }), out: v.union([saved, problem]) })
}

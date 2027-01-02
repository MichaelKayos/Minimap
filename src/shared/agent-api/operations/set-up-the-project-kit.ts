/**
 * Anwendungsfall „Das Projekt-Kit einrichten“ (geteilte-domaene/11, ADR 0055): `project-kit.status` sagt, was unter
 * `.minimap/kit.mjs` liegt; `project-kit.preview` zeigt den Diff, `project-kit.write` und `project-kit.remove` ändern die
 * Datei. Die letzten drei löst nur der Mensch am Fenster aus: Die Datei ist ausführbarer Code im Projekt. Rein.
 */
import * as v from 'valibot'
import { schemaOf } from '../../contract/define'
import { diffView } from '../../contract/git'
import { KIT_FILE } from '../../project-kit/head'
import { KIT_ACTIONS, KIT_DEVIATIONS, KIT_STATES, type KitStatus } from '../../project-kit/install'
import { defineOperation } from '../define-operation'

const useCase = 'set-up-the-project-kit'
const FOR_THE_HUMAN = 'For the human only, in the Minimap window: '
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

const status = schemaOf<KitStatus>()(
  v.strictObject({
    state: v.picklist(KIT_STATES),
    deviation: v.nullable(v.picklist(KIT_DEVIATIONS)),
    installed: v.nullable(version),
    offered: version,
    writable: v.boolean(),
    removable: v.boolean()
  })
)

const unavailable = { unavailable: 'other' } as const
const UNAVAILABLE = 'unavailable: this Minimap has no template of the kit.'

export const projectKitStatus = defineOperation({
  id: 'project-kit.status',
  useCase,
  access: 'see',
  effect: 'read',
  needsApp: true,
  input: v.strictObject({}),
  output: status,
  reasons: unavailable,
  description:
    `State of the project kit ${KIT_FILE} in your environment, the script that answers questions about the board ` +
    'without Minimap. "state": missing, current, outdated or modified; "deviation" says why it is modified (edited, ' +
    'newer than this Minimap, unmarked, link, unreadable). "installed" is the version in the file, "offered" the one ' +
    `Minimap would write. Only the human writes or removes it, in the window. ${UNAVAILABLE}`
})

/** Der Stand, den der Diff zeigte; undurchsichtig, nur zum Zurückgeben. */
const token = v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/))
/** Der Mensch hat bestätigt, dass eine abweichende Datei verloren geht. */
const change = v.strictObject({ token, replace: v.boolean() })

const human = { useCase, access: 'control', needsApp: true, callers: 'human' } as const
const CHANGE_REASONS =
  'revision-changed: the file is no longer what the diff showed. kit-modified: the file differs and "replace" is not ' +
  'set. kit-foreign: not a kit of Minimap, it is never touched. refused: the project does not allow setup. ' +
  `write-failed: nothing was changed. ${UNAVAILABLE}`
const changeReasons = {
  ...unavailable,
  'revision-changed': 'conflict',
  'kit-modified': 'other',
  'kit-foreign': 'other',
  refused: 'other',
  'write-failed': 'other'
} as const

export const projectKitPreview = defineOperation({
  ...human,
  id: 'project-kit.preview',
  effect: 'read',
  input: v.strictObject({ action: v.picklist(KIT_ACTIONS) }),
  output: v.strictObject({ status, token, diff: diffView }),
  reasons: { ...unavailable, refused: 'other', 'kit-foreign': 'other', missing: 'absent' },
  description:
    `${FOR_THE_HUMAN}the diff that writing or removing ${KIT_FILE} would make, with the token both need. ` +
    'refused: the project does not allow setup. ' +
    `kit-foreign: not a kit of Minimap, it is never touched. missing: there is nothing to remove. ${UNAVAILABLE}`
})

export const projectKitWrite = defineOperation({
  ...human,
  id: 'project-kit.write',
  effect: 'write',
  input: change,
  output: status,
  reasons: changeReasons,
  description: `${FOR_THE_HUMAN}writes ${KIT_FILE} as shown in the diff. ${CHANGE_REASONS}`
})

export const projectKitRemove = defineOperation({
  ...human,
  id: 'project-kit.remove',
  effect: 'write',
  input: change,
  output: status,
  reasons: { ...changeReasons, missing: 'absent' },
  description: `${FOR_THE_HUMAN}deletes ${KIT_FILE}. missing: there is no file. ${CHANGE_REASONS}`
})

/** Die Operationen des Projekt-Kits in der Reihenfolge des Kernkatalogs. */
export const PROJECT_KIT_OPERATIONS = [projectKitStatus, projectKitPreview, projectKitWrite, projectKitRemove] as const

/**
 * Aus einer Idee wird ein Draft-PR (remote-control/22): wohin er geht, der Auftrag vom Handy und warum es nicht ging.
 */
import * as v from 'valibot'

const uuid = v.pipe(v.string(), v.uuid())
const repository = v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9-]*\/[\w-][\w.-]*$/i), v.maxLength(200))

/**
 * `no-remote`: `origin` liegt nicht auf GitHub. `policy`: Das Projekt verlangt Hooks oder Signaturen, die Minimap nicht
 * ausführt, oder ein Merge ist offen. `branch`: Im Worktree ist nicht der Branch der Idee ausgecheckt, oder der
 * Hauptbranch fehlt. `foreign`: Der Branch ändert mehr als den Entwurf. `changed`: Repository oder Sichtbarkeit sind
 * andere als gezeigt. `handed`: Der Autopilot hat ihn. `closed`: Der Pull Request ist geschlossen oder gemergt.
 */
const publishReasons = [
  'gone',
  'busy',
  'no-remote',
  'signed-out',
  'rights',
  'policy',
  'branch',
  'foreign',
  'empty',
  'changed',
  'closed',
  'handed',
  'commit',
  'push',
  'github'
] as const
export type PublishReason = (typeof publishReasons)[number]
const refused = v.object({ reason: v.picklist(publishReasons) })

/** Das Repository des Draft-PRs, und ob es jeder lesen kann. */
const place = { repository, isPublic: v.boolean() }
export type IdeaPlace = { repository: string; isPublic: boolean }
export const remoteTarget = v.union([v.object(place), refused])
export type RemoteTarget = v.InferOutput<typeof remoteTarget>

/** Der Auftrag nennt, was das Handy zeigte. `request`: Derselbe Aufruf legt nie zweimal an, auch nach einer Netzstörung. */
export const remotePublish = v.strictObject({ request: uuid, id: uuid, ...place })
export type RemotePublish = v.InferOutput<typeof remotePublish>

const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const remotePublished = v.union([v.object({ number }), refused])
export type RemotePublished = v.InferOutput<typeof remotePublished>

/** Wie es um den Pull Request einer Idee steht; `problem`: warum der letzte Versuch scheiterte. */
export const remotePublication = v.object({
  number: v.optional(number),
  running: v.optional(v.literal(true)),
  problem: v.optional(v.picklist(publishReasons))
})
export type RemotePublication = v.InferOutput<typeof remotePublication>

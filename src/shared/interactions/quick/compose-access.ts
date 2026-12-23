/**
 * Das Blatt „Berechtigungsmatrix“ im Compose-Baum (agent-driven-interactions/57, komponenten.md „access“): Rollen und
 * Ressourcen, die der Agent nennt; je Rolle und Ressource eine Zelle mit der vorgeschlagenen Stufe `none`, `read` oder
 * `write`. Vorgabe jeder Zelle ist `none` (kein Zugriff), auch im unberührten Entwurf.
 *
 * Der Wert ist eine Liste der Stufen in der Reihenfolge des Inhalts, Rolle für Rolle und darin Ressource für Ressource
 * (Stelle `rolle * Ressourcenzahl + ressource`). Zugeordnet wird über die IDs (`withAccess`); wie die Oberfläche
 * Zeilen sortiert, ändert daran nichts. Werte im Entwurf sind Text, Zahl oder eine Liste lokaler IDs
 * (`composeValuesSchema`); die Stufen sind lokale IDs.
 *
 * Die Matrix ist nur Planung: Minimap vergibt, ändert und liest keine echten Rechte, weder eigene noch die eines
 * Providers. Grenzen nach der Spezifikation (`quick.mjs`): 1 bis 50 Rollen und Ressourcen, Namen bis 2000 Zeichen.
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Die Stufen einer Zelle, wie sie in der Antwort stehen, in der Reihenfolge der Bedienung. */
export const ACCESS_LEVELS = ['none', 'read', 'write'] as const
export type AccessLevel = (typeof ACCESS_LEVELS)[number]

/** Die Vorgabe jeder Zelle: kein Zugriff. */
export const ACCESS_DEFAULT: AccessLevel = 'none'

const ACCESS_LIMITS = { entries: 50, text: 2_000 } as const

const namedList = v.pipe(
  v.array(v.strictObject({ id: localIdSchema, label: filledText(ACCESS_LIMITS.text) })),
  v.minLength(1),
  v.maxLength(ACCESS_LIMITS.entries)
)

/** Die Rollen und die Ressourcen, wie Inhalt und Blatt sie tragen: je 1 bis 50 mit ID und Namen. */
export const accessRolesSchema = namedList
export const accessResourcesSchema = namedList

/** Das Blatt mit dem ID-Schema des Baums. */
export const accessLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('access'),
    id,
    label: filledText(200),
    roles: accessRolesSchema,
    resources: accessResourcesSchema,
    optional: v.exactOptional(v.boolean())
  })

interface AccessShape {
  roles: readonly { id: string }[]
  resources: readonly { id: string }[]
}

const isLevel = (value: unknown): value is AccessLevel => ACCESS_LEVELS.some((level) => level === value)

/** Ob ein Wert passt, als Entwurf wie als Antwort: je Rolle und Ressource genau eine Stufe. */
export const accessFits = (leaf: AccessShape, value: unknown): value is AccessLevel[] =>
  Array.isArray(value) && value.length === leaf.roles.length * leaf.resources.length && value.every(isLevel)

/** Die Stufen aller Zellen; ohne passenden Wert ist jede Zelle `none`. */
export const accessLevelsOf = (leaf: AccessShape, value: unknown): AccessLevel[] =>
  accessFits(leaf, value)
    ? [...value]
    : Array.from({ length: leaf.roles.length * leaf.resources.length }, () => ACCESS_DEFAULT)

/** Die Stelle einer Zelle im Wert; `undefined` bei fremder Rolle oder Ressource. */
export function accessIndexOf(leaf: AccessShape, roleId: string, resourceId: string): number | undefined {
  const role = leaf.roles.findIndex((entry) => entry.id === roleId)
  const resource = leaf.resources.findIndex((entry) => entry.id === resourceId)
  return role < 0 || resource < 0 ? undefined : role * leaf.resources.length + resource
}

/** Die Stufe einer Zelle; ohne Wert die Vorgabe. */
export function accessLevelAt(leaf: AccessShape, value: unknown, roleId: string, resourceId: string): AccessLevel {
  const at = accessIndexOf(leaf, roleId, resourceId)
  return (at === undefined ? undefined : accessLevelsOf(leaf, value)[at]) ?? ACCESS_DEFAULT
}

/** Der Wert, nachdem der Nutzer eine Zelle setzt; `undefined` bei fremder Rolle oder Ressource. */
export function withAccess(leaf: AccessShape, value: unknown, roleId: string, resourceId: string, level: AccessLevel) {
  const at = accessIndexOf(leaf, roleId, resourceId)
  if (at === undefined) return undefined
  return accessLevelsOf(leaf, value).map((entry, index) => (index === at ? level : entry))
}

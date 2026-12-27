/**
 * Kurztyp `access`: Rechtevorschläge pro Rolle prüfen (agent-driven-interactions/57, E11, komponenten.md „access“).
 * Der Agent nennt Rollen und Ressourcen mit ID und Namen; der Nutzer schlägt je Rolle und Ressource eine Stufe vor:
 * kein Zugriff (`none`, Vorgabe), lesen (`read`) oder bearbeiten (`write`), dazu eine Begründung.
 *
 * Die Antwort ist `{grants, reason}`: `grants` nennt jede Zelle genau einmal, Rolle für Rolle in der Reihenfolge des
 * Agenten, auch die ohne Zugriff. Begründung: Sobald eine Zelle über `none` hinausgeht, braucht der Vorschlag eine
 * Begründung mit sichtbarem Text; nur ein Vorschlag ganz ohne Zugriff kommt ohne aus (leerer Text). So verlangt im
 * Beispiel aus `quick.mjs` der Zugriff von Gästen auf Rohdaten eine Begründung, ohne dass Minimap Rollen oder
 * Ressourcen deutet: Der Inhalt trägt keine Markierung für empfindliche Daten.
 *
 * Die Antwort ist ein Vorschlag zur Planung: Minimap vergibt keine Rechte, ändert keine Freigaben (Ticket 10) und
 * keine Konfiguration eines Providers. Im App-Rahmen ist access ein Compose-Baum aus dem Blatt `grants`
 * (`compose-access.ts`, trägt Rollen und Ressourcen) und dem optionalen Textblatt `reason`. Vorschau und Host rechnen
 * die Antwort mit derselben Funktion (`accessPayloadOf`).
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { jsonLength } from '../canonical-json'
import { MAX_EVENT_LENGTH } from '../events'
import { localIdSchema } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import {
  ACCESS_LEVELS,
  accessIndexOf,
  accessLevelsOf,
  accessResourcesSchema,
  accessRolesSchema
} from './compose-access'
import { TEXT_MAX } from './compose-text'
import { composePayloadOf, leafOf, type ComposeNode, type ComposeValues } from './compose-tree'
import { notesField } from './field-type'
import type { QuickType } from './quick-type'

const accessContent = v.strictObject({
  type: v.literal('access'),
  roles: accessRolesSchema,
  resources: accessResourcesSchema
})

type AccessContent = v.InferOutput<typeof accessContent>

const accessAnswer = v.strictObject({
  grants: v.array(
    v.strictObject({ roleId: localIdSchema, resourceId: localIdSchema, access: v.picklist(ACCESS_LEVELS) })
  ),
  reason: v.pipe(v.string(), v.maxLength(TEXT_MAX))
})

type AccessAnswer = v.InferOutput<typeof accessAnswer>
type Grant = AccessAnswer['grants'][number]

/**
 * Was neben den Zellen ins Ereignis muss: die Begründung im ungünstigsten Fall (jedes Zeichen als `\u0000`
 * geschrieben) und die Hülle des Ereignisses (IDs, Fassung, Folge, Art).
 */
const ANSWER_RESERVE = TEXT_MAX * 6 + 2_000

/**
 * Ob die volle Antwort im ungünstigsten Fall (jede Zelle `write`) in ein Ereignis passt. Die Antwort nennt jede Zelle;
 * 50 Rollen mal 50 Ressourcen mit langen IDs sprengen sonst die Grenze eines Ereignisses (`MAX_EVENT_LENGTH`), und die
 * Seite bliebe unbeantwortbar. Darum lehnt schon das Anlegen eine zu große Matrix ab.
 */
const answerFits = (content: Pick<AccessContent, 'roles' | 'resources'>): boolean =>
  jsonLength({
    grants: content.roles.flatMap((role) =>
      content.resources.map((resource) => ({ roleId: role.id, resourceId: resource.id, access: 'write' }))
    )
  }) +
    ANSWER_RESERVE <=
  MAX_EVENT_LENGTH

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const ACCESS_FIELDS = { grants: 'grants', reason: 'reason' } as const

/** Der Baum, den der Baustein zeigt: die Matrix mit Rollen und Ressourcen, darunter die Begründung. */
const accessTreeOf = (content: Pick<AccessContent, 'roles' | 'resources'>): ComposeNode[] => [
  {
    kind: 'access',
    id: ACCESS_FIELDS.grants,
    label: ACCESS_FIELDS.grants,
    roles: content.roles,
    resources: content.resources
  },
  notesField(ACCESS_FIELDS.reason, true)
]

/** Ob der Vorschlag eine Begründung braucht: sobald eine Zelle über „kein Zugriff“ hinausgeht. */
export const reasonNeeded = (grants: readonly Pick<Grant, 'access'>[]): boolean =>
  grants.some((grant) => grant.access !== 'none')

/** Ob die Begründung zum Vorschlag reicht. */
const reasonFits = (grants: readonly Pick<Grant, 'access'>[], reason: string): boolean =>
  !reasonNeeded(grants) || /\S/.test(reason)

/**
 * Die Antwort zu einem Entwurf: jede Zelle mit ihrer Stufe und die Begründung (unberührt leer); `undefined`, solange
 * der Nutzer keine Zelle gesetzt hat oder eine Begründung fehlt. Dieselbe Rechnung im Host, im Rahmen und in der
 * Vorschau.
 */
export function accessPayloadOf(nodes: readonly ComposeNode[], values: unknown): AccessAnswer | undefined {
  const payload = composePayloadOf(nodes, values)
  const leaf = leafOf(nodes, ACCESS_FIELDS.grants)
  if (!payload || leaf?.kind !== 'access') return undefined
  const levels = accessLevelsOf(leaf, payload[ACCESS_FIELDS.grants])
  const grants = leaf.roles.flatMap((role, r) =>
    leaf.resources.map((resource, s) => ({
      roleId: role.id,
      resourceId: resource.id,
      access: levels[r * leaf.resources.length + s] ?? 'none'
    }))
  )
  const note = payload[ACCESS_FIELDS.reason]
  const reason = typeof note === 'string' ? note : ''
  return reasonFits(grants, reason) ? { grants, reason } : undefined
}

/** Was eine Antwort falsch macht: Form, fremde, doppelte oder fehlende Zelle, Zugriff ohne Begründung. */
function answerProblem(content: AccessContent, payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  const read = v.safeParse(accessAnswer, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const { grants, reason } = read.output
  const seen = new Set<number>()
  for (const [index, { roleId, resourceId }] of grants.entries()) {
    const path = `${base}/grants/${index}`
    if (!content.roles.some((role) => role.id === roleId)) return breach(`${path}/roleId`, 'known_option')
    if (!content.resources.some((resource) => resource.id === resourceId))
      return breach(`${path}/resourceId`, 'known_option')
    const at = accessIndexOf(content, roleId, resourceId) ?? -1
    if (seen.has(at)) return breach(path, 'unique_ids')
    seen.add(at)
  }
  if (seen.size < content.roles.length * content.resources.length) return breach(`${base}/grants`, 'too_few')
  return reasonFits(grants, reason) ? undefined : breach(`${base}/reason`, 'required')
}

export const accessType: QuickType<'access', AccessContent> = {
  type: 'access',
  content: accessContent,
  rules(content) {
    const role = firstRepeat(content.roles.map((entry) => entry.id))
    if (role !== undefined) return breach(`/content/roles/${role}/id`, 'unique_ids')
    const resource = firstRepeat(content.resources.map((entry) => entry.id))
    if (resource !== undefined) return breach(`/content/resources/${resource}/id`, 'unique_ids')
    return answerFits(content) ? undefined : breach('/content', 'too_many')
  },
  title: () => undefined,
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: accessTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? accessPayloadOf(accessTreeOf(content), selection['values']) : undefined,
  valuesOf(content, payload): ComposeValues | undefined {
    const read = v.safeParse(accessAnswer, payload)
    if (!read.success || answerProblem(content, payload, '')) return undefined
    const levelOf = (roleId: string, resourceId: string) =>
      read.output.grants.find((grant) => grant.roleId === roleId && grant.resourceId === resourceId)?.access ?? 'none'
    return {
      [ACCESS_FIELDS.grants]: content.roles.flatMap((role) =>
        content.resources.map((resource) => levelOf(role.id, resource.id))
      ),
      [ACCESS_FIELDS.reason]: read.output.reason
    }
  }
}

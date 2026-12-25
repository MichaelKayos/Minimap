/**
 * Work Items lesen (azure-devops/03): die Abfrage in WIQL und die Antworten des Dienstes. Namen von Arten und Zuständen
 * kommen vom Dienst; sie stehen nur als Text in Anführungszeichen in der Abfrage. Nach der Dokumentation von Microsoft
 * gebaut, am echten Dienst nicht geprüft (ADR 0057).
 */
import * as v from 'valibot'
import {
  isClosedCategory,
  type WorkItem,
  type WorkItemStanding,
  type WorkItemTextField,
  type WorkItemType
} from '../../ports/azure-devops'

/** Die mehrzeiligen Felder beim Dienst. Welche ein Projekt hat, bestimmt sein Prozess. */
const TEXT_FIELDS = [
  ['description', 'System.Description'],
  ['reproSteps', 'Microsoft.VSTS.TCM.ReproSteps'],
  ['criteria', 'Microsoft.VSTS.Common.AcceptanceCriteria']
] as const satisfies readonly (readonly [WorkItemTextField, string])[]
/** Diese gehören zu jedem Prozess. */
const FIELDS = [
  'System.Title',
  'System.WorkItemType',
  'System.State',
  'System.Parent',
  'System.AssignedTo',
  'System.IterationPath',
  'System.AreaPath'
]

const quoted = (name: string): string => `'${name.replaceAll("'", "''")}'`

/**
 * WIQL kennt keine Kategorien: Je Art sind ihre erledigten Zustände ausgenommen. Eine Art ohne solche und eine unbekannte
 * bleiben ganz in der Abfrage; sie fehlen nicht still.
 */
export function openQuery(types: readonly WorkItemType[]): string {
  const conditions = types.flatMap(({ name, states }) => {
    const closed = states.filter(({ category }) => isClosedCategory(category)).map((state) => quoted(state.name))
    if (closed.length === 0) return []
    return [` AND ([System.WorkItemType] <> ${quoted(name)} OR [System.State] NOT IN (${closed.join(', ')}))`]
  })
  return (
    'SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project' +
    `${conditions.join('')} ORDER BY [System.Id]`
  )
}

/** `errorPolicy: 'fail'`: Fehlt eines, scheitert der Aufruf, statt es still wegzulassen. */
export const batchBody = (ids: readonly number[], texts: readonly WorkItemTextField[]) => ({
  ids,
  fields: [...FIELDS, ...TEXT_FIELDS.flatMap(([key, name]) => (texts.includes(key) ? name : []))],
  errorPolicy: 'fail'
})

/** `errorPolicy: 'omit'`: Was fehlt oder nicht lesbar ist, lässt der Dienst weg, statt den Aufruf scheitern zu lassen. */
export const standingsBody = (ids: readonly number[]) => ({
  ids,
  fields: ['System.TeamProject', 'System.WorkItemType', 'System.State'],
  errorPolicy: 'omit'
})

const id = v.pipe(v.number(), v.integer(), v.minValue(1))

export const typesAnswer = v.pipe(
  v.object({
    value: v.array(
      v.object({
        name: v.string(),
        states: v.optional(v.array(v.object({ name: v.string(), category: v.optional(v.string(), '') })), [])
      })
    )
  }),
  v.transform(({ value }): WorkItemType[] => value)
)

/** Eine Liste ohne den Titel, den jedes Work Item hat, ist nicht die Liste der Felder; sonst fehlten still alle Texte. */
export const textFieldsAnswer = v.pipe(
  v.object({ value: v.array(v.object({ referenceName: v.string() })) }),
  v.transform(({ value }) => new Set(value.map(({ referenceName }) => referenceName.toLowerCase()))),
  v.check((names) => names.has('system.title')),
  v.transform((names) => TEXT_FIELDS.flatMap(([key, name]) => (names.has(name.toLowerCase()) ? key : [])))
)

export const idsAnswer = v.pipe(
  v.object({ workItems: v.array(v.object({ id })) }),
  v.transform(({ workItems }) => workItems.map((item) => item.id))
)

const text = v.optional(v.string())
/** Eine Person ist ein Objekt oder, in älteren Fassungen, „Name <Adresse>“. */
const person = v.optional(
  v.union([
    v.pipe(
      v.string(),
      v.transform((name) => name.replace(/\s*<[^<>]*>\s*$/, ''))
    ),
    v.pipe(
      v.object({ displayName: v.optional(v.string()) }),
      v.transform(({ displayName }) => displayName)
    )
  ])
)

const itemAnswer = v.pipe(
  v.object({
    id,
    rev: v.number(),
    fields: v.object({
      'System.Title': v.string(),
      'System.WorkItemType': v.string(),
      'System.State': v.string(),
      'System.Parent': v.optional(id),
      'System.AssignedTo': person,
      'System.IterationPath': text,
      'System.AreaPath': text,
      ...(Object.fromEntries(TEXT_FIELDS.map(([, name]) => [name, text])) as Record<
        (typeof TEXT_FIELDS)[number][1],
        typeof text
      >)
    }),
    multilineFieldsFormat: v.optional(v.record(v.string(), v.unknown()), {})
  }),
  v.transform(({ id, rev, fields, multilineFieldsFormat }): WorkItem => {
    const texts: WorkItem['texts'] = {}
    for (const [key, name] of TEXT_FIELDS) {
      const value = fields[name]
      const format = String(multilineFieldsFormat[name]).toLowerCase()
      if (value === undefined) continue
      texts[key] = format === 'html' || format === 'markdown' ? { text: value, format } : { text: value }
    }
    return {
      id,
      revision: rev,
      title: fields['System.Title'],
      type: fields['System.WorkItemType'],
      state: fields['System.State'],
      parent: fields['System.Parent'],
      assigned: fields['System.AssignedTo'],
      iteration: fields['System.IterationPath'],
      area: fields['System.AreaPath'],
      texts
    }
  })
)

export const itemsAnswer = v.pipe(
  v.object({ value: v.array(itemAnswer) }),
  v.transform(({ value }) => value)
)

const standingAnswer = v.pipe(
  v.object({
    id,
    rev: v.optional(v.number()),
    fields: v.object({ 'System.TeamProject': text, 'System.WorkItemType': text, 'System.State': text })
  }),
  v.transform(({ id, rev, fields }): WorkItemStanding => ({
    id,
    revision: rev,
    project: fields['System.TeamProject'],
    type: fields['System.WorkItemType'],
    state: fields['System.State']
  }))
)

/** Ein weggelassenes Work Item steht als `null` in der Liste oder gar nicht (am echten Dienst nicht geprüft). */
export const standingsAnswer = v.pipe(
  v.object({ value: v.array(v.nullable(standingAnswer)) }),
  v.transform(({ value }) => value.filter((standing) => standing !== null))
)

/** Trägt ein, was `zaehlen` gerechnet hat, und nennt die Tickets hinter jeder Zahl. Geändert wird das rohe JSON. */
import { asObject } from '../../src/shared/util/as-object.ts'
import { setCounts } from './aendern.ts'
import { TEXT } from './beschriftung.ts'
import type { RunFile } from './dateien.ts'
import type { Run } from './schema.ts'
import type { StrandCount } from './zaehlen.ts'

const { counting, text } = TEXT
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const standOf = (run: Run, strand: number): string => run.strands[strand]?.stand ?? run.stand ?? ''
const named = (what: string, ids: readonly string[]): string[] => (ids.length ? [`  ${what}: ${ids.join(', ')}`] : [])

/** Trägt die Metriken eines Strangs ein. Der Satz dazu (`next`) und umbenannte Bereiche bleiben, alles Gezählte ist neu. */
function enterMetrics(strand: Record<string, unknown>, { metrics }: StrandCount): string[] {
  if (!metrics) return [`  ${counting.partial}`]
  const { ready: before, criteria: _, areas: old, ...rest } = asObject(strand['metrics'])
  const { ready, building, held, yours, criteria, areas } = metrics
  const titles = new Map(asList(old).map((one) => [asObject(one)['id'], asObject(one)['title']]))
  strand['metrics'] = {
    ...rest,
    ready: ready.length,
    yours: yours.length,
    ...(criteria && { criteria }),
    ...(areas.length && { areas: areas.map((area) => ({ ...area, title: titles.get(area.id) ?? area.title })) })
  }
  const parts = [text.ready(ready.length), text.yours(yours.length)]
  if (criteria) parts.push(text.criteria(criteria.done, criteria.total))
  return [
    counting.strand(String(strand['title']), parts),
    ...named(counting.ready, ready),
    ...named(counting.building, building),
    ...named(counting.held, held),
    ...named(counting.yours, yours),
    ...(rest['next'] && before !== ready.length ? [`  ${counting.next}`] : [])
  ]
}

/** Die Zahlen der Meilensteine eines Strangs und zu jedem, welche Tickets sich nicht belegen ließen. */
function enterMilestones({ run }: RunFile, target: Record<string, unknown>, counted: StrandCount): string[] {
  const { strand: at, milestones } = counted
  const strand = run.strands[at]
  return milestones.flatMap(({ milestone, counts, unknown, ambiguous }) => {
    const one = strand?.milestones[milestone]
    const id = `${strand?.id ?? at + 1}/${milestone + 1}`
    return [
      `${setCounts(asList(target['milestones'])[milestone], id, { ...counts })} (${one?.title})`,
      ...named(counting.missing(one?.stand ?? standOf(run, at)), unknown),
      ...named(counting.ambiguous, ambiguous)
    ]
  })
}

/** Was über die Tickets fehlt, die der Strang selbst nennt. Mit Meilensteinen bleibt davon, was in keinem steht. */
function gapsOf({ run }: RunFile, { strand, milestones, own }: StrandCount): string[] {
  if (!own) return []
  const { outside, unknown, ambiguous } = own
  const about = (lines: readonly string[]): string[] =>
    lines.filter((line) => !milestones.length || outside.some((id) => line === id || line.startsWith(`${id} `)))
  return [
    ...(milestones.length ? named(counting.outside, outside) : []),
    ...named(counting.missing(standOf(run, strand)), about(unknown)),
    ...named(counting.ambiguous, about(ambiguous))
  ]
}

/** Schreibt die Zahlen eines Strangs an genau die Stellen, an denen sie gezählt wurden. */
export function enterCounts(file: RunFile, counted: StrandCount): string[] {
  const target = asObject(asList(file.raw['strands'])[counted.strand])
  const parts = enterMilestones(file, target, counted)
  if (counted.own) Object.assign(target, counted.own.counts)
  return [...parts, ...enterMetrics(target, counted), ...gapsOf(file, counted)]
}

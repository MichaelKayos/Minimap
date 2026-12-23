import { markingTable } from '../../../shared/studio/marking-definition'
import { readObjects } from '../../../shared/studio/ecs-objects'
import { readGroup, type RuleGroup } from '../../../shared/studio/ecs-graph'
import { candidateDefinition, markingDefinition } from '../../../shared/studio/marking-rule'
import type { ProductModel } from '../../../shared/studio/product-model'
import type { productModel } from '../../../shared/i18n/de/product-model'

export type EntryKind = 'object' | 'property' | 'action' | 'test'
export interface ModelEntry {
  approval?: boolean
  group?: string
  id: string
  title: string
  kind: EntryKind
  text: string
  // Navigation ist beidseitig. Nur fachliche Abhängigkeiten wirken rückwärts.
  dependsOn?: string[]
  links: string[]
  own?: boolean
  status?: 'missing' | 'denied' | 'old'
  page?: 'rules' | 'workflows' | 'objects'
  type?: string
  version?: string
}

type Labels = typeof productModel
function builtins(t: Labels, hasCopy: boolean): ModelEntry[] {
  const marker = 'studio:marker'
  const candidate = 'studio:candidate'
  const action = markingTable.id
  const test = 'studio:sample'
  return [
    {
      id: action,
      title: t.decision,
      version: [markingTable.version.major, markingTable.version.minor].join('.'),
      kind: 'action',
      text: t.decisionInfo(markingTable.parameters.auto),
      links: [candidate, marker, test],
      dependsOn: [candidate],
      page: 'rules',
      ...(!markingDefinition && { status: 'missing' })
    },
    {
      id: marker,
      title: t.marking,
      kind: 'object',
      text: t.description,
      links: [candidate, action, test],
      dependsOn: hasCopy ? [action, 'local:assignTarget'] : [action],
      page: 'rules'
    },
    {
      id: candidate,
      title: t.candidate,
      kind: 'property',
      text: t.candidateInfo,
      links: [marker, action, test],
      page: 'rules',
      ...(!candidateDefinition && { status: 'missing' })
    },
    {
      id: test,
      dependsOn: [action, marker],
      title: t.testName,
      kind: 'test',
      text: t.testInfo,
      links: [marker, action, candidate],
      page: 'rules'
    },
    { id: 'studio:workflow', title: t.flow, kind: 'object', text: t.flowInfo, links: [], page: 'workflows' }
  ]
}

export function library(model: ProductModel, t: Labels): ModelEntry[] {
  const rows = builtins(t, model.copy?.major === markingTable.version.major)
  rows.push(...objectEntries(model, t))
  if (model.copy)
    rows.push({
      id: 'local:assignTarget',
      title: t.copy,
      kind: 'action',
      text: t.decisionInfo(markingTable.parameters.auto),
      own: true,
      version: String(model.copy.major),
      links: [markingTable.id, 'studio:candidate', 'studio:sample'],
      dependsOn: [markingTable.id],
      page: 'rules',
      ...(model.copy.major !== markingTable.version.major && { status: 'old' })
    })
  rows.push(...groupEntries(model, t))
  return rows
}

function objectEntries(model: ProductModel, t: Labels) {
  const rows: ModelEntry[] = []
  const types = readObjects(model.objects)?.types ?? []
  for (const type of types) {
    const node = { own: true, type: type.id, page: 'objects' } as const
    rows.push({
      ...node,
      id: type.id,
      kind: 'object',
      title: type.title,
      text: t.propertyInfo,
      links: type.fields.map((f) => f.id),
      dependsOn: type.fields.map((f) => f.id)
    })
    for (const field of type.fields) {
      const links = [type.id]
      if (field.target) links.push(field.target)
      if (field.kind === 'status') rows.push(...approvalEntries(t, type.id, field.id, field.title))
      rows.push({
        ...node,
        id: field.id,
        title: field.title,
        kind: 'property',
        text: t.propertyInfo,
        links,
        dependsOn: field.target ? [field.target] : []
      })
    }
  }
  return rows
}

function groupEntries(model: ProductModel, t: Labels) {
  const rows: ModelEntry[] = []
  const comparisons =
    model.copy?.major === markingTable.version.major ? [markingTable.id, 'local:assignTarget'] : [markingTable.id]
  model.groups.forEach((raw, i) => {
    const group = readGroup(raw)
    rows.push({
      id: model.groupIds?.[i] ?? 'local:group.' + i + '.' + groupKey(raw),
      group: raw,
      title: group?.name || t.group,
      dependsOn: group?.nodes.some((node) => node.kind === 'compare') ? comparisons : [],
      own: true,
      kind: 'action',
      text: t.group,
      links: [],
      page: 'rules',
      ...(!group && { status: 'missing' })
    })
  })
  return rows
}

// Vom Statusfeld zur Freigabe und zurück. Nur synthetische Testwerte, keine Eintragsdaten.
function approvalEntries(t: Labels, type: string, field: string, title: string): ModelEntry[] {
  const action = 'studio:approval.' + field
  const test = 'studio:confirmation.' + field
  const graph: RuleGroup = {
    version: 1,
    name: t.approve,
    nodes: [
      { id: 'n0', kind: 'title', name: '', value: t.sample },
      { id: 'n1', kind: 'target', name: '', value: type },
      { id: 'n2', kind: 'status', name: title.slice(0, 80), value: t.pending },
      { id: 'n3', kind: 'confirm', name: t.approve, value: '' },
      { id: 'n4', kind: 'result', name: '', value: '' }
    ],
    edges: [0, 1, 2, 3].map((i) => ({ source: 'n' + i, target: 'n' + (i + 1) }))
  }
  const example = { page: 'rules', type, approval: true, text: t.approvalEffect, group: JSON.stringify(graph) } as const
  return [
    {
      ...example,
      id: action,
      dependsOn: [type, field],
      kind: 'action',
      title: t.approve + ' · ' + title,
      links: [type, field, test]
    },
    {
      ...example,
      id: test,
      dependsOn: [action],
      kind: 'test',
      title: t.approvalExample + ' · ' + title,
      links: [type, field, action]
    }
  ]
}

export function visibleEntries(rows: ModelEntry[], kind: EntryKind | 'all', query: string) {
  const key = query.trim().toLocaleLowerCase()
  return rows.filter(
    (row) =>
      row.status !== 'denied' &&
      (kind === 'all' || kind === row.kind) &&
      (!key || (row.title + ' ' + row.text).toLocaleLowerCase().includes(key))
  )
}

function groupKey(raw: string) {
  let value = 0
  for (let i = 0; i < raw.length; i++) value = (Math.imul(value, 31) + raw.charCodeAt(i)) >>> 0
  return value.toString(36)
}

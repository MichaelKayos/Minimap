import * as v from 'valibot'
import { XMLSerializer } from '@xmldom/xmldom'
import type { ImportSummary } from '../../../shared/contract/workflows'
import { maxTransferBytes } from '../../../shared/contract/workflows'
import { readBpmn, writeBpmn, type BpmnMetadata } from '../../../shared/workflows/bpmn'
import { ns, parseDocument } from '../../../shared/workflows/bpmn/xml'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { calls, portable, requirements } from '../../../shared/workflows/portable'
import { sensitive } from '../runs/storage'

const manifest = v.strictObject({
  schema_version: v.literal(1),
  kind: v.literal('minimap-workflow'),
  personal: v.boolean(),
  requirements: v.array(
    v.strictObject({ kind: v.picklist(['agent', 'skill', 'file', 'secret', 'workflow']), source: v.string() })
  ),
  calls: v.array(v.strictObject({ id: v.string(), version: v.string() }))
})
const bundle = v.strictObject({
  manifest,
  model: v.unknown(),
  subprocesses: v.pipe(v.array(v.unknown()), v.maxLength(100)),
  documentation: v.string()
})
export interface TransferData {
  model: WorkflowDefinition
  summary: ImportSummary
  subprocesses: WorkflowDefinition[]
  metadata?: BpmnMetadata
}

function describe(model: WorkflowDefinition, personal: boolean): ImportSummary {
  return { personal, name: model.name, requirements: requirements(model), calls: calls(model) }
}
export function archive(
  model: WorkflowDefinition,
  subprocesses: WorkflowDefinition[],
  personal: boolean,
  documentation: string
) {
  const header = {
    schema_version: 1,
    kind: 'minimap-workflow',
    personal,
    requirements: requirements(model),
    calls: calls(model)
  }
  return JSON.stringify({ manifest: header, model, subprocesses, documentation }, null, 2)
}

export function unsafe(value: unknown) {
  return sensitive(value, (text) => /\b(?:password|token|secret|api[_-]?key)\s*[:=]\s*\S+/i.test(text))
}

export function standardXml(model: WorkflowDefinition, metadata: BpmnMetadata) {
  const xml = writeBpmn(model, { ...metadata, isExecutable: 'false' })
  if ('reason' in xml) return undefined
  const doc = parseDocument(xml.text)
  if (!doc) return undefined
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    for (const attr of Array.from(el.attributes)) if (attr.namespaceURI === ns.mm) el.removeAttributeNode(attr)
  }
  doc.documentElement.removeAttribute('xmlns:mm')
  return new XMLSerializer().serializeToString(doc)
}

function unpack(text: string): TransferData | undefined {
  const read = v.safeParse(v.pipe(v.string(), v.parseJson(), bundle), text)
  if (!read.success) return undefined
  const { manifest: header, model: raw, subprocesses } = read.output
  const model = portable(raw)
  if (!model) return undefined
  const summary = describe(model, header.personal)
  if (JSON.stringify(header.requirements) !== JSON.stringify(summary.requirements)) return undefined
  if (JSON.stringify(header.calls) !== JSON.stringify(summary.calls)) return undefined
  const children: WorkflowDefinition[] = []
  for (const item of subprocesses) {
    const child = portable(item)
    if (!child?.version) return undefined
    children.push(child)
  }
  return { model, summary, subprocesses: children }
}

export function decode(text: string): TransferData | undefined {
  if (new TextEncoder().encode(text).length > maxTransferBytes) return undefined
  const source = text.trim()
  if (source.startsWith('{')) return unpack(source)
  const xml = readBpmn(source)
  if ('reason' in xml) return undefined
  const model = portable(xml.definition)
  if (model) return { model, summary: describe(model, false), metadata: xml.metadata, subprocesses: [] }
}

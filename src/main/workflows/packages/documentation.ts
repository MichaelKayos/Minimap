import { messages } from '../../../shared/i18n/current'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { calls, changedElements, requirements } from '../../../shared/workflows/portable'

/** Modelltexte sind Daten. Markdown-Steuerzeichen und HTML dürfen keine Links oder aktiven Inhalte erzeugen. */
function escape(text: string) {
  return text.replace(/[\r\n\t]+/g, ' ').replace(/[^ \p{L}\p{N}.,;:-]/gu, (char) => '&#' + char.codePointAt(0) + ';')
}

function details(label: string, value: unknown) {
  return '- ' + label + ' — ' + (value === undefined ? '—' : escape(JSON.stringify(value)))
}

export function documentation(doc: WorkflowDefinition, previous?: WorkflowDefinition) {
  const t = messages().workflows
  const l = t.library
  const settings = doc.settings ?? {}
  const rows = [
    '# ' + escape(doc.name),
    '',
    details(l.version, doc.version ?? l.draft),
    details(l.inputs, settings['startFields']),
    details(l.settings, settings['variables']),
    details(l.rights, settings['rights']),
    details(l.requirements, [...calls(doc), ...requirements(doc)]),
    '',
    escape(String(settings['description'] ?? '')),
    escape(String(settings['documentation'] ?? '')),
    '',
    '## ' + l.details
  ]
  for (const node of doc.nodes) {
    const task = node.settings ?? {}
    rows.push(
      '',
      '### ' + escape(node.name || node.id) + ' · ' + t.canvas.kinds[node.kind],
      details(l.inputs, task['inputs'] ?? task['humanFields']),
      details(l.outputs, task['outputs']),
      details(l.rights, task['rights'] ?? settings['rights']),
      details(l.rules, task['completion']),
      details(l.requirements, task['dependsOn']),
      details(l.settings, task)
    )
  }
  rows.push('', '## ' + l.flows, '')
  for (const flow of doc.flows)
    rows.push('- ' + escape(flow.sourceId) + ' → ' + escape(flow.targetId) + ' ' + escape(flow.condition ?? ''))
  rows.push('', '## ' + l.changes, '')
  if (previous)
    rows.push(
      details(l.compareWith, previous.version),
      ...changedElements(previous, doc).map((item) => '- ' + escape(item))
    )
  else rows.push(l.noPrevious)
  return rows.join('\n') + '\n'
}

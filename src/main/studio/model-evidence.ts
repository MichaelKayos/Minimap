import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import { readTicket } from '../../shared/workflow/markdown'
import type { EnvironmentFiles } from '../ports/environment-files'

// Feste Fundstellen für die Referenzregel. Keine Suche in beliebigen Ordnern oder verlinkten Dateien.
const sources = [
  {
    kind: 'code',
    path: childEntry(ROOT_ENTRY, 'src', 'shared', 'studio', 'marking-definition.ts'),
    anchor: /^export const markingTable\s*=/
  },
  {
    kind: 'test',
    path: childEntry(ROOT_ENTRY, 'tests', 'unit', 'shared', 'studio', 'reanchor.test.ts'),
    anchor: /^describe\(['"]studio:assignTarget\s+·/
  },
  {
    kind: 'docs',
    path: childEntry(ROOT_ENTRY, '.scratch', 'design-studio', 'issues', '19-reanchoring.md'),
    anchor: /^- \[[xX ]\] Entscheidung:/
  }
] as const

/** Nur ein eindeutiger Textanker ist eine Fundstelle. Ein Testquelltext belegt keinen bestandenen Lauf. */
function lineOf(text: string, anchor: RegExp) {
  const lines = text.split(/\r\n?|\n/)
  const index = lines.findIndex((line) => anchor.test(line))
  if (index < 0 || lines.findLastIndex((line) => anchor.test(line)) !== index) return
  return index + 1
}

/** Bei jeder ausdrücklichen Abfrage neu lesen. Fehlende, mehrdeutige oder verweigerte Quellen bleiben Lücken. */
export async function readModelEvidence(files: Pick<EnvironmentFiles, 'readText'>, environment: AbsolutePath) {
  const result = []
  for (const { kind, path, anchor } of sources) {
    const source = await files.readText(environment, path, { maxBytes: 128_000 })
    if ('reason' in source) continue
    const { text, version } = source
    if (kind === 'docs' && readTicket(path, text, version)?.studio !== 'studio:assignTarget') continue
    const line = lineOf(text, anchor)
    if (line) result.push({ kind, path, line, revision: version })
  }
  return result
}

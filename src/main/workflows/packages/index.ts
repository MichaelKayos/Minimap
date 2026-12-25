import type { AbsolutePath } from '../../../shared/brands'
import {
  maxTransferBytes,
  type ExportRequest,
  type ImportRequest,
  type ImportSummary,
  type LibraryProblem,
  type WorkflowDocument
} from '../../../shared/contract/workflows'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { calls, portable } from '../../../shared/workflows/portable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { createWorkflowLibrary } from '../library'
import { archive, decode, standardXml, unsafe, type TransferData } from './format'
import { documentation } from './documentation'
import { assigned } from './mappings'

type Library = ReturnType<typeof createWorkflowLibrary>
const failure = (reason: LibraryProblem['reason'], entry = ''): LibraryProblem => ({ reason, entry })

/** Nur geprüfte Fassungen aufnehmen. Beim Import müssen Teilprozesse im Zielprojekt bereits passend vorliegen. */
async function children(library: Library, model: WorkflowDefinition) {
  const pending = calls(model)
  const seen = new Set<string>()
  const docs: WorkflowDefinition[] = []
  for (const call of pending) {
    const key = JSON.stringify(call)
    if (seen.has(key)) continue
    if (seen.size >= 100) return undefined
    seen.add(key)
    const result = await library.version(call)
    if ('reason' in result) return undefined
    const child = portable(result.definition)
    if (!child || unsafe(child)) return undefined
    docs.push(child)
    pending.push(...calls(child))
  }
  return docs
}

function checked(text: string): TransferData | LibraryProblem {
  try {
    const data = decode(text)
    if (!data) return failure('invalid')
    if ('reason' in data) return failure(data.reason)
    if (unsafe(data)) return failure('sensitive')
    if (data.summary.requirements.length > 500) return failure('too-large')
    return data
  } catch {
    return failure('invalid')
  }
}

async function previous(library: Library, model: WorkflowDefinition) {
  const listed = await library.list()
  if ('reason' in listed) return undefined
  const candidates = listed.items.filter(
    (i) =>
      i.id === model.id &&
      i.version &&
      (!model.version || i.version.localeCompare(model.version, undefined, { numeric: true }) < 0)
  )
  const latest = candidates.sort((a, b) =>
    (b.version ?? '').localeCompare(a.version ?? '', undefined, { numeric: true })
  )[0]
  if (!latest?.version) return undefined
  const read = await library.version({ id: model.id, version: latest.version })
  if ('reason' in read) return undefined
  return portable(read.definition)
}

export function createWorkflowTransfer(
  files: EnvironmentFiles,
  root: AbsolutePath,
  profile: (id: string) => Promise<boolean>
) {
  const library = createWorkflowLibrary(files, root)
  function inspect(text: string): ImportSummary | LibraryProblem {
    const result = checked(text)
    return 'reason' in result ? result : result.summary
  }

  async function importDraft(input: ImportRequest): Promise<WorkflowDocument | LibraryProblem> {
    const data = checked(input.text)
    if ('reason' in data) return data
    if (data.summary.personal && input.activateFor !== root) return failure('activation')
    const mapped = await assigned(data.model, data.summary, input.mappings, { files, root, profile })
    if (!mapped) return failure('mapping')
    if (unsafe(mapped)) return failure('sensitive')
    const local = await children(library, mapped)
    if (!local || JSON.stringify(local) !== JSON.stringify(data.subprocesses)) return failure('binding')
    const definition = { ...mapped, id: input.id, version: undefined }
    return library.create({ file: input.file, definition }, data.metadata)
  }

  async function render(input: ExportRequest, source: WorkflowDocument, model: WorkflowDefinition) {
    if (input.format === 'xml') return standardXml(model, source.metadata)
    const baseline = await previous(library, model)
    const markdown = documentation(model, baseline && !unsafe(baseline) ? baseline : undefined)
    if (input.format === 'markdown') return markdown
    const docs = await children(library, model)
    if (docs) return archive(model, docs, input.personal, markdown)
    return undefined
  }

  async function exportFile(input: ExportRequest): Promise<{ text: string } | LibraryProblem> {
    const source = await library.open({ file: input.file })
    if ('reason' in source) return source
    if (source.revision !== input.revision) return failure('changed', input.file)
    const model = portable(source.definition)
    if (!model) return failure('invalid')
    if (unsafe(model) || unsafe(source.metadata)) return failure('sensitive')
    const text = await render(input, source, model)
    if (!text) return failure('binding')
    if (new TextEncoder().encode(text).length > maxTransferBytes) return failure('too-large')
    return { text }
  }
  return { exportFile, importDraft, inspect }
}

import { workflowCall } from '../../shared/workflows/service'
import { workflowPreview } from '../../shared/workflows/preview'
import type { AbsolutePath } from '../../shared/brands'
import type { LibraryProblem, WorkflowDocument, WorkflowListing } from '../../shared/contract/workflows'
import { readBpmn, writeBpmn, type BpmnMetadata } from '../../shared/workflows/bpmn'
import type { WorkflowDefinition } from '../../shared/workflows/model'
import { triggerOf } from '../../shared/workflows/triggers'
import { validateWorkflow } from '../../shared/workflows/validation'
import type { EnvironmentFiles } from '../ports/environment-files'
import { createWorkflowFiles } from './files'
import { archived, boundDefinition, frozenName, publicationFile, uniqueVersion } from './publications'

type Base = Pick<WorkflowDocument, 'file' | 'revision'>
type Copy = Base & { next: string; id: string }
type DocumentRead = WorkflowDocument | LibraryProblem
interface Library {
  documents: WorkflowDocument[]
  problems: LibraryProblem[]
}
const folder = '.minimap/workflows'
const failed = (entry: string, reason: LibraryProblem['reason']): LibraryProblem => ({ entry, reason })

function summary({ file, revision, definition }: WorkflowDocument) {
  const { id, name, version } = definition
  const trigger = triggerOf(definition)
  return {
    file,
    revision,
    id,
    name,
    version,
    archived: archived(definition),
    preview: workflowPreview(definition),
    ...(trigger && { trigger })
  }
}

/** Ein Projekt, ohne Autorität für Starts oder Rechte. Nur die Veröffentlichung darf eine Fassung anlegen. */
export function createWorkflowLibrary(files: EnvironmentFiles, environment: AbsolutePath) {
  const entries = createWorkflowFiles(files, environment)
  const snapshotName = (text: string) => publicationFile(files.hash.sha256OfText(text))

  async function read(file: string): Promise<DocumentRead> {
    const item = await entries.read(file)
    if ('reason' in item) return failed(file, item.reason)
    if (frozenName(file) && file !== snapshotName(item.text)) return failed(file, 'integrity')
    const doc = readBpmn(item.text)
    if ('reason' in doc)
      return failed(file, doc.reason === 'xml' || doc.reason === 'unsupported' ? doc.reason : 'invalid')
    if (frozenName(file) !== (doc.definition.version !== undefined)) return failed(file, 'integrity')
    return { file, revision: item.version, ...doc }
  }

  async function scan(): Promise<Library | LibraryProblem> {
    const names = await entries.list()
    if (!Array.isArray(names)) return failed(folder, names.reason)
    const result: Library = { documents: [], problems: [] }
    // Gleichzeitig: Nacheinander stünde jede Datei einzeln hinter dem Lesen der Tickets an, das Einschalten Minuten.
    for (const item of await Promise.all(names.map(read))) {
      if ('reason' in item) result.problems.push(item)
      else result.documents.push(item)
    }
    return result
  }

  async function list(): Promise<WorkflowListing | LibraryProblem> {
    const all = await scan()
    if ('reason' in all) return all
    return { items: all.documents.map(summary), problems: all.problems }
  }

  async function version({ id, version }: { id: string; version: string }): Promise<DocumentRead> {
    const all = await scan()
    if ('reason' in all) return all
    const item = uniqueVersion(all.documents, id, version)
    if (!item) return failed(folder, 'binding')
    if (archived(item.definition) || !validateWorkflow(item.definition).canStart) return failed(item.file, 'invalid')
    return boundDefinition(item.definition, all.documents) ? item : failed(item.file, 'binding')
  }

  async function open({ file }: { file: string }): Promise<DocumentRead> {
    const item = await read(file)
    if ('reason' in item || !item.definition.version) return item
    const checked = await version({ id: item.definition.id, version: item.definition.version })
    if ('reason' in checked) return checked
    return checked.file === file ? checked : failed(file, 'changed')
  }

  async function current({ file, revision }: Base, allowPublished = false): Promise<DocumentRead> {
    if (!allowPublished && frozenName(file)) return failed(file, 'immutable')
    const item = await open({ file })
    if ('reason' in item) return item
    return item.revision === revision ? item : failed(file, 'changed')
  }

  async function write(
    file: string,
    definition: WorkflowDefinition,
    metadata?: BpmnMetadata,
    revision?: string
  ): Promise<DocumentRead> {
    if (frozenName(file) || definition.version !== undefined) return failed(file, 'immutable')
    const xml = writeBpmn(definition, metadata)
    if ('reason' in xml) return failed(file, 'invalid')
    const result =
      revision === undefined ? await entries.create(file, xml.text) : await entries.save(file, xml.text, revision)
    if ('reason' in result) return failed(file, result.reason)
    return afterWrite(file, result.version)
  }

  async function afterWrite(file: string, revision: string): Promise<DocumentRead> {
    const item = await read(file)
    if ('reason' in item) return item
    return item.revision === revision ? item : failed(file, 'changed')
  }

  async function create(
    { file, definition }: { file: string; definition: WorkflowDefinition },
    metadata?: BpmnMetadata
  ): Promise<DocumentRead> {
    const all = await scan()
    if ('reason' in all) return all
    // Ein zweiter Entwurf wäre mehrdeutig; zu veröffentlichten Fassungen ohne Entwurf darf wieder einer entstehen (workflows/76).
    if (all.documents.some(({ definition: d }) => d.id === definition.id && !d.version)) return failed(file, 'exists')
    return write(file, definition, metadata)
  }

  async function save(input: Base & { definition: WorkflowDefinition }): Promise<DocumentRead> {
    const item = await current(input)
    if ('reason' in item) return item
    if (input.definition.id !== item.definition.id) return failed(input.file, 'invalid')
    return write(input.file, input.definition, item.metadata, item.revision)
  }

  async function rename(input: Base & { next: string }): Promise<DocumentRead> {
    const item = await current(input)
    if ('reason' in item) return item
    if (frozenName(input.next)) return failed(input.next, 'immutable')
    const moved = await entries.rename(item.file, input.next, item.revision)
    if ('reason' in moved) return { ...moved, entry: input.file }
    return { ...item, file: input.next, revision: moved.version }
  }

  async function copy(input: Copy, restoring = false): Promise<DocumentRead> {
    const item = await current(input, true)
    if ('reason' in item) return item
    if (restoring && !item.definition.version) return failed(input.file, 'invalid')
    const definition = {
      ...item.definition,
      id: input.id,
      version: undefined,
      settings: { ...item.definition.settings, archived: false }
    }
    return create({ file: input.next, definition }, item.metadata)
  }

  async function archive(input: Base & { archived: boolean }): Promise<DocumentRead> {
    const item = await current(input)
    if ('reason' in item) return item
    const settings = { ...item.definition.settings, archived: input.archived }
    return write(item.file, { ...item.definition, settings }, item.metadata, item.revision)
  }

  async function remove(input: Base): Promise<{ removed: true } | LibraryProblem> {
    const item = await current(input)
    if ('reason' in item) return item
    const all = await scan()
    if ('reason' in all) return all
    // Eine unlesbare Definition kann ebenfalls einen Verweis enthalten.
    if (all.problems.length) return failed(input.file, 'conflict')
    const referenced = all.documents.some(
      (d) => d.file !== item.file && d.definition.nodes.some((n) => workflowCall(n)?.id === item.definition.id)
    )
    if (referenced) return failed(input.file, 'referenced')
    const result = await entries.remove(item.file, item.revision)
    return result === 'removed' ? { removed: true } : failed(input.file, result.reason)
  }

  async function publish(input: Base & { version: string }): Promise<DocumentRead> {
    const item = await current(input)
    if ('reason' in item) return item
    if (archived(item.definition)) return failed(item.file, 'archived')
    if (!validateWorkflow(item.definition).canPublish) return failed(item.file, 'invalid')
    const all = await scan()
    if ('reason' in all) return all
    if (all.problems.some((p) => frozenName(p.entry))) return failed(item.file, 'integrity')
    if (all.documents.some((d) => d.definition.id === item.definition.id && d.definition.version === input.version))
      return failed(item.file, 'exists')
    const bound = boundDefinition(item.definition, all.documents, true)
    if (!bound) return failed(item.file, 'binding')
    return publishBound(input, bound, item.metadata)
  }

  async function publishBound(
    input: Base & { version: string },
    bound: WorkflowDefinition,
    metadata: BpmnMetadata
  ): Promise<DocumentRead> {
    const xml = writeBpmn({ ...bound, version: input.version }, metadata)
    if ('reason' in xml) return failed(input.file, 'invalid')
    const file = snapshotName(xml.text)
    const checked = await current(input)
    if ('reason' in checked) return checked
    const made = await entries.create(file, xml.text)
    if ('reason' in made) return failed(file, made.reason)
    return open({ file })
  }

  return {
    /** Alle lesbaren Dokumente mit ihren Definitionen in einem Durchgang, ungeprüft. */
    documents: scan,
    list,
    open,
    version,
    create,
    save,
    rename,
    copy,
    restore: (input: Copy) => copy(input, true),
    archive,
    remove,
    publish
  }
}

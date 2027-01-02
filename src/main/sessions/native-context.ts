import type { NativeDraft } from '../../shared/contract/native'
import { ROOT_ENTRY, childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { imageNameOf, maxContextBytes } from '../../shared/sessions/native-context'
import { relativePath } from '../../shared/workflow/paths'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { EnvironmentFiles, FolderEntry } from '../ports/environment-files'

type Ref = NativeDraft['references'][number]
type Checked = { index: number; text: string }
type Valid = (reference: Extract<Ref, { kind: 'review-line' }>) => Promise<boolean>
/**
 * Der Blick des Fensters, aus dem die Nachricht kam (agenten-zugriff/11): beim Senden aufgenommen, als PNG in einer
 * `data:`-URL, wie ein angehängtes Bild; ohne Fenster oder ohne Aufnahme der Grund.
 */
export type GlanceSource = () => Promise<NativeReply<string>>
export type ContextFiles = Pick<EnvironmentFiles, 'readText'> &
  Partial<Pick<EnvironmentFiles, 'list' | 'resolve' | 'update' | 'remove' | 'checkReference' | 'dataFolder'>>

const ignored = ['.git', 'node_modules']
function collect(folder: EntryPath, items: FolderEntry[], folders: EntryPath[], value: EntryPath[]) {
  for (const item of items) {
    const path = childEntry(folder, item.name)
    if (!path || path.length > 4096 || ignored.includes(item.name)) continue
    if (item.kind === 'file') value.push(path)
    if (item.kind === 'folder' && folders.length < 1000) folders.push(path)
    if (value.length >= 10000) return
  }
}

export async function workspaceFiles(cwd: AbsolutePath, files?: ContextFiles): Promise<NativeReply<EntryPath[]>> {
  if (!files?.list) return { reason: 'unavailable' }
  const value: EntryPath[] = []
  const folders = [ROOT_ENTRY]
  for (const folder of folders) {
    const list = await files.list(cwd, folder)
    if ('reason' in list) {
      if (folder === ROOT_ENTRY) return { reason: 'missing-folder' }
      continue
    }
    collect(folder, list, folders, value)
    if (value.length >= 10000) break
  }
  return { value }
}

export async function fileContent(
  cwd: AbsolutePath,
  files: ContextFiles | undefined,
  ref: Extract<Ref, { kind: 'file' | 'lines' }>
): Promise<NativeReply<string>> {
  if (relativePath(ref.entry) !== ref.entry) return { reason: 'permission-required' }
  if (!files) return { reason: 'unavailable' }
  const result = await files.readText(cwd, ref.entry, { maxBytes: maxContextBytes })
  if ('reason' in result) {
    if (result.reason === 'missing') return { reason: 'missing' }
    if (result.reason === 'too-large' || result.reason === 'not-text') return { reason: 'invalid' }
    return { reason: 'permission-required' }
  }
  if (ref.kind === 'file') {
    if (ref.version !== undefined && ref.version !== result.version) return { reason: 'invalid-input' }
    return { value: result.text }
  }
  const lines = result.text.split('\n')
  if (ref.to > lines.length) return { reason: 'invalid-input' }
  return { value: lines.slice(ref.from - 1, ref.to).join('\n') }
}

/** Sie nennen nur, was der Nutzer meint; der Anbieter liest dafür nichts. */
const stated: readonly Ref['kind'][] = ['quote', 'review-line', 'minimap-item', 'minimap-view']
const isStated = ({ kind }: Ref): boolean => stated.includes(kind)

async function permitted(provider: NativeAgentProvider, { references: refs, options }: NativeDraft) {
  if (refs.every(isStated)) return true
  const reply = await provider.capabilities()
  if ('reason' in reply) return false
  const features = reply.value.features
  const images = reply.value.models.find((item) => item.id === options.model)?.images
  return refs.every((item) => {
    if (item.kind === 'skill') return features.skills === 'confirmed'
    if (item.kind === 'attachment' || item.kind === 'glance')
      return features.attachments === 'confirmed' && (imageNameOf(item) === undefined || images === true)
    return isStated(item) || features.references === 'confirmed'
  })
}

/** Der Blick (Verweis „Bild“, agenten-zugriff/11) kommt aus der Quelle des Fensters; ohne sie `unsupported`. */
function resolveReference(
  ref: Ref,
  glance: GlanceSource | undefined,
  other: (ref: Ref) => ReturnType<typeof resolveContext>
) {
  if (ref.kind !== 'glance') return other(ref)
  return glance ? glance() : Promise.resolve({ reason: 'unsupported' } as const)
}

async function resolveContext(
  ref: Ref,
  cwd: AbsolutePath,
  files: ContextFiles | undefined,
  external: Map<string, string>,
  valid: Valid
): Promise<NativeReply<string | undefined>> {
  if (ref.kind === 'review-line' && !(await valid(ref))) return { reason: 'invalid-input' }
  if (ref.kind === 'file' || ref.kind === 'lines') return fileContent(cwd, files, ref)
  if (ref.kind !== 'attachment') return { value: undefined }
  const text = external.get(ref.name)
  if (text === undefined || text.includes('\0')) return { reason: 'invalid' }
  external.delete(ref.name)
  return { value: text }
}

// Nur eingebettete Bilddaten. Ein Dateiname darf weder einen lokalen Pfad noch eine URL freischalten.
function imageSize(name: string, text: string) {
  const type = name.toLowerCase().split('.').at(-1)
  const mime = type === 'jpg' ? 'jpeg' : type
  const prefix = 'data:image/' + mime + ';base64,'
  if (!text.startsWith(prefix)) return Infinity
  const encoded = text.slice(prefix.length)
  const data = Buffer.from(encoded, 'base64')
  if (data.toString('base64') !== encoded) return Infinity
  if (mime === 'png' && data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return data.length
  if (mime === 'jpeg' && data.subarray(0, 3).toString('hex') === 'ffd8ff') return data.length
  if (mime === 'webp' && data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP')
    return data.length
  return Infinity
}

function externalFiles(draft: NativeDraft) {
  const files = new Map(draft.attachments?.map((item) => [item.name, item.text]))
  if (files.size === (draft.attachments?.length ?? 0)) return files
}

export async function prepareContext(
  provider: NativeAgentProvider,
  cwd: AbsolutePath,
  files: ContextFiles | undefined,
  draft: NativeDraft,
  valid: Valid,
  glance?: GlanceSource
): Promise<NativeReply<Checked[]>> {
  const refs = draft.references
  if (!(await permitted(provider, draft))) return { reason: 'unsupported' }
  const external = externalFiles(draft)
  if (!external) return { reason: 'invalid' }
  const value: Checked[] = []
  let bytes = 0
  for (const [index, ref] of refs.entries()) {
    const read = await resolveReference(ref, glance, (one) => resolveContext(one, cwd, files, external, valid))
    if ('reason' in read) return read
    if (read.value === undefined) continue
    value.push({ index, text: read.value })
    const imageName = imageNameOf(ref)
    if (imageName !== undefined) bytes += imageSize(imageName, read.value)
    else bytes += Buffer.byteLength(read.value)
    if (bytes > maxContextBytes) return { reason: 'invalid' }
  }
  if (external.size) return { reason: 'invalid' }
  return { value }
}

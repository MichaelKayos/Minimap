import type { NativeDraft } from '../../shared/contract/native'
import { ROOT_ENTRY, childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { maxContextBytes } from '../../shared/sessions/native-context'
import { relativePath } from '../../shared/workflow/paths'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { EnvironmentFiles } from '../ports/environment-files'

type Ref = NativeDraft['references'][number]
type Checked = { index: number; text: string }
type Valid = (reference: Extract<Ref, { kind: 'review-line' }>) => Promise<boolean>
export type ContextFiles = Pick<EnvironmentFiles, 'readText'> & Partial<Pick<EnvironmentFiles, 'list'>>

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
    for (const item of list) {
      const path = childEntry(folder, item.name)
      if (!path || path.length > 4096 || item.name === '.git' || item.name === 'node_modules') continue
      if (item.kind === 'file') value.push(path)
      if (item.kind === 'folder' && folders.length < 1000) folders.push(path)
      if (value.length >= 10000) return { value }
    }
  }
  return { value }
}

async function fileContent(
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
  if (ref.kind === 'file') return { value: result.text }
  const lines = result.text.split('\n')
  if (ref.to > lines.length) return { reason: 'invalid-input' }
  return { value: lines.slice(ref.from - 1, ref.to).join('\n') }
}

async function permitted(provider: NativeAgentProvider, refs: Ref[]) {
  if (!refs.some((item) => item.kind !== 'quote' && item.kind !== 'review-line')) return true
  const reply = await provider.capabilities()
  if ('reason' in reply) return false
  const features = reply.value.features
  return refs.every((item) => {
    if (item.kind === 'skill') return features.skills === 'confirmed'
    if (item.kind === 'attachment') return features.attachments === 'confirmed'
    return item.kind === 'quote' || item.kind === 'review-line' || features.references === 'confirmed'
  })
}

export async function prepareContext(
  provider: NativeAgentProvider,
  cwd: AbsolutePath,
  files: ContextFiles | undefined,
  draft: NativeDraft,
  valid: Valid
): Promise<NativeReply<Checked[]>> {
  const refs = draft.references
  if (!(await permitted(provider, refs))) return { reason: 'unsupported' }
  const external = new Map(draft.attachments?.map((item) => [item.name, item.text]))
  const value: Checked[] = []
  let bytes = 0
  for (const [index, ref] of refs.entries()) {
    if (ref.kind === 'review-line' && !(await valid(ref))) return { reason: 'invalid-input' }
    if (ref.kind === 'file' || ref.kind === 'lines') {
      const read = await fileContent(cwd, files, ref)
      if ('reason' in read) return read
      value.push({ index, text: read.value })
      bytes += Buffer.byteLength(read.value)
    }
    if (ref.kind === 'attachment') {
      const text = external.get(ref.name)
      if (text === undefined || text.includes('\0')) return { reason: 'invalid' }
      external.delete(ref.name)
      value.push({ index, text })
      bytes += Buffer.byteLength(text)
    }
    if (bytes > maxContextBytes) return { reason: 'invalid' }
  }
  if (external.size) return { reason: 'invalid' }
  return { value }
}

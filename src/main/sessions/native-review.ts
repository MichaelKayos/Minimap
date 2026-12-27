import { posix, win32 } from 'node:path'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { relativePath } from '../../shared/workflow/paths'
import type { NativeEvent } from '../../shared/sessions/native-session'
import { comparedLines, type NativeReview } from '../../shared/sessions/native-review'
import type { NativeStart } from '../../shared/sessions/native-provider'
import type { EnvironmentFiles, TextVersion, ReadTextResult } from '../ports/environment-files'
import type { NativeReply } from '../ports/native-agent-provider'

type Change = Extract<NativeEvent, { kind: 'tool' }>
type Reference = Extract<NativeStart['references'][number], { kind: 'review-line' }>
type Files = Pick<EnvironmentFiles, 'readText'>
type Evidence = { event: Change; entry: EntryPath }

export function fileEvidence(cwd: AbsolutePath, event: NativeEvent): Evidence | undefined {
  if (event.kind !== 'tool' || event.tool.action !== 'file' || !event.tool.target) return
  const path = cwd.startsWith('/') ? posix : win32
  const raw = event.tool.target
  const entry = relativePath(path.isAbsolute(raw) ? path.relative(cwd, raw) : raw)
  if (entry) return { entry, event }
}

function stateOf(file: ReadTextResult): NativeReview['state'] {
  if (!('reason' in file)) return 'text'
  switch (file.reason) {
    case 'missing':
      return 'missing'
    case 'not-text':
      return 'binary'
    case 'too-large':
      return 'large'
    case 'outside':
    case 'failed':
    case 'not-a-file':
      return 'unavailable'
  }
}

function localVersion(file: ReadTextResult, base: TextVersion | undefined) {
  const state = stateOf(file)
  const version = base?.version ?? null
  if ('reason' in file) return { state, base: version, source: null, version: null, diff: null }
  const diff = base ? comparedLines(base.text, file.text) : null
  return { state, base: version, source: file.text, version: file.version, diff }
}

function keep<T>(items: Map<number, T>, number: number, item: T) {
  items.set(number, item)
  const oldest = items.keys().next()
  if (items.size > 32 && !oldest.done) items.delete(oldest.value)
}

export function createReview(cwd: AbsolutePath, files: Files | undefined) {
  const actions = new Map<number, Evidence>()
  const beforeBySequence = new Map<number, TextVersion>()
  const readFile = (entry: EntryPath) => files?.readText(cwd, entry, { maxBytes: 131072 })
  function note(event: NativeEvent) {
    const item = fileEvidence(cwd, event)
    if (item) keep(actions, event.sequence, item)
  }
  async function before(run: string, action: string, capture?: (item: Evidence, text: string | null) => void) {
    for (const [seq, { entry, event }] of actions) {
      if (event.runId !== run || event.tool.actionId !== action || event.tool.status !== 'running') continue
      const file = await readFile(entry)
      if (file) {
        if (!('reason' in file)) capture?.({ entry, event }, file.text)
        else if (file.reason === 'missing') capture?.({ entry, event }, null)
      }
      if (file && !('reason' in file)) keep(beforeBySequence, seq, file)
    }
  }
  function previous({ entry, event }: Evidence) {
    if (event.tool.status !== 'completed') return
    for (const [seq, item] of actions) {
      if (
        item.event.runId === event.runId &&
        item.entry === entry &&
        item.event.tool.actionId === event.tool.actionId &&
        beforeBySequence.has(seq)
      )
        return beforeBySequence.get(seq)
    }
    return undefined
  }
  async function read(event: NativeEvent): Promise<NativeReply<NativeReview>> {
    const item = fileEvidence(cwd, event)
    if (!item) return { reason: 'invalid-input' }
    const { entry } = item
    if (!actions.has(event.sequence)) note(event)
    const file = await readFile(entry)
    if (!file) return { reason: 'unavailable' }
    const base = previous(item)
    const patch = actions.get(event.sequence)?.event.tool.diff ?? item.event.tool.diff
    return {
      value: {
        entry,
        cwd,
        ...localVersion(file, base),
        patch: patch?.text ?? null,
        partial: patch?.coverage === 'partial'
      }
    }
  }
  async function valid(ref: Reference) {
    const evidence = actions.get(ref.sequence)
    if (!evidence || evidence.entry !== ref.entry) return false
    const result = await read(evidence.event)
    if ('reason' in result || result.value.version !== ref.version) return false
    const text = result.value[ref.side]
    return text !== null && text.split('\n')[ref.line - 1] === ref.text
  }
  return { note, before, read, valid }
}

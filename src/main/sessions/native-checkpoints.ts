import type { EntryPath } from '../../shared/brands'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { matchesPatch } from './native-patch'
import { fileEvidence } from './native-review'
import type { ContextFiles } from './native-context'
import type { NativeEntry } from './native-store'

type Proposal = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]['change']
type Pair = { before: string | null; after: string | null; verified: boolean }
type Text = string | null
type Evidence = NonNullable<ReturnType<typeof fileEvidence>>
type Baseline = { text: Text; proposal: Proposal }
const maxEntries = 32
function keep<T>(map: Map<string, T>, key: string, value: T) {
  map.set(key, value)
  const first = map.keys().next()
  if (map.size > maxEntries && !first.done) map.delete(first.value)
}
function key({ event, entry }: Evidence) {
  return JSON.stringify([event.runId, event.tool.actionId, entry])
}
function proposed(text: string | null, change: NonNullable<Proposal>) {
  if (change.operation === 'write') return change.preview
  if (text === null) return
  const parts = change.preview.split('\n')
  const old = parts
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2))
    .join('\n')
  const replacement = parts
    .filter((line) => line.startsWith('+ '))
    .map((line) => line.slice(2))
    .join('\n')
  if (!old || !text.includes(old)) return
  return change.operation === 'replaceAll' ? text.split(old).join(replacement) : text.replace(old, () => replacement)
}

function verified(pre: Baseline, after: Text, item: Evidence) {
  if (item.event.tool.change === 'renamed') return false
  if (pre.proposal) return proposed(pre.text, pre.proposal) === after
  const diff = item.event.tool.diff
  return !!diff && diff.coverage !== 'partial' && matchesPatch(pre.text, after, diff.text)
}

export async function workingText(files: ContextFiles, cwd: NativeEntry['cwd'], path: EntryPath) {
  const read = await files.readText(cwd, path, { maxBytes: 131072 })
  if (!('reason' in read)) return read
  return read.reason === 'missing' ? null : undefined
}

// Vollständige Prüfstände bleiben im Hauptprozess. Das optionale Protokoll
// übernimmt nur maskierte, geprüfte Änderungsblöcke, getrennt vom Anbieterkontext.
export function checkpoints(entry: NativeEntry, files: ContextFiles | undefined) {
  const pending = new Map<string, Baseline>()
  const done = new Map<string, Promise<Pair | undefined>>()
  function before(item: Evidence, text: Text, proposal: Proposal) {
    keep(pending, key(item), { text, proposal })
  }
  function note(event: NativeEvent) {
    const item = fileEvidence(entry.cwd, event)
    if (!files || !item || item.event.tool.status !== 'completed') return
    const id = key(item)
    const pre = pending.get(id)
    if (!pre) return
    pending.delete(id)
    const read = workingText(files, entry.cwd, item.entry)
      .then((result) => {
        if (result === undefined) return
        const after = result?.text ?? null
        return { before: pre.text, after, verified: verified(pre, after, item) }
      })
      .catch(() => undefined)
    keep(done, id, read)
  }
  async function collect(events: Evidence[]) {
    const pairs = await Promise.all(events.map((item) => done.get(key(item))))
    const first = pairs[0],
      last = pairs.at(-1)
    if (!first || !last) return
    const verified = pairs.every((pair, i) => pair?.verified && (!i || pairs[i - 1]?.after === pair.before))
    return { before: first.before, after: last.after, verified }
  }
  return { before, note, collect }
}

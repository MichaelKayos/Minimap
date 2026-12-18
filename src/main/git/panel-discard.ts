import { createHash } from 'node:crypto'
import type { GitAction, GitActionOutcome, DiscardReceipt } from '../../shared/git/git-actions'
import { uncommittedOf } from '../../shared/git/worktree-details'
import { commitLocation } from './commit-review'
import { failure, output, type PanelRun } from './panel-run'

type Discard = Extract<GitAction, { kind: 'discard' }>
export type Selection = Pick<Discard, 'tracked' | 'untracked'>
type Reader = Pick<PanelRun, 'cli' | 'files' | 'target'>

async function status(run: Reader) {
  const raw = output(await run.cli.status(run.target.root, 'removal'))
  if (!raw) return
  const parsed = uncommittedOf(raw)
  if (!parsed) return
  const rows = new Map(parsed.files.map((f) => [f.path, f]))
  const records = new Map<string, string>()
  const lines = raw.split('\0')
  let index = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (!line || line.startsWith('# ') || line.startsWith('! ')) continue
    const file = parsed.files[index++]
    if (!file) return
    records.set(file.path, line)
    if (line.startsWith('2 ')) i++
  }
  return { rows, records, head: parsed.head }
}

export async function preview(run: Reader, selection: Selection) {
  const { tracked, untracked } = selection
  const paths = [...untracked, ...tracked]
  if (!untracked.length || new Set(paths).size !== paths.length) return
  const state = await status(run)
  if (!state) return
  const stamps = new Map<string, string>()
  for (const path of paths) {
    const row = state.rows.get(path)
    if (
      !row ||
      row.change === 'conflict' ||
      row.staging === 'staged' ||
      (row.change === 'untracked') !== untracked.includes(path)
    )
      return
    const stamp = await run.files.fileStamp?.(run.target.root, path)
    if (!stamp || (stamp === 'missing' && row.change !== 'deleted')) return
    stamps.set(path, stamp)
  }
  const entries = paths.map((path) => [path, stamps.get(path), state.records.get(path)])
  const proof = createHash('sha256')
    .update(JSON.stringify([commitLocation(run.target), state.head, untracked.length, entries]))
    .digest('hex')
  return { proof, stamps, ...state }
}

async function unchanged(
  run: PanelRun,
  path: string,
  stamp: string,
  before: NonNullable<Awaited<ReturnType<typeof preview>>>
) {
  if (!run.current() || !(await run.validate())) return false
  const now = await status(run)
  if (!now || now.head !== before.head || now.records.get(path) !== before.records.get(path)) return false
  return (await run.files.fileStamp?.(run.target.root, path)) === stamp && run.current()
}

async function restore(run: PanelRun, path: string, check: () => Promise<boolean>) {
  if (!(await check())) return false
  const cli = run.cli.guarded?.(run.current, check, run.uncertain) ?? run.cli
  const result = await cli.restoreFiles(run.target.root, [path])
  if (!('reason' in result)) return result.exitCode === 0
  if (result.reason === 'timeout') run.uncertain()
  return false
}

/** Erst die gesamte Auswahl prüfen, dann jede neue Datei einzeln bergen.
 * Nach einem Teilerfolg ist die frühere Auswahl verbraucht. */
export async function discardFiles(run: PanelRun, action: Discard): Promise<GitActionOutcome> {
  const before = await preview(run, action)
  if (!before || before.proof !== action.proof || !run.current()) return failure('refused')
  const folder = await run.files.recoveryFolder?.(run.target.gitDir)
  if (!folder) return failure('refused')
  const remaining = [...before.stamps.keys()]
  const discard: DiscardReceipt = { folder, saved: [], restored: [], remaining }
  const partial = (): GitActionOutcome => ({ ok: false, reason: run.current() ? 'partial' : 'uncertain', discard })
  for (const path of action.untracked) {
    const stamp = before.stamps.get(path)!
    if (!(await unchanged(run, path, stamp, before))) return partial()
    const saved = await run.files.secureFile?.(run.target.root, folder, path, stamp)
    if (saved !== 'saved') return partial()
    discard.saved.push(path)
    remaining.shift()
  }
  for (const path of action.tracked) {
    const check = () => unchanged(run, path, before.stamps.get(path)!, before)
    if (!(await restore(run, path, check))) return partial()
    discard.restored.push(path)
    remaining.shift()
  }
  return { ok: true, discard }
}

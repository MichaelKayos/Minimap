import type { PanelRun } from './panel-run'
import { failure, output } from './panel-run'
import { conflictBlocks, type ConflictResolution } from '../../shared/git/conflict-blocks'
import { stripBom, toLf, editorShape } from '../../shared/text-shape'
import type { GitActionOutcome } from '../../shared/git/git-actions'

/** Eine Auflösung schreibt nur die Arbeitsdatei. Der Index bleibt bis zum separaten Vormerken unverändert. */
export async function saveConflict(run: PanelRun, input: ConflictResolution): Promise<GitActionOutcome> {
  const { path, before, after, index } = input
  if (
    !run.files.replaceConflict ||
    !conflictBlocks(toLf(stripBom(before)))?.length ||
    conflictBlocks(after)?.length !== 0
  )
    return failure('refused')
  const current = async () => {
    const listing = output(await run.cli.inspectRepository(run.target.root, { kind: 'unmerged', path }))
    return listing === index && (await run.validate()) && run.current()
  }
  if (!(await current())) return failure('refused')
  const result = editorShape.reshape(toLf(stripBom(after)), editorShape.shapeOf(before))
  const ok = await run.files.replaceConflict(run.target.root, path, before, result, current)
  return ok ? { ok: true } : failure('refused')
}

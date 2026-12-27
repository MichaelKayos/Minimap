import type { GitActionOutcome } from '../../shared/git/git-actions'
import { failure, type PanelRun, type PanelQuestion } from './panel-run'
type Check = () => Promise<boolean>
/** Prüfung vor der Vorschau, nach der Freigabe und durch den Adapter direkt beim Start. */
export async function executePlan(
  run: PanelRun,
  preview: PanelQuestion,
  current: Check,
  execute: (verify: Check) => Promise<GitActionOutcome>
): Promise<GitActionOutcome> {
  const verify = async () => run.current() && (await current()) && (await run.validate()) && run.current()
  if (!run.cli.guarded || !(await verify())) return failure('refused')
  if (!(await run.confirm({ ...preview, body: run.target.root + '\n' + preview.body }))) return failure('cancelled')
  if (!(await verify())) return failure('refused')
  return execute(verify)
}

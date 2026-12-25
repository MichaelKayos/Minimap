import * as v from 'valibot'
import { rebaseEdit, validOrder, type RebaseEdit } from '../../../shared/git/rebase-plan'
import type { GitRun } from '../../ports/git-cli'
import { withIndexPatch } from './native-index'

type Run = (args: string[]) => Promise<GitRun>
const refused: GitRun = { reason: 'refused' }
const local = [
  '--no-replace-objects',
  '--no-lazy-fetch',
  '-c',
  'rebase.updateRefs=false',
  '-c',
  'submodule.recurse=false',
  '-c',
  'protocol.allow=never'
]

/** Git hängt den Dateinamen als erstes Argument an. Der Editor bekommt nur den privaten Dateipfad,
 * niemals Nutzereingaben oder Betreffzeilen als Programmtext. Git für Windows verwendet ebenfalls sh. */
function editor(file: string) {
  const quoted = "'" + file.replaceAll('\\', '/').replaceAll("'", "'\\''") + "'"
  return `sh -c 'cat "$0" > "$1"' ${quoted}`
}
export async function interactiveRebase(edit: RebaseEdit, run: Run): Promise<GitRun> {
  if (!v.is(rebaseEdit, edit)) return refused
  if (edit.mode === 'split') return run([...local, 'reset', '--mixed', edit.head + '^', '--'])
  if (edit.mode === 'part') return run([...local, 'commit', '-m', edit.message])
  if (!validOrder(edit.rows)) return refused
  const todo = edit.rows.map((item) => item.step + ' ' + item.hash).join('\n') + '\n'
  const reword = edit.rows.find((item) => item.step === 'reword')
  const result = await withIndexPatch(todo, async (file) => {
    const start = (messageEditor: string) =>
      run([
        ...local,
        '-c',
        'sequence.editor=' + editor(file),
        '-c',
        'core.editor=' + messageEditor,
        '-c',
        'rebase.instructionFormat=%s',
        '-c',
        'rebase.abbreviateCommands=false',
        'rebase',
        '--interactive',
        '--force-rebase',
        '--no-autostash',
        '--no-autosquash',
        '--no-update-refs',
        '--no-rebase-merges',
        '--no-fork-point',
        edit.base
      ])
    return reword ? withIndexPatch(reword.message + '\n', (path) => start(editor(path))) : start('true')
  })
  return result ?? refused
}

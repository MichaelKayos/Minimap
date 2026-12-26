/** Der Vorschlag einer Dateiänderung als Diff, damit `DiffTable` ihn wie in der App zeigt. */
import type { DiffView } from '../../../../shared/git/diff-lines'
import type { RemoteRequest } from '../../../../shared/remote'

type Change = NonNullable<RemoteRequest['change']>
type Line = DiffView['hunks'][number]['lines'][number]

/** `write` ist der ganze neue Inhalt; sonst beginnt jede Zeile mit „- “ oder „+ “ und kennt keine Nummer. */
export function changeView({ operation, preview }: Change): DiffView {
  const lines = preview.split('\n').map((line, index): Line => {
    if (operation === 'write') return { kind: 'added', old: null, new: index + 1, text: line }
    const kind = line.startsWith('+ ') ? 'added' : line.startsWith('- ') ? 'removed' : 'context'
    return { kind, old: null, new: null, text: kind === 'context' ? line : line.slice(2) }
  })
  return { binary: false, hunks: [{ header: '', lines }] }
}

/** Zeilennummern nur, wo sie stimmen: bei einer neuen Datei. */
export const changeSides = ({ operation }: Change): readonly 'new'[] => (operation === 'write' ? ['new'] : [])

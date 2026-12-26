/** Wo im Verlauf Zweige stehen und ab welcher Antwort sich abzweigen lässt (remote-control/70). */
import type { RemoteHistory, RemoteRow } from '../../../../shared/remote'

interface Branch {
  row: RemoteRow
  turn: string | undefined
}
type Turns = RemoteHistory['turns']

/** Der fertige Auftrag, zu dem die Zeile an dieser Stelle gehört. */
export const turnAt = (turns: Turns, key: number): string | undefined => turns?.find(({ at }) => at > key)?.turn

/** Die Zweige je Zeile, hinter der sie stehen; `rest`: am Ende, weil ihre Stelle unbekannt ist. */
export function branchesIn(
  keys: readonly number[],
  turns: Turns,
  branches: readonly Branch[]
): { after: Map<number, RemoteRow[]>; rest: RemoteRow[] } {
  const after = new Map<number, RemoteRow[]>()
  for (const { at, turn } of turns ?? []) {
    const found = branches.filter((branch) => branch.turn === turn).map(({ row }) => row)
    const key = keys.findLast((one) => one < at)
    if (found.length && key !== undefined) after.set(key, [...(after.get(key) ?? []), ...found])
  }
  return { after, rest: branches.filter(({ turn }) => turn === undefined).map(({ row }) => row) }
}

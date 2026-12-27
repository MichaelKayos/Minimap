/**
 * Die Einträge von `ContextMenu.vue` aus dem Register (`shared/commands.ts`,
 * user-interface/05); was ein Eintrag tut, gibt die Ansicht als Tabelle je Kennung
 * hinein, ausgeführt über `execute` (app-rahmen/49).
 */
import { execute, type CommandId, type MenuEntry } from '../../../shared/commands'
import { keyLabel } from '../../../shared/command-keys'

export interface MenuItem {
  /** Die Kennung im Register des Kerns oder einer Kern-Erweiterung (die Worktrees, erweiterungen/08). */
  id: CommandId | (string & {})
  label: string
  run: () => void
  disabled?: boolean | undefined
  /** Warum der Eintrag gesperrt ist, als Tooltip und Beschreibung. */
  title?: string | undefined
  danger?: boolean | undefined
  /** Ein Strich davor. */
  separated?: boolean | undefined
  /** Das Kürzel daneben, nur zur Anzeige. */
  key?: string | undefined
}

export function toMenuItems<Id extends string>(
  entries: readonly MenuEntry<Id>[],
  runs: { readonly [id in Id]: () => void }
): MenuItem[] {
  return entries.map(({ id, label, enabled, reason, danger, separated, keys }) => ({
    id,
    label,
    run: () => void execute(runs, id, undefined),
    disabled: !enabled,
    title: reason,
    danger,
    separated,
    key: keys && keyLabel(keys)
  }))
}

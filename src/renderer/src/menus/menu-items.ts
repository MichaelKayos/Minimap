/**
 * Die Einträge von `ContextMenu.vue` aus dem Register (`shared/commands.ts`,
 * technik/140); was ein Eintrag tut, gibt die Ansicht je Kennung hinein.
 */
import { keyLabel, type CommandId, type MenuEntry } from '../../../shared/commands'

export interface MenuItem {
  /** Die Kennung im Register. */
  id: CommandId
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

export function toMenuItems<Id extends CommandId>(
  entries: readonly MenuEntry<Id>[],
  runs: { readonly [id in Id]: () => void }
): MenuItem[] {
  return entries.map(({ id, label, enabled, reason, danger, separated, keys }) => ({
    id,
    label,
    run: runs[id],
    disabled: !enabled,
    title: reason,
    danger,
    separated,
    key: keys && keyLabel(keys)
  }))
}

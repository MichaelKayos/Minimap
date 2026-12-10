import { appMenuKeys, type AppMenuCommandId } from '../../../shared/app-menu-commands'
import type { HostInfo } from '../../../shared/host'

/** Kürzel der Oberfläche, je System. Das Menü nutzt `CommandOrControl` von Electron. */
interface Shortcuts {
  /** Eigenschaft eines Tastatur-Ereignisses, die für Kürzel gilt (Cmd bzw. Strg). */
  modifier: 'metaKey' | 'ctrlKey'
  /** Kürzel mit dieser Taste, so wie das Menü es schreibt. */
  label(key: string): string
  /** Das Kürzel eines Befehls im App-Menü, so wie das Menü es schreibt: `Ctrl+Shift+G` bzw. `Cmd+Shift+G`. */
  command(id: AppMenuCommandId): string
  /** Ein Tooltip mit dem Kürzel dahinter: „Zurück zum Raster (Ctrl+Shift+G)“. */
  titled(text: string, id: AppMenuCommandId): string
}

export function shortcutsFor(host: Pick<HostInfo, 'id'>): Shortcuts {
  const command = (id: AppMenuCommandId): string =>
    appMenuKeys(host.id, id).replace('Control', 'Ctrl').replace('Command', 'Cmd')
  const titled = (text: string, id: AppMenuCommandId): string => `${text} (${command(id)})`
  return host.id === 'darwin'
    ? { modifier: 'metaKey', label: (key) => `Cmd+${key}`, command, titled }
    : { modifier: 'ctrlKey', label: (key) => `Ctrl+${key}`, command, titled }
}

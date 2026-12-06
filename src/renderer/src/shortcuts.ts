import type { HostInfo } from '../../shared/host'
import { shortcutLabelOf, type MenuCommand } from '../../shared/menu-keys'

/** Kürzel der Oberfläche, je System. Das Menü nutzt `CommandOrControl` von Electron. */
export interface Shortcuts {
  /** Eigenschaft eines Tastatur-Ereignisses, die für Kürzel gilt (Cmd bzw. Strg). */
  modifier: 'metaKey' | 'ctrlKey'
  /** Kürzel mit dieser Taste, so wie das Menü es schreibt. */
  label(key: string): string
  /** Das Kürzel eines Menü-Befehls, so wie das Menü es schreibt. */
  command(name: MenuCommand): string
  /** Ein Tooltip mit dem Kürzel dahinter: „Zurück zum Raster (Ctrl+Shift+G)“. */
  titled(text: string, name: MenuCommand): string
}

export function shortcutsFor(host: Pick<HostInfo, 'id'>): Shortcuts {
  const command = (name: MenuCommand): string => shortcutLabelOf(host.id, name)
  const titled = (text: string, name: MenuCommand): string => `${text} (${command(name)})`
  return host.id === 'darwin'
    ? { modifier: 'metaKey', label: (key) => `Cmd+${key}`, command, titled }
    : { modifier: 'ctrlKey', label: (key) => `Ctrl+${key}`, command, titled }
}

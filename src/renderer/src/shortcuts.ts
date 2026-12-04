import type { HostInfo } from '../../shared/host'

/** Kürzel der Oberfläche, je System. Das Menü nutzt `CommandOrControl` von Electron. */
export interface Shortcuts {
  /** Eigenschaft eines Tastatur-Ereignisses, die für Kürzel gilt (Cmd bzw. Strg). */
  modifier: 'metaKey' | 'ctrlKey'
  /** Kürzel mit dieser Taste, so wie das Menü es schreibt. */
  label(key: string): string
}

export function shortcutsFor(host: Pick<HostInfo, 'id'>): Shortcuts {
  return host.id === 'win32'
    ? { modifier: 'ctrlKey', label: (key) => `Ctrl+${key}` }
    : { modifier: 'metaKey', label: (key) => `Cmd+${key}` }
}

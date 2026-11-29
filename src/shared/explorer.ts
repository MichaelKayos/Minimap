/**
 * Der Datei-Baum der Umgebung. Alle Pfade sind relativ zur Umgebung und mit `/`
 * getrennt. `''` ist die Umgebung selbst.
 */
export function childPath(folder: string, name: string): string {
  return folder ? `${folder}/${name}` : name
}

export interface ExplorerEntry {
  name: string
  /** Bei einem Verweis die Art seines Ziels. */
  kind: 'folder' | 'file'
  /**
   * Der Eintrag ist ein Verweis. `outside`: Sein Ziel liegt außerhalb der
   * Umgebung, dorthin folgt die App ihm nicht. `broken`: Das Ziel fehlt.
   */
  link?: 'inside' | 'outside' | 'broken'
}

/** Der Inhalt eines Ordners, Ordner vor Dateien. */
export interface ExplorerListing {
  folder: string
  /** `undefined`: Der Ordner ließ sich nicht lesen. */
  entries?: ExplorerEntry[]
}

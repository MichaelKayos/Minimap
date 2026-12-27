/**
 * Was sich Azure DevOps je Ordner auf diesem Rechner merkt: in den App-Daten der Erweiterung, nie im Repository. Ganz
 * oben steht ein Eintrag je Ordner unter dessen Pfad; so findet ihn die Regel für Ordner, die verschwinden (ADR 0048).
 * Jeder Eintrag nennt seinen Ordner noch einmal: Zieht einer um, schreibt Minimap nur den Schlüssel um, und der Eintrag
 * gilt am neuen Ort nicht mehr. Lässt sich das Ganze nicht lesen, gilt nichts als gemerkt.
 */
import { asObject } from '../../shared/util/as-object'
import { createSerially } from '../../shared/util/serially'

/** Die Daten der Erweiterung (`api.data`): ein JSON-Objekt, das jedes Speichern ganz ersetzt. */
export interface ExtensionData {
  loadData(): Promise<{ readonly data: Readonly<Record<string, unknown>> } | { readonly reason: string }>
  saveData(data: Readonly<Record<string, unknown>>): Promise<{ readonly saved: true } | { readonly reason: string }>
}

/**
 * Die bestätigte Verbindung, der letzte Abruf, zu welchem Stand der Nutzer Dateien behalten hat, die Teams des Projekts
 * und das gewählte.
 */
type FolderKey = 'connection' | 'fetch' | 'kept' | 'teams' | 'team'

export type FolderRecords = ReturnType<typeof createFolderRecords>

export function createFolderRecords(data: ExtensionData) {
  /** Eine Änderung nach der anderen: Jede liest und ersetzt das ganze Objekt. */
  const serially = createSerially()
  const inTurn = <T>(run: () => Promise<T>): Promise<T> => serially('data', run)

  async function read(): Promise<Readonly<Record<string, unknown>> | undefined> {
    const loaded = await data.loadData().catch(() => ({ reason: 'failed' }) as const)
    return 'reason' in loaded ? undefined : loaded.data
  }

  /** Was zu diesem Ordner gemerkt ist; ein Eintrag, der einen anderen nennt, zählt nicht. */
  function entryOf(all: Readonly<Record<string, unknown>> | undefined, root: string): Record<string, unknown> {
    const { folder, ...entry } = asObject(all && Object.hasOwn(all, root) ? all[root] : undefined)
    return folder === root ? entry : {}
  }

  async function change(key: FolderKey, root: string, value: unknown): Promise<boolean> {
    const all = await read()
    // Nicht lesbar heißt nicht leer: Speichern löschte sonst, was andere Ordner sich gemerkt haben.
    if (!all) return false
    const { [root]: _, ...others } = all
    const { [key]: _before, ...rest } = entryOf(all, root)
    // In einem Schritt mit der Bestätigung: Was der Nutzer behalten wollte, galt der bisherigen Verbindung.
    if (key === 'connection') delete rest['kept']
    const entry = value === undefined ? rest : { ...rest, [key]: value }
    const next = Object.keys(entry).length > 0 ? { ...others, [root]: { folder: root, ...entry } } : others
    return 'saved' in (await data.saveData(next))
  }

  return {
    of: (key: FolderKey, root: string): Promise<unknown> => inTurn(async () => entryOf(await read(), root)[key]),
    /** `undefined` vergisst. `false`: nicht gespeichert. */
    set: (key: FolderKey, root: string, value: unknown): Promise<boolean> =>
      inTurn(() => change(key, root, value)).catch(() => false)
  }
}

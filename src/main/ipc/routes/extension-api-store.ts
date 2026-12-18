/**
 * Wo Einstellungen und Daten der Erweiterungen liegen (erweiterungen/09, Q18): app-weite Einstellungen und Daten im
 * eigenen Ordner der Erweiterung in den Nutzerdaten (`extension-data/<id>/settings.json`, `…/data.json`, Port
 * `AppData`), Einstellungen je Ordner in `.minimap/extension-settings/<id>.json` der Umgebung. In den Nutzerdaten
 * stehen die Werte unter einem eigenen Schlüssel (`settings`, `data`), denn der Adapter setzt oben `version`, die
 * Fassung der Datei; ein Schlüssel `version` der Erweiterung überschriebe sie sonst. Die ältere Form mit den Werten oben
 * in der Datei (vor dem 18. Dezember 2026) liest der Speicher weiter und schreibt sie beim nächsten Speichern in die
 * neue. Eine Datei einer neueren Fassung ändert der Adapter nicht; das Speichern meldet dann `failed`. Schreiben tut nur der
 * Kern; die API sperrt beide Orte für `files.update` (`blockedWrite`). Gelesen wird ohne Schema: Was ein Wert
 * bedeutet, sagt das Manifest, und der Client fällt bei einem falschen Wert auf die Vorgabe zurück
 * (`settingSchemaOf`).
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../../shared/brands'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'

type Value = boolean | number | string
type Saved = { readonly saved: true } | { readonly reason: 'failed' }
type Loaded = { readonly data: Record<string, unknown> } | { readonly reason: 'unreadable' }

const settingsFile = (id: string): AppFile => `extension-data/${id}/settings.json`
const dataFile = (id: string): AppFile => `extension-data/${id}/data.json`
const folderFolder = childEntry(ROOT_ENTRY, '.minimap', 'extension-settings')

/** Die Werte unter `key`; in der älteren Form (ohne Objekt unter `key`) die Datei selbst. */
function ownPart(stored: unknown, key: 'settings' | 'data'): Record<string, unknown> {
  const file = asObject(stored)
  const own = file[key]
  return isRecord(own) ? own : file
}

/** JSON-Text als Objekt; alles andere als leeres. */
function parsed(text: string | undefined): Record<string, unknown> {
  if (text === undefined) return {}
  try {
    return asObject(JSON.parse(text))
  } catch {
    return {}
  }
}

export function extensionStore({
  appData,
  files,
  log
}: {
  appData: AppData
  files: EnvironmentFiles
  log: Pick<Logger, 'error'>
}) {
  const folderEntry = (id: string) => childEntry(folderFolder, `${id}.json`)

  async function folderSettings(environment: AbsolutePath, id: string): Promise<Record<string, unknown>> {
    const entry = folderEntry(id)
    const read = entry && (await files.readText(environment, entry))
    return read && !('reason' in read) ? parsed(read.text) : {}
  }

  /** Setzt einen Schlüssel der Datei des Ordners; fehlt `.minimap/extension-settings/`, legt es ihn an. */
  async function writeFolder(environment: AbsolutePath, id: string, key: string, value: Value) {
    const entry = folderEntry(id)
    if (!entry) return { reason: 'outside' } as const
    const change = (text: string | undefined) => `${JSON.stringify({ ...parsed(text), [key]: value }, null, 2)}\n`
    const write = () => files.update(environment, entry, change, { create: true })
    let result = await write()
    if ('reason' in result && result.reason === 'missing') {
      await files.makeFolder(environment, folderFolder, { parents: true })
      result = await write()
    }
    return 'reason' in result ? { reason: result.reason } : ({ saved: true } as const)
  }

  /** Ein Aufruf des Ports der App-Daten, der werfen kann (volle Platte, kaputte Datei). */
  function guarded<T>(operation: string, run: () => T, fallback: T): T {
    try {
      return run()
    } catch (error) {
      log.error(operation, error)
      return fallback
    }
  }

  /** Ersetzt die Datei durch `next(alter Stand)`; `failed`, wenn der Adapter nicht schrieb (neuere Fassung). */
  function replaced(file: AppFile, next: (current: unknown) => Record<string, unknown>): Saved {
    let written = false
    appData.update(file, (current) => {
      written = true
      return next(current)
    })
    return written ? { saved: true } : { reason: 'failed' }
  }

  return {
    settings: async (id: string, environment: AbsolutePath | undefined | false) => ({
      app: guarded(
        'Einstellungen einer Erweiterung lesen',
        () => ownPart(appData.read(settingsFile(id)), 'settings'),
        {}
      ),
      folder: environment ? await folderSettings(environment, id) : {}
    }),
    setAppSetting: (id: string, key: string, value: Value) =>
      guarded<Saved>(
        'Einstellung einer Erweiterung speichern',
        () =>
          replaced(settingsFile(id), (current) => ({ settings: { ...ownPart(current, 'settings'), [key]: value } })),
        { reason: 'failed' } as const
      ),
    setFolderSetting: writeFolder,
    loadData: (id: string) =>
      guarded<Loaded>('Daten einer Erweiterung lesen', () => ({ data: ownPart(appData.read(dataFile(id)), 'data') }), {
        reason: 'unreadable'
      } as const),
    saveData: (id: string, data: Record<string, unknown>) =>
      guarded<Saved>('Daten einer Erweiterung speichern', () => replaced(dataFile(id), () => ({ data })), {
        reason: 'failed'
      } as const)
  }
}

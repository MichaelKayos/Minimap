import { cliName } from '../../../shared/contract/values'
import * as v from 'valibot'
import { trustedIn } from '../../../shared/extension-api/trust'
import { extensionTarget } from '../../../shared/extension-tools/tools'
import { environment } from '../../../shared/contract/events/define'
import { asObject, isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { usableContent, writeFailure } from '../../ports/stored-content'
import type { ExtensionProfile, StoredGrant } from '../../ports/extension-profile'
import type { Logger } from '../../ports/logger'

function settingsFile(id: string): AppFile | undefined {
  return v.is(cliName, id) ? `extension-data/${id}/settings.json` : undefined
}
function dataFile(id: string): AppFile | undefined {
  return v.is(cliName, id) ? `extension-data/${id}/data.json` : undefined
}

/** Die Werte unter `key`; in der älteren Form (ohne Objekt unter `key`) die Datei selbst. */
function ownPart(stored: unknown, key: 'settings' | 'data'): Record<string, unknown> {
  const file = asObject(stored)
  const own = file[key]
  return isRecord(own) ? own : file
}

/** Ein `on` von vor erweiterungen/32 bleibt in der Datei, gilt aber nicht mehr. */
const stored = v.object({ folder: v.optional(environment) })
const grantSchema = v.object({ environment, target: extensionTarget })
const failed = { reason: 'failed' } as const
function grants(value: unknown) {
  const valid: Record<string, StoredGrant> = {}
  for (const [key, raw] of Object.entries(asObject(asObject(value)['grants']))) {
    const item = v.safeParse(grantSchema, raw)
    if (item.success) valid[key] = item.output
  }
  return valid
}

export function jsonExtensions(data: Pick<AppData, 'read' | 'update'>, log: Pick<Logger, 'error'>): ExtensionProfile {
  function change(
    file: AppFile | undefined,
    apply: (current: Record<string, unknown>) => Record<string, unknown>,
    operation: string
  ) {
    if (!file) return failed
    const failure = writeFailure(data.update(file, (raw) => apply(asObject(raw))))
    if (!failure) return { saved: true } as const
    if (failure === 'io') log.error(operation, failure)
    return failed
  }
  function lookup(file: AppFile | undefined, operation: string) {
    if (!file) return { reason: 'unreadable' } as const
    const read = usableContent(data.read(file))
    if (!read.reason) return { value: read.value }
    if (read.reason === 'io') log.error(operation, read.reason)
    return { reason: 'unreadable' } as const
  }
  return {
    trusted(root) {
      const row = lookup(APP_FILES.extensionTrust, 'extension-trust.read')
      return 'reason' in row ? undefined : trustedIn(row.value, root)
    },
    saveTrust(root, value) {
      return change(
        APP_FILES.extensionTrust,
        (row) => {
          const next = { ...row }
          if (value) next[root] = value
          else delete next[root]
          return next
        },
        'extension-trust.write'
      )
    },
    development() {
      const row = lookup(APP_FILES.extensionDevelopment, 'extension-development.read')
      const parsed = v.safeParse(stored, row.value)
      if (!parsed.success) return {}
      const { folder } = parsed.output
      return folder === undefined ? {} : { folder }
    },
    saveDevelopment: (value) =>
      change(
        APP_FILES.extensionDevelopment,
        (row) => ({ ...row, folder: value.folder }),
        'extension-development.write'
      ),
    grants: () => grants(lookup(APP_FILES.extensionTools, 'extension-tools.read').value),
    grant: (key, value) =>
      change(
        APP_FILES.extensionTools,
        (row) => ({ ...row, grants: { ...grants(row), [key]: value } }),
        'extension-tools.write'
      ),
    settings: (id) => ownPart(lookup(settingsFile(id), 'Einstellungen einer Erweiterung lesen').value, 'settings'),
    setSetting: (id, key, value) =>
      change(
        settingsFile(id),
        (current) => ({ settings: { ...ownPart(current, 'settings'), [key]: value } }),
        'Einstellung einer Erweiterung speichern'
      ),
    loadData(id) {
      const row = lookup(dataFile(id), 'Daten einer Erweiterung lesen')
      return 'reason' in row ? { reason: 'unreadable' } : { data: ownPart(row.value, 'data') }
    },
    saveData: (id, value) => change(dataFile(id), () => ({ data: value }), 'Daten einer Erweiterung speichern')
  }
}

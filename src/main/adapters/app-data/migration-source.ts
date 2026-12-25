import * as v from 'valibot'
import { sessionIdSchema } from '../../../shared/brands'
import { rememberedTabs } from '../../../shared/contract/stored-tabs'
import { parseTemplate, templateIdOf } from '../../../shared/workflow/templates'
import { APP_FILES } from '../../ports/app-data'
import type { MigrationSource } from '../../ports/session-migration'
import type { StorageReply } from '../../ports/session-storage'
import { decodeNative } from './native-history'

// Die Reihenfolge ist Teil der Prüfsumme älterer Sicherungen.
const documents = v.object({
  [APP_FILES.nativeSessions]: v.optional(v.record(v.string(), v.unknown())),
  [APP_FILES.startedFrom]: v.optional(v.record(sessionIdSchema, sessionIdSchema), {}),
  // Je Umgebung die Tabs (Fassung 2) oder die eine Anordnung (Fassung 1, app-rahmen/95).
  [APP_FILES.layouts]: v.optional(
    v.record(
      v.string(),
      v.custom((entry) => rememberedTabs(entry) !== undefined)
    ),
    {}
  ),
  [APP_FILES.newSession]: v.optional(v.record(v.string(), v.object({ folder: v.optional(v.string()) }))),
  [APP_FILES.workflow]: v.optional(v.record(v.string(), v.unknown()))
})
export const sourceNames = Object.keys(documents.entries)
const versioned = v.looseObject({ version: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1)), 1) })

function readDocuments(files: ReadonlyMap<string, Uint8Array>): StorageReply<v.InferOutput<typeof documents>> {
  const json: Record<string, unknown> = {}
  const decoder = new TextDecoder('utf-8', { fatal: true })
  try {
    for (const [name, bytes] of files) {
      const text = decoder.decode(bytes)
      if (name.startsWith('templates/')) {
        const id = templateIdOf(name.slice('templates/'.length))
        if (!id || !parseTemplate(id, 'local', text)) return { reason: 'corrupt' }
        continue
      }
      const parsed = v.safeParse(versioned, JSON.parse(text))
      if (!parsed.success) return { reason: 'corrupt' }
      const { version, ...rest } = parsed.output
      if (version > 1) return { reason: 'unsupported-version' }
      json[name] = rest
    }
  } catch {
    return { reason: 'corrupt' }
  }
  const result = v.safeParse(documents, json)
  return result.success ? { value: result.output } : { reason: 'corrupt' }
}

export function readSources(files: ReadonlyMap<string, Uint8Array>): StorageReply<MigrationSource> {
  const result = readDocuments(files)
  if ('reason' in result) return result
  const native = decodeNative(result.value[APP_FILES.nativeSessions])
  if ('reason' in native) return { reason: native.reason === 'unsupported-version' ? native.reason : 'corrupt' }
  return { value: { entries: native.value, origins: result.value[APP_FILES.startedFrom] } }
}

/** Merkt sich in einer JSON-Datei je Umgebung die Wahl aus dem Dialog. */
import type { AbsolutePath } from '../../shared/brands'
import * as v from 'valibot'
import { agentProviderIdSchema, geminiModeSchema } from '../../shared/agent-provider'
import { efforts, permissionModes, sessionModelSchema, type NewSessionChoices } from '../../shared/new-session'
import { resolveFolder } from '../environment'
import { asObject, isRecord } from '../../shared/util/as-object'
import { orUndefined } from '../../shared/util/lenient'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Nach dem Pfad der Umgebung. */
const readAll = (data: AppData): Record<string, unknown> => asObject(data.read(APP_FILES.newSession))

const choicesSchema = v.object({
  folder: v.optional(v.fallback(v.string(), ''), ''),
  providerId: orUndefined(agentProviderIdSchema),
  model: orUndefined(sessionModelSchema),
  effort: orUndefined(v.picklist(efforts)),
  permissionMode: orUndefined(v.picklist(permissionModes)),
  mode: orUndefined(geminiModeSchema)
})

/** Übernimmt nur, was der Dialog auch anbietet. */
export function toChoices(value: unknown): NewSessionChoices {
  return v.parse(choicesSchema, isRecord(value) ? value : {})
}

/** Ohne gemerkten Eintrag steht überall „Standard“. */
export function rememberedChoices(data: AppData, environmentPath: AbsolutePath): NewSessionChoices {
  const choices = toChoices(readAll(data)[environmentPath])
  // Auch beim Lesen: Die Datei lässt sich von Hand ändern.
  return choices.permissionMode === 'bypassPermissions' ? { ...choices, permissionMode: undefined } : choices
}

/**
 * `bypassPermissions` gilt nur für den einen Start. Gemerkt bleibt dann der
 * Modus von vorher, sonst fiele der Schnellstart auf „Standard“ zurück.
 */
export function rememberChoices(data: AppData, environmentPath: AbsolutePath, choices: NewSessionChoices): void {
  const next = toChoices(choices)
  if (next.permissionMode === 'bypassPermissions') {
    next.permissionMode = rememberedChoices(data, environmentPath).permissionMode
  }
  data.setKey(APP_FILES.newSession, environmentPath, next)
}

/** „Zurücksetzen“ im Dialog: Ab jetzt gilt überall wieder „Standard“ (U10). */
export function forgetChoices(data: AppData, environmentPath: AbsolutePath): void {
  if (!(environmentPath in readAll(data))) return
  data.setKey(APP_FILES.newSession, environmentPath, undefined)
}

/**
 * Womit Schnellstart und Dialog beginnen. Fehlt der gemerkte Startordner
 * inzwischen, gilt die Umgebung.
 */
export async function startChoices(
  data: AppData,
  files: EnvironmentFiles,
  environmentPath: AbsolutePath
): Promise<NewSessionChoices> {
  const choices = rememberedChoices(data, environmentPath)
  const folderExists = await resolveFolder(files, environmentPath, choices.folder)
  return folderExists ? choices : { ...choices, folder: '' }
}
